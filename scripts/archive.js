// Copies submissions from the shared ntfy topic into data/responses.json.
// No secrets needed: it only reads a public topic and writes into this repo.
const fs = require("fs");
const src = fs.readFileSync("app.js", "utf8");
const topics = [/\btopic:\s*"([^"]+)"/.exec(src)[1], /dataTopic:\s*"([^"]+)"/.exec(src)[1]];
const base = /base:\s*"([^"]+)"/.exec(src)[1];
const S = (v, n) => (typeof v === "string" ? v.slice(0, n || 2000) : "");
const SA = (v, n) => (Array.isArray(v) ? v.slice(0, n || 40).map(x => S(x, 200)).filter(Boolean) : []);
function cleanEntry(e) {
  if (!e || typeof e !== "object" || (e.type !== "meals" && e.type !== "needs")) return null;
  const id = S(e.id, 60); if (!id) return null;
  const l = e.likes && typeof e.likes === "object" ? e.likes : {};
  const out = { id, type: e.type, savedAt: Number(e.savedAt) || 0, submittedBy: S(e.submittedBy, 100),
    likes: { favFoods: S(l.favFoods), snacks: S(l.snacks), drinks: S(l.drinks), activities: S(l.activities), enjoy: S(l.enjoy) } };
  if (e.type === "meals") {
    out.days = (Array.isArray(e.days) ? e.days.slice(0, 60) : []).map(d => d && typeof d === "object" ? ({
      date: /^\d{4}-\d{2}-\d{2}$/.test(d.date || "") ? d.date : "", who: SA(d.who, 10), diet: S(d.diet), favorites: S(d.favorites), avoid: S(d.avoid) }) : null).filter(Boolean);
  } else { out.items = SA(e.items, 30); out.details = S(e.details); }
  return out;
}
(async () => {
  let text = "";
  for (const t of topics) { const res = await fetch(base + "/" + t + "/json?poll=1&since=all"); if (!res.ok) throw new Error("ntfy " + res.status); text += "\n" + await res.text(); }
  const msgs = [];
  text.split("\n").forEach(l => { try { const o = JSON.parse(l); if (o.event === "message" && typeof o.message === "string") msgs.push(o.message); } catch (e) {} });
  const groups = {};
  msgs.forEach(t => {
    const m = /^FV1\|([A-Za-z0-9_-]{1,60})\|(\d+)\|(\d+)\|([\s\S]*)$/.exec(t); if (!m) return;
    const g = groups[m[1]] = groups[m[1]] || { n: +m[3], parts: {} }; g.parts[+m[2]] = m[4];
  });
  const fresh = [];
  Object.keys(groups).forEach(id => {
    const g = groups[id]; if (!(g.n >= 1 && g.n <= 60)) return;
    let s = ""; for (let i = 0; i < g.n; i++) { if (g.parts[i] === undefined) return; s += g.parts[i]; }
    try { const e = cleanEntry(JSON.parse(s)); if (e && e.id === id) fresh.push(e); } catch (e) {}
  });
  const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
  const blocked = new Set((read("data/blocklist.json", {}).ids) || []);
  const map = new Map();
  ((read("data/responses.json", {}).entries) || []).map(cleanEntry).filter(Boolean).forEach(e => map.set(e.id, e));
  fresh.forEach(e => map.set(e.id, e));
  blocked.forEach(id => map.delete(id));
  const entries = Array.from(map.values()).sort((a, b) => a.savedAt - b.savedAt);
  const next = JSON.stringify({ entries }, null, 1) + "\n";
  let prev = ""; try { prev = fs.readFileSync("data/responses.json", "utf8"); } catch (e) {}
  if (next !== prev) { fs.writeFileSync("data/responses.json", next); console.log("updated: " + entries.length + " entries"); } else console.log("no change (" + entries.length + " entries)");
})().catch(e => { console.error(e); process.exit(1); });
