const query = new URLSearchParams(location.search);
let lang = "en";
try {
  lang = localStorage.reportLang || JSON.parse(localStorage.doomeSettings || "{}").lang || "en";
} catch {}
document.documentElement.lang = lang;
const tr = (en, vi) => lang === "vi" ? vi : en;
const esc = value => {
  const span = document.createElement("span");
  span.textContent = String(value);
  return span.innerHTML.replaceAll('"', "&quot;");
};
const toast = text => $("#backStatus").textContent = text;
const loadingInline = text => '<span role="status">' + esc(text) + '</span>';
async function studioRequest(path) {
  const result = await fetch(farmHost.service + "/api/" + path, {cache:"no-store",signal:AbortSignal.timeout(15000)});
  if (!result.ok) throw Error(String(result.status));
  return result.json();
}
