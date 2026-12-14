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

const PEOPLE = ["Chintu", "Srijana", "Bunu", "Bambi", "Everyone"];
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
  if (name === "responses") renderResponses();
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
    const form = ev.target;
    const days = collectDays().filter(d => d.date || d.who.length || d.diet || d.favorites || d.avoid);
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

function commit(entry, box) {
  const list = loadStore();
  list.push(entry);
  const ok = saveStore(list);
  showDone(box, entry, ok);
}
function showDone(box, entry, ok) {
  const text = shareText(entry);
  box.hidden = false;
  box.innerHTML = '<h2>' + (ok ? "✅ Saved!" : "⚠️ Couldn't save on this device") + '</h2>' +
    '<p>' + (ok ? "Your answers are saved on this device. " : "") + 'To get them to Joseph, send a text or copy the summary and paste it into a message to him.</p>' +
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

/* ---------- responses ---------- */
function renderResponses() {
  const list = loadStore().slice().sort((a, b) => b.savedAt - a.savedAt);
  const box = $("#resp-list");
  $("#resp-tools").hidden = list.length === 0;
  if (!list.length) { box.innerHTML = '<div class="card soft"><p>No responses saved on this device yet.</p></div>'; return; }
  box.innerHTML = list.map(e =>
    '<div class="card resp ' + (e.type === "needs" ? "needs" : "") + '">' +
    '<span class="pill">' + (e.type === "needs" ? "🧳 Needs" : "🍽️ Meals") + '</span> ' +
    (e.imported ? '<span class="pill">imported</span> ' : "") +
    '<span class="meta">Saved ' + esc(fmtWhen(e.savedAt)) + (e.submittedBy ? " · " + esc(e.submittedBy) : "") + '</span>' +
    '<div class="summary">' + esc(summaryText(e)) + '</div>' +
    '<div class="btn-row"><button type="button" class="btn ghost small" data-del="' + esc(e.id) + '">Delete</button></div></div>'
  ).join("");
  $$("[data-del]", box).forEach(b => b.addEventListener("click", () => {
    if (!confirm("Delete this response from this device?")) return;
    saveStore(loadStore().filter(e => e.id !== b.dataset.del));
    renderResponses();
  }));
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
  return out.filter(e => e && (e.type === "meals" || e.type === "needs"));
}
function initResponses() {
  $("#import-btn").addEventListener("click", () => {
    const msg = $("#import-msg");
    const found = parseImport($("#import-text").value || "");
    if (!found.length) { msg.textContent = "No summary found. Paste the whole copied summary, including the \"FAMILY VISIT DATA\" lines."; return; }
    const list = loadStore();
    let added = 0;
    found.forEach(e => {
      if (e.id && list.some(x => x.id === e.id)) return;
      list.push({ ...e, id: e.id || uid(), savedAt: e.savedAt || Date.now(), imported: true });
      added++;
    });
    saveStore(list);
    msg.textContent = added ? "Imported " + added + " response" + (added > 1 ? "s" : "") + "." : "That summary is already here.";
    if (added) $("#import-text").value = "";
    renderResponses();
  });
  $("#copy-all").addEventListener("click", async () => {
    const text = loadStore().map(shareText).join("\n\n");
    await copyText(text, null);
    alert("All responses copied.");
  });
  $("#clear-all").addEventListener("click", () => {
    if (!confirm("Clear all responses saved on this device?")) return;
    saveStore([]); renderResponses();
  });
}

/* ---------- start ---------- */
renderDates();
initMeals();
initNeeds();
initResponses();
showTab(location.hash.slice(1) || "welcome");
