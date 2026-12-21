// Stage 1 IDs, in the same order as the public sheep. Never forward free
// text, player IDs, notes, bass gestures or authentication to the composer.
export const symbols = [
  "C",
  "D♭maj7",
  "Dsus2",
  "E♭7",
  "E",
  "F",
  "F♯",
  "G",
  "A♭add9",
  "Asus4",
  "B♭6",
  "B7",
  "Cm9",
  "C♯m7",
  "Dm",
  "E♭m7",
  "Em",
  "Fm6",
  "F♯m9",
  "Gm7",
  "A♭m7",
  "Am",
  "B♭m",
  "Bm9",
];
const styles = [
  "folk",
  "bossa",
  "lofi",
  "pop",
  "dream",
  "reggae",
  "swing",
  "rock",
  "ballad",
  "funk",
];
export function musicInput(data) {
  if (
    !data ||
    !Array.isArray(data.picks) ||
    data.picks.length < 2 ||
    data.picks.length > 6 ||
    !data.picks.every((n) => Number.isInteger(n) && symbols[n]) ||
    !styles.includes(data.style) ||
    !Number.isInteger(data.bpm) ||
    data.bpm < 60 ||
    data.bpm > 180
  )
    return null;
  return {
    chords: data.picks.map((n) => symbols[n]),
    bpm: data.bpm,
    style: data.style,
    meter: ["folk", "dream"].includes(data.style) ? "3/4" : "4/4",
  };
}

export function safePhrase(phrase) {
  if (!phrase || typeof phrase !== "object") return;
  const { hook, verse, rhythm } = phrase;
  const valid = (part, n) =>
    Array.isArray(part) &&
    part.length === n &&
    part.every(
      (x, i) =>
        Number.isInteger(x) &&
        x >= 55 &&
        x <= 76 &&
        (!i || Math.abs(x - part[i - 1]) <= 12),
    );
  if (
    !valid(hook, 7) ||
    new Set(hook).size < 3 ||
    !valid(verse, 4) ||
    new Set(verse).size < 2 ||
    ![0, 1, 2].includes(rhythm)
  )
    return;
  return { hook, verse, rhythm };
}

const instructions = `Compose a singable nylon guitar lead over the supplied chord loop. Return only one JSON object with hook (seven integer MIDI pitches), verse (four integer MIDI pitches) and rhythm (integer 0, 1 or 2). Keep every pitch in 55..76. No drums. The hook has a four-note call over chord 1 and a three-note answer over chord 2. These shapes will repeat over the remaining chords. Start each bar on a chord tone. Give the call one bright, memorable peak. Echo its shape, then resolve the answer onto a stable chord tone. Use at least three different pitches, mostly steps and thirds, never a leap over a fifth. Keep the verse quieter, lower and related to the hook. Rhythm 0 is a lilting pickup, 1 has a syncopated accent, 2 has a sustained first note. No other fields.`;

export async function compose(input, key) {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(9000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
        "X-OpenRouter-Title": "DOOME Music Farm",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        provider: {
          max_price: { prompt: 0, completion: 0, request: 0 },
          data_collection: "deny",
        },
        response_format: { type: "json_object" },
        reasoning: { enabled: false },
        max_tokens: 180,
        temperature: 0.78,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
    });
    if (!res.ok) return null;
    const raw = (await res.json())?.choices?.[0]?.message?.content;
    if (typeof raw !== "string" || raw.length > 2000) return null;
    const phrase = safePhrase(
      JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "")),
    );
    return phrase ? { phrase } : null;
  } catch {
    return null;
  }
}

// Reserve the song before inference. Duo requests may reach different Worker
// instances, so one writes the plan and the other can read exactly that plan.
export async function sharedPlan(store, scope, generate) {
  const now = Date.now(),
    lease = now + 12500;
  await store.run("DELETE FROM guitar_plans WHERE expires<?", now);
  const claimed = await store.run(
    "INSERT OR IGNORE INTO guitar_plans(scope,expires) VALUES(?,?)",
    scope,
    lease,
  );
  if (claimed.meta.changes) {
    const plan = await generate().catch(() => null);
    const result = await store.run(
      "UPDATE guitar_plans SET plan=?,expires=? WHERE scope=? AND expires=?",
      JSON.stringify(plan),
      now + 86400000,
      scope,
      lease,
    );
    return result.meta.changes ? plan : null;
  }
  for (let i = 0; i < 23; i++) {
    const found = await store.first(
      "SELECT plan FROM guitar_plans WHERE scope=?",
      scope,
    );
    if (!found || found.plan !== null)
      return found ? JSON.parse(found.plan) : null;
    await new Promise((done) => setTimeout(done, 500));
  }
  return null;
}
