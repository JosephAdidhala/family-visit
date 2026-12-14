/* ============================================================
   VISIT DATES CONFIG  (edit here only)
   Source: Joseph's calendar file "Cousins and Upcoming Events.ics",
   event "Cousins visiting for Christmas":
   arrival Sun Dec 20, 2026 11:36 PM; departure Mon Jan 4, 2027 6:50 PM.
   Set start/end to "" to show "Dates coming soon".
   ============================================================ */
const VISIT = {
  start: "2026-12-20",
  end: "2027-01-04",
  arrivalTime: "11:36 PM",
  departureTime: "6:50 PM",
  fallbackText: "Dates coming soon"
};

/* ============================================================
   LIVE SHARING CONFIG
   Submissions are posted to a public, no-account ntfy.sh topic and
   copied into data/responses.json by a GitHub Action (see README).
   Anyone with the topic name can read or post, so treat answers as
   shared and not secret. No tokens or passwords live in this file.
   ============================================================ */
const BACKEND = {
  base: "https://ntfy.sh",
  topic: "fv-47921813a4fb5f8766027114",   // notifications only (Joseph subscribes)
  dataTopic: "fvd-8684ce320c452f412eb9b8cb",   // answer data
  refreshMs: 20000,
  archiveUrl: "data/responses.json",
  blocklistUrl: "data/blocklist.json",
  chunkChars: 900
};

const PEOPLE = ["Chintu", "Srujana", "Bannu", "Bambi", "Everyone"];
const STORE_KEY = "familyVisitResponses.v1";
const DRAFT_MEALS = "familyVisitMealDraft.v1";
const DRAFT_NEEDS = "familyVisitNeedsDraft.v1";
const MARK_START = "--- FAMILY VISIT DATA (please keep) ---";
const MARK_END = "--- END FAMILY VISIT DATA ---";

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function toISO(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function fmtDate(iso, opts) {
  const d = parseISO(iso);
  return d ? d.toLocaleDateString("en-US", opts || { weekday: "long", month: "long", day: "numeric" }) : (iso || "");
}
function fmtWhen(ts) {
  return new Date(ts).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function loadStore() {
  try { const v = JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function saveStore(list) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
}
function loadDraft(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
function saveDraft(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

/* ---------- tabs ---------- */
const TABS = ["welcome", "meals", "needs", "responses"];
function showTab(name) {
  if (!TABS.includes(name)) name = "welcome";
  TABS.forEach(t => { $("#" + t).hidden = t !== name; });
  $$(".tabs a").forEach(a => {
    const on = a.dataset.tab === name;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (name === "responses") { renderResponses(); refreshResponses(false); }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => showTab(location.hash.slice(1)));

/* ---------- welcome ---------- */
function renderDates() {
  const box = $("#visit-dates");
  const s = parseISO(VISIT.start), e = parseISO(VISIT.end);
  if (!s || !e) { box.innerHTML = '<div class="d-main">📅 ' + esc(VISIT.fallbackText) + "</div>"; return; }
  const sameYear = s.getFullYear() === e.getFullYear();
  const range = s.toLocaleDateString("en-US", { month: "long", day: "numeric" }) + (sameYear ? "" : ", " + s.getFullYear()) +
    " – " + e.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  box.innerHTML = '<div class="d-main">📅 ' + esc(range) + "</div>" +
    '<div class="d-sub">Arriving ' + esc(fmtDate(VISIT.start, { weekday: "long", month: "short", day: "numeric" })) +
    (VISIT.arrivalTime ? " at " + esc(VISIT.arrivalTime) : "") + "<br>Leaving " +
    esc(fmtDate(VISIT.end, { weekday: "long", month: "short", day: "numeric" })) +
    (VISIT.departureTime ? " at " + esc(VISIT.departureTime) : "") + "</div>";
}

/* ---------- meal days ---------- */
let dayCount = 0;
function addDay(data) {
  data = data || {};
  const node = $("#day-tpl").content.firstElementChild.cloneNode(true);
  const n = ++dayCount;
  const dateInput = $(".day-date", node);
  dateInput.id = "day-date-" + n;
  dateInput.value = data.date || "";
  const who = $(".who", node);
  PEOPLE.forEach((p, i) => {
    const id = "who-" + n + "-" + i;
    const lab = document.createElement("label");
    lab.innerHTML = '<input type="checkbox" id="' + id + '" value="' + esc(p) + '"' + ((data.who || []).includes(p) ? " checked" : "") + "> " + esc(p);
    who.appendChild(lab);
  });
  $(".d-diet", node).value = data.diet || "";
  $(".d-fav", node).value = data.favorites || "";
  $(".d-avoid", node).value = data.avoid || "";
  $(".remove-day", node).addEventListener("click", () => { node.remove(); renumberDays(); saveMealDraft(); });
  dateInput.addEventListener("change", () => { renumberDays(); saveMealDraft(); });
  $("#days").appendChild(node);
  renumberDays();
  return node;
}
function renumberDays() {
  $$("#days .day").forEach((node, i) => {
    const v = $(".day-date", node).value;
    $(".day-title", node).textContent = "Day " + (i + 1) + (v ? " · " + fmtDate(v, { weekday: "short", month: "short", day: "numeric" }) : "");
  });
}
function collectDays() {
  return $$("#days .day").map(node => ({
    date: $(".day-date", node).value,
    who: $$(".who input:checked", node).map(c => c.value),
    diet: $(".d-diet", node).value.trim(),
    favorites: $(".d-fav", node).value.trim(),
    avoid: $(".d-avoid", node).value.trim()
  }));
}
function likesFrom(form) {
  const f = (n) => (form.elements[n] ? form.elements[n].value.trim() : "");
  return { favFoods: f("favFoods"), snacks: f("snacks"), drinks: f("drinks"), activities: f("activities"), enjoy: f("enjoy") };
}
function saveMealDraft() {
  const form = $("#meal-form");
  saveDraft(DRAFT_MEALS, { days: collectDays(), likes: likesFrom(form), submittedBy: form.elements.submittedBy.value });
}
function initMeals() {
  const draft = loadDraft(DRAFT_MEALS);
  if (draft && Array.isArray(draft.days) && draft.days.length) {
    draft.days.forEach(addDay);
    const form = $("#meal-form");
    Object.entries(draft.likes || {}).forEach(([k, v]) => { if (form.elements[k]) form.elements[k].value = v; });
    form.elements.submittedBy.value = draft.submittedBy || "";
  } else {
    const s = parseISO(VISIT.start), e = parseISO(VISIT.end);
    if (s && e && e >= s) {
      for (let d = new Date(s), i = 0; d <= e && i < 60; d.setDate(d.getDate() + 1), i++) addDay({ date: toISO(d) });
    } else {
      addDay();
    }
  }
  $("#add-day").addEventListener("click", () => {
    const days = collectDays();
    let next = "";
    const last = [...days].reverse().find(d => d.date);
    if (last) { const d = parseISO(last.date); d.setDate(d.getDate() + 1); next = toISO(d); }
    const node = addDay({ date: next });
    node.scrollIntoView({ behavior: "smooth", block: "start" });
    saveMealDraft();
  });
  $("#meal-form").addEventListener("input", saveMealDraft);
  $("#meal-form").addEventListener("change", saveMealDraft);
  $("#meal-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const nm = ev.target.elements.submittedBy;
    if (!nm.value.trim()) { nm.value = ""; nm.setCustomValidity("Please enter your name."); nm.reportValidity(); nm.focus(); nm.addEventListener("input", () => nm.setCustomValidity(""), { once: true }); return; }
    const form = ev.target;
    const days = collectDays().filter(d => d.who.length || d.diet || d.favorites || d.avoid);
    const entry = { id: uid(), type: "meals", savedAt: Date.now(), submittedBy: form.elements.submittedBy.value.trim(), days, likes: likesFrom(form) };
    commit(entry, $("#meal-done"));
  });
}

/* ---------- needs ---------- */
function collectNeeds() {
  const form = $("#needs-form");
  return {
    items: $$('input[name="items"]:checked', form).map(c => c.value),
    details: form.elements.details.value.trim(),
    likes: likesFrom(form),
    submittedBy: form.elements.submittedBy.value.trim()
  };
}
function initNeeds() {
  const form = $("#needs-form");
  const draft = loadDraft(DRAFT_NEEDS);
  if (draft) {
    $$('input[name="items"]', form).forEach(c => { c.checked = (draft.items || []).includes(c.value); });
    form.elements.details.value = draft.details || "";
    Object.entries(draft.likes || {}).forEach(([k, v]) => { if (form.elements[k]) form.elements[k].value = v; });
    form.elements.submittedBy.value = draft.submittedBy || "";
  }
  form.addEventListener("input", () => saveDraft(DRAFT_NEEDS, collectNeeds()));
  form.addEventListener("change", () => saveDraft(DRAFT_NEEDS, collectNeeds()));
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const nm = ev.target.elements.submittedBy;
    if (!nm.value.trim()) { nm.value = ""; nm.setCustomValidity("Please enter your name."); nm.reportValidity(); nm.focus(); nm.addEventListener("input", () => nm.setCustomValidity(""), { once: true }); return; }
    const n = collectNeeds();
    commit({ id: uid(), type: "needs", savedAt: Date.now(), ...n }, $("#needs-done"));
  });
}

/* ---------- summaries ---------- */
function line(label, val) { return val && (!Array.isArray(val) || val.length) ? label + ": " + (Array.isArray(val) ? val.join(", ") : val) + "\n" : ""; }
function likesText(l) {
  if (!l) return "";
  let t = line("Favorite foods", l.favFoods) + line("Snacks", l.snacks) + line("Drinks", l.drinks) + line("Activities", l.activities) + line("Especially enjoy", l.enjoy);
  return t ? "\nLikes & preferences\n" + t : "";
}
function summaryText(e) {
  let t = "";
  if (e.type === "meals") {
    t += "🍽️ Meal preferences" + (e.submittedBy ? " (from " + e.submittedBy + ")" : "") + "\n";
    (e.days || []).forEach((d, i) => {
      const body = line("For", d.who) + line("Dietary restrictions", d.diet) + line("Favorite foods", d.favorites) + line("Avoid", d.avoid);
      if (!body) return;
      t += "\nDay " + (i + 1) + (d.date ? " · " + fmtDate(d.date, { weekday: "short", month: "short", day: "numeric" }) : "") + "\n" + body;
    });
    t += likesText(e.likes);
  } else {
    t += "🧳 Things we need" + (e.submittedBy ? " (from " + e.submittedBy + ")" : "") + "\n";
    t += line("Needed", e.items) + line("Details", e.details);
    t += likesText(e.likes);
  }
  return t.trim();
}
function shareText(e) {
  return summaryText(e) + "\n\n" + MARK_START + "\n" + JSON.stringify(e) + "\n" + MARK_END;
}

/* ---------- sanitizing (anything from the shared topic is untrusted) ---------- */
const S = (v, n) => (typeof v === "string" ? v.slice(0, n || 2000) : "");
const SA = (v, n) => (Array.isArray(v) ? v.slice(0, n || 40).map(x => S(x, 200)).filter(Boolean) : []);
function cleanLikes(l) {
  l = l && typeof l === "object" ? l : {};
  return { favFoods: S(l.favFoods), snacks: S(l.snacks), drinks: S(l.drinks), activities: S(l.activities), enjoy: S(l.enjoy) };
}
function cleanEntry(e) {
  if (!e || typeof e !== "object" || (e.type !== "meals" && e.type !== "needs")) return null;
  const id = S(e.id, 60);
  if (!id) return null;
  const out = { id, type: e.type, savedAt: Number(e.savedAt) || 0, submittedBy: S(e.submittedBy, 100), likes: cleanLikes(e.likes) };
  if (e.type === "meals") {
    out.days = (Array.isArray(e.days) ? e.days.slice(0, 60) : []).map(d => d && typeof d === "object" ? ({
      date: /^\d{4}-\d{2}-\d{2}$/.test(d.date || "") ? d.date : "", who: SA(d.who, 10), diet: S(d.diet), favorites: S(d.favorites), avoid: S(d.avoid)
    }) : null).filter(Boolean);
  } else {
    out.items = SA(e.items, 30);
    out.details = S(e.details);
  }
  return out;
}

/* ---------- live sharing ---------- */
function topicUrl(suffix, t) { return BACKEND.base + "/" + (t || BACKEND.dataTopic) + (suffix || ""); }
async function fetchTimeout(url, opts, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 10000);
  try { return await fetch(url, Object.assign({}, opts || {}, { signal: ctl.signal })); } finally { clearTimeout(t); }
}
// An entry is split into small text pieces so each stays under the service's size limit.
async function publishEntry(entry) {
  const payload = JSON.stringify(entry);
  const n = Math.ceil(payload.length / BACKEND.chunkChars) || 1;
  for (let i = 0; i < n; i++) {
    const piece = payload.slice(i * BACKEND.chunkChars, (i + 1) * BACKEND.chunkChars);
    const res = await fetchTimeout(topicUrl(), { method: "POST", body: "FV1|" + entry.id + "|" + i + "|" + n + "|" + piece });
    if (!res.ok) throw new Error("publish failed " + res.status);
  }
  notifyJoseph(entry);
  return true;
}
function notifyJoseph(entry) {
  try {
    const who = entry.submittedBy || "Someone";
    const title = (entry.type === "needs" ? "🧳 New needs from " : "🍽️ New meal preferences from ") + who;
    const body = summaryText(entry).slice(0, 1500) || "Tap to see it.";
    const q = "?title=" + encodeURIComponent(title) + "&click=" + encodeURIComponent(location.origin + location.pathname + "#responses");
    fetchTimeout(topicUrl(q, BACKEND.topic), { method: "POST", body }).catch(() => {});
  } catch (e) {}
}
function assemble(messages) {
  const groups = {};
  messages.forEach(text => {
    const m = /^FV1\|([A-Za-z0-9_-]{1,60})\|(\d+)\|(\d+)\|([\s\S]*)$/.exec(text || "");
    if (!m) return;
    const g = groups[m[1]] = groups[m[1]] || { n: +m[3], parts: {} };
    g.parts[+m[2]] = m[4];
  });
  const out = [];
  Object.keys(groups).forEach(id => {
    const g = groups[id];
    if (!(g.n >= 1 && g.n <= 60)) return;
    let s = "";
    for (let i = 0; i < g.n; i++) { if (g.parts[i] === undefined) return; s += g.parts[i]; }
    try { const e = cleanEntry(JSON.parse(s)); if (e && e.id === id) out.push(e); } catch (err) {}
  });
  return out;
}
async function fetchLive() {
  const res = await fetchTimeout(topicUrl("/json?poll=1&since=all"), {}, 12000);
  if (!res.ok) throw new Error("live " + res.status);
  let text = await res.text();
  try { const old = await fetchTimeout(topicUrl("/json?poll=1&since=all", BACKEND.topic), {}, 12000); if (old.ok) text += "\n" + await old.text(); } catch (e) {}
  const lines = text.split("\n");
  const msgs = [];
  lines.forEach(l => { if (!l.trim()) return; try { const o = JSON.parse(l); if (o.event === "message" && typeof o.message === "string") msgs.push(o.message); } catch (e) {} });
  return assemble(msgs);
}
async function fetchJSON(url) {
  try {
    const res = await fetchTimeout(url + "?t=" + Date.now(), { cache: "no-store" }, 10000);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) { return null; }
}
async function fetchShared() {
  let live = [], liveOk = true;
  try { live = await fetchLive(); } catch (e) { liveOk = false; }
  const arch = await fetchJSON(BACKEND.archiveUrl);
  const block = await fetchJSON(BACKEND.blocklistUrl);
  const archived = arch && Array.isArray(arch.entries) ? arch.entries.map(cleanEntry).filter(Boolean) : [];
  const blocked = new Set(block && Array.isArray(block.ids) ? block.ids : []);
  return { live, archived, blocked, liveOk, archiveOk: !!arch };
}

/* ---------- hidden entries (per device) ---------- */
const HIDDEN_KEY = "familyVisitHidden.v1";
function loadHidden() { try { const v = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"); return new Set(Array.isArray(v) ? v : []); } catch (e) { return new Set(); } }
function saveHidden(set) { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(Array.from(set))); } catch (e) {} }

/* ---------- cache of shared entries this device has seen ---------- */
const SEEN_KEY = "familyVisitSeen.v1";
function loadSeen() { try { const v = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); return Array.isArray(v) ? v.map(cleanEntry).filter(Boolean) : []; } catch (e) { return []; } }
function rememberSeen(entries) {
  const map = new Map(loadSeen().map(e => [e.id, e]));
  entries.forEach(e => map.set(e.id, e));
  const list = Array.from(map.values()).sort((a, b) => b.savedAt - a.savedAt).slice(0, 300);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(list)); } catch (e) {}
}

/* ---------- saving ---------- */
async function commit(entry, box) {
  entry.synced = false;
  const list = loadStore();
  list.push(entry);
  const ok = saveStore(list);
  showDone(box, entry, ok);
  const st = $(".live-msg", box);
  st.textContent = "Sending to Joseph…";
  try {
    await publishEntry(cleanForSend(entry));
    markSynced(entry.id);
    st.textContent = "✅ Sent to Joseph. He can see it now.";
  } catch (e) {
    st.textContent = "⚠️ Couldn't send it live right now. It's saved on this device, and we'll keep trying. You can also tap “Send to Joseph” below to text it.";
  }
}
function cleanForSend(e) { const c = Object.assign({}, e); delete c.synced; delete c.imported; return c; }
function markSynced(id) {
  const list = loadStore();
  list.forEach(e => { if (e.id === id) e.synced = true; });
  saveStore(list);
}
async function retryUnsynced() {
  const pending = loadStore().filter(e => e.synced === false && !e.imported);
  for (const e of pending) {
    try { await publishEntry(cleanForSend(e)); markSynced(e.id); } catch (err) { return; }
  }
}
function showDone(box, entry, ok) {
  const text = shareText(cleanForSend(entry));
  box.hidden = false;
  box.innerHTML = '<h2>' + (ok ? "✅ Saved!" : "⚠️ Couldn't save on this device") + '</h2>' +
    '<p class="live-msg" role="status"></p>' +
    '<p>Prefer to text it? Tap <strong>Send to Joseph</strong>, or copy the summary and paste it into a message.</p>' +
    '<div class="summary">' + esc(summaryText(entry)) + '</div>' +
    '<div class="btn-row">' +
    '<a class="btn primary" href="sms:?&body=' + encodeURIComponent(text) + '">💬 Send to Joseph</a>' +
    '<button type="button" class="btn secondary copy-btn">📋 Copy summary</button>' +
    '</div><p class="hint copy-msg" role="status"></p>';
  $(".copy-btn", box).addEventListener("click", () => copyText(text, $(".copy-msg", box)));
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function copyText(text, msgEl) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {}
    ta.remove();
  }
  if (msgEl) msgEl.textContent = ok ? "Copied! Paste it into a message to Joseph." : "Couldn't copy automatically. Please select the summary above and copy it.";
}

/* ---------- responses view ---------- */
let shared = { live: [], archived: [], blocked: new Set(), liveOk: true, archiveOk: true, at: 0 };
let refreshing = false;
function mergedList() {
  const hidden = loadHidden();
  const map = new Map();
  const local = loadStore();
  local.forEach(e => { const c = cleanEntry(e); if (c) map.set(c.id, Object.assign(c, { imported: !!e.imported, localOnly: true, pending: e.synced === false && !e.imported })); });
  loadSeen().concat(shared.archived, shared.live).forEach(e => {
    if (shared.blocked.has(e.id)) return;
    const prev = map.get(e.id);
    map.set(e.id, Object.assign({}, e, { imported: prev ? prev.imported : false, localOnly: false, pending: false }));
  });
  shared.blocked.forEach(id => map.delete(id));
  hidden.forEach(id => map.delete(id));
  return Array.from(map.values()).sort((a, b) => b.savedAt - a.savedAt);
}
function renderResponses() {
  const list = mergedList();
  const box = $("#resp-list");
  $("#resp-tools").hidden = list.length === 0;
  if (!list.length) { box.innerHTML = '<div class="card soft"><p>No responses yet.</p></div>'; return; }
  box.innerHTML = list.map(e =>
    '<div class="card resp ' + (e.type === "needs" ? "needs" : "") + '" data-id="' + esc(e.id) + '">' +
    '<span class="pill">' + (e.type === "needs" ? "🧳 Needs" : "🍽️ Meals") + '</span> ' +
    (e.imported ? '<span class="pill">imported</span> ' : "") +
    (e.pending ? '<span class="pill">⚠️ not sent live yet</span> ' : "") +
    '<span class="meta">' + (e.savedAt ? "Saved " + esc(fmtWhen(e.savedAt)) : "") + (e.submittedBy ? " · From <strong>" + esc(e.submittedBy) + "</strong>" : "") + '</span>' +
    '<div class="summary">' + esc(summaryText(e)) + '</div>' +
    '<div class="btn-row"><button type="button" class="btn ghost small" data-del="' + esc(e.id) + '">Hide on this device</button></div></div>'
  ).join("");
}
function setStatus(msg) { const el = $("#live-status"); if (el) el.textContent = msg; }
async function refreshResponses(manual) {
  if (refreshing) return;
  refreshing = true;
  if (manual) setStatus("Refreshing…");
  try {
    await retryUnsynced();
    const s = await fetchShared();
    shared = Object.assign(s, { at: Date.now() });
    rememberSeen(s.live.concat(s.archived).filter(e => !s.blocked.has(e.id)));
    renderResponses();
    const n = mergedList().length;
    const when = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });
    if (s.liveOk) setStatus("🟢 Live · " + n + " response" + (n === 1 ? "" : "s") + " · updated " + when + " · refreshes every " + Math.round(BACKEND.refreshMs / 1000) + "s");
    else setStatus("🟠 Couldn't reach the live service. Showing saved answers (" + n + ") · " + when);
  } finally { refreshing = false; }
}
let timer = null;
function currentTab() { return (location.hash.slice(1) || "welcome"); }
function startAutoRefresh() {
  if (timer) return;
  timer = setInterval(() => { if (!document.hidden && currentTab() === "responses") refreshResponses(false); }, BACKEND.refreshMs);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && currentTab() === "responses") refreshResponses(false); });
}
function parseImport(text) {
  const out = [];
  const reEsc = (s) => s.replace(/[.*+?^\${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(reEsc(MARK_START) + "\\s*([\\s\\S]*?)\\s*" + reEsc(MARK_END), "g");
  let m;
  while ((m = re.exec(text))) { try { out.push(JSON.parse(m[1])); } catch (e) {} }
  if (!out.length) {
    const t = text.trim();
    if (t.startsWith("{") || t.startsWith("[")) {
      try { const v = JSON.parse(t); (Array.isArray(v) ? v : [v]).forEach(x => out.push(x)); } catch (e) {}
    }
  }
  return out.map(cleanEntry).filter(Boolean);
}
function initResponses() {
  $("#import-btn").addEventListener("click", () => {
    const msg = $("#import-msg");
    const found = parseImport($("#import-text").value || "");
    if (!found.length) { msg.textContent = "No summary found. Paste the whole copied summary, including the \"FAMILY VISIT DATA\" lines."; return; }
    const list = loadStore();
    const hidden = loadHidden();
    let added = 0;
    found.forEach(e => {
      hidden.delete(e.id);
      if (list.some(x => x.id === e.id) || mergedList().some(x => x.id === e.id)) return;
      list.push(Object.assign({}, e, { savedAt: e.savedAt || Date.now(), imported: true, synced: true }));
      added++;
    });
    saveStore(list); saveHidden(hidden);
    msg.textContent = added ? "Imported " + added + " response" + (added > 1 ? "s" : "") + "." : "That summary is already here.";
    if (added) $("#import-text").value = "";
    renderResponses();
  });
  $("#resp-list").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-del]");
    if (!b) return;
    if (!confirm("Hide this response on this device? (It stays in the shared list for others.)")) return;
    const hidden = loadHidden(); hidden.add(b.dataset.del); saveHidden(hidden);
    renderResponses();
  });
  $("#refresh-now").addEventListener("click", () => refreshResponses(true));
  $("#copy-all").addEventListener("click", async () => {
    const text = mergedList().map(e => shareText(cleanForSend(e))).join("\n\n");
    await copyText(text, null);
    alert("All responses copied.");
  });
  $("#clear-all").addEventListener("click", () => {
    if (!confirm("Hide all current responses on this device?")) return;
    const hidden = loadHidden(); mergedList().forEach(e => hidden.add(e.id)); saveHidden(hidden);
    renderResponses();
  });
}

/* ---------- start ---------- */
renderDates();
initMeals();
initNeeds();
initResponses();
startAutoRefresh();
showTab(location.hash.slice(1) || "welcome");
