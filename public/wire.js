// Low latency path for *ephemeral* Duo gestures. The server still owns song
// edits and votes. A peer can request a refresh, never install its own game state.
let farmWire;
const wirePause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function wireUp() {
  return !!farmWire?.active && farmWire.channel?.readyState === "open";
}
function sendWire(message) {
  if (!wireUp()) return false;
  try {
    farmWire.channel.send(JSON.stringify(message));
    return true;
  } catch {
    disconnectWire(farmWire);
    return false;
  }
}
function wireStatus() {
  document.body.classList.toggle("connectedDuo", wireUp());
  const badge = $(".partnerStatus");
  if (badge) badge.dataset.link = wireUp() ? "direct" : "server";
}
function disconnectWire(wire) {
  if (!wire || wire !== farmWire) return;
  wire.active = false;
  clearInterval(wire.check);
  const peer = wire.peer;
  wire.peer = null;
  wire.channel = null;
  peer?.close();
  wireStatus();
  if (sessionLive) {
    resumeWatch(sessionLive);
    queueLive();
  }
}
function stopWire() {
  if (!farmWire) return;
  const old = farmWire;
  farmWire = null;
  clearInterval(old.check);
  old.peer?.close();
  wireStatus();
}
function syncWire() {
  if (
    !id ||
    !token ||
    s.stage >= 4 ||
    s.names.length < 2 ||
    s.blind ||
    prefs.direct === false ||
    typeof RTCPeerConnection === "undefined"
  )
    return stopWire();
  const room = s.roomKey || s.invite || id;
  if (farmWire?.room === room) return;
  const wire = (farmWire = { room, active: false });
  negotiate(wire);
}

async function getLocalDescription(pc) {
  // A single candidate-complete description avoids a separate round trip for each interface.
  if (pc.iceGatheringState !== "complete") {
    await Promise.race([
      wirePause(1400),
      new Promise((resolve) => {
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === "complete") resolve();
        };
      }),
    ]);
    pc.onicegatheringstatechange = null;
  }
  return pc.localDescription.sdp;
}
async function negotiate(wire) {
  let last = "",
    failures = 0;
  const running = () => wire === farmWire && !roomGone && s.stage < 4;
  while (running()) {
    if (document.hidden) {
      await wirePause(850);
      continue;
    }
    try {
      let offer;
      if (me === 1) {
        const end = performance.now() + 11000;
        do {
          const reply = await api("signal", {});
          if (!running() || reply.ended) return;
          offer = cleanSignal(reply.signal);
          if (offer && offer.key !== last) break;
          offer = null;
          await wirePause(415);
        } while (running() && performance.now() < end);
        if (!offer) throw Error("No offer");
      }
      const key = (last = offer?.key || uid());
      const pc = (wire.peer = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
        bundlePolicy: "max-bundle",
      }));
      const current = () => running() && wire.peer === pc;
      // Both sides use the same negotiated reliable channel. No media capture.
      const ch = (wire.channel = pc.createDataChannel("DOOME", {
        negotiated: true,
        id: 0,
        ordered: true,
      }));
      ch.onmessage = (event) => {
        if (
          !current() ||
          typeof event.data !== "string" ||
          event.data.length > 8200
        )
          return;
        try {
          const msg = JSON.parse(event.data);
          wire.lastSeen = performance.now();
          if (Number.isSafeInteger(msg.v) && msg.v > s.v) nudgePoll();
          if (
            sessionLive &&
            msg.stage === sessionLive.stage &&
            Array.isArray(msg.items)
          ) {
            deliverLive(
              sessionLive,
              msg.items.slice(-24).map((x) => liveInput(x, msg.stage)),
            );
          }
        } catch {}
      };
      ch.onopen = () => {
        if (!current()) return;
        wire.active = true;
        wire.lastSeen = performance.now();
        failures = 0;
        wireStatus();
        sendWire({ v: s.v });
        if (sessionLive) queueLive();
        api("signal", { clear: key }).catch(() => {});
        wire.check = setInterval(() => {
          if (!current()) return;
          if (
            performance.now() - wire.lastSeen > 5200 ||
            ch.bufferedAmount > 65536
          )
            disconnectWire(wire);
          else sendWire({ v: s.v });
        }, 1200);
      };
      ch.onclose = () => {
        if (current()) disconnectWire(wire);
      };
      pc.onconnectionstatechange = () => {
        if (
          current() &&
          ["disconnected", "failed"].includes(pc.connectionState)
        )
          disconnectWire(wire);
      };
      if (offer)
        await pc.setRemoteDescription({ type: "offer", sdp: offer.sdp });
      await pc.setLocalDescription(
        offer ? await pc.createAnswer() : await pc.createOffer(),
      );
      const sdp = await getLocalDescription(pc);
      if (!current()) continue;
      let reply = await api("signal", { key, sdp });
      const end = performance.now() + 4900;
      while (current() && !offer && performance.now() < end) {
        const answer = cleanSignal(reply.signal);
        if (answer?.key === key) {
          await pc.setRemoteDescription({ type: "answer", sdp: answer.sdp });
          break;
        }
        await wirePause(260);
        if (current()) reply = await api("signal", {});
      }
      while (current() && !wire.active && performance.now() < end + 1700)
        await wirePause(210);
      if (current() && wire.active) {
        while (current() && wire.active) await wirePause(680);
        continue;
      }
    } catch {
      // A firewall, an older browser, or a restrictive NAT can prevent a direct
      // path. The authenticated server stream remains available throughout.
    }
    if (!running()) return;
    disconnectWire(wire);
    await wirePause([1200, 5000, 18000, 40000][Math.min(failures++, 3)]);
  }
}
addEventListener("pagehide", stopWire);
addEventListener("pageshow", (e) => {
  if (e.persisted) {
    syncWire();
    if (id) nudgePoll();
  }
});
