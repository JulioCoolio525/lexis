{
// ---------- Config ----------
const CFG = { url: "https://jhqeagdfwtctzjvdfygv.supabase.co", anon: "sb_publishable_5rKm-UUaAUf3f6DaEDZDsA_8kXTFyR1" };

const THEMES = [
  { id: "midnight", name: "Midnight", bg: "#0F1420", ink: "#F2EFE8", sub: "#9AA3B5", acc: "#E3B661", dark: true, serif: true },
  { id: "paper", name: "Paper", bg: "#F4EFE6", ink: "#1F1B16", sub: "#6E655A", acc: "#B0543C", dark: false, serif: true },
  { id: "ink", name: "Ink", bg: "#000000", ink: "#FFFFFF", sub: "#8E8E93", acc: "#FFFFFF", dark: true, serif: false },
  { id: "sage", name: "Sage", bg: "#DDE5D6", ink: "#1E2A1F", sub: "#5B6B5C", acc: "#3F6B4A", dark: false, serif: true },
  { id: "ocean", name: "Ocean", bg: "#123A4A", ink: "#EAF4F4", sub: "#9EC1C6", acc: "#7FD1C2", dark: true, serif: false },
  { id: "rose", name: "Rose", bg: "#F3DCD8", ink: "#3A1F22", sub: "#7D5A5D", acc: "#A8434F", dark: false, serif: true },
  { id: "slate", name: "Slate", bg: "#2B2F36", ink: "#ECECEC", sub: "#A0A6AE", acc: "#9EC1FF", dark: true, serif: false },
  { id: "sunlit", name: "Sunlit", bg: "#F6D9A8", ink: "#3B2A12", sub: "#7A6040", acc: "#A4511F", dark: false, serif: false },
];
const TAILORED = [
  ["Deal Room", "Banking, leveraged finance, credit and PE"],
  ["Credit Investing", "Leveraged loans, high yield, distressed debt, bankruptcy"],
  ["Venture & Startups", "Term sheets, cap tables, SaaS metrics, startup lore"],
  ["Healthcare & Biotech", "Healthcare services, pharma, reimbursement, trials"],
  ["Cross-Field", "One word, different meanings across disciplines"],
  ["Quant & Science", "Stats, math, physics, CS and oddly named ideas"],
  ["Erudite", "Rich words for everyday thinking and talking"],
  ["Mind, Law & Rhetoric", "Philosophy, psychology, contract law, debate"],
  ["Wildcards", "Chess, music, medicine, biology, design, cooking, econ history"],
];
const TAILORED_IDS = new Set(TAILORED.map(t => t[0]));
const GENERAL = ["Emotions", "Character", "Communication", "Mind & Ideas", "Society & Power", "Business & Money", "Action & Change", "General"];
const LEVELS = [["intermediate", "Intermediate"], ["advanced", "Advanced"], ["expert", "Expert"]];
const INTERVALS = [0, 1, 3, 7, 16, 35];

const GAMES = {
  gap: { title: "Fill the Gap", sub: "Pick the precise word for a real sentence, against near-miss options.", pts: 10 },
  field: { title: "Field Switch", sub: "One word, several fields. Match the meaning to the context.", pts: 10 },
  recall: { title: "Recall", sub: "See the meaning and the sentence, then type the word from memory.", pts: 15, prod: true },
  use: { title: "Use It", sub: "Write your own sentence with the word, then judge it against the model.", pts: 25, prod: true },
  clarity: { title: "Clarity Edit", sub: "Pick the clearest revision of a murky sentence. After Williams and Pinker.", pts: 10, craft: true },
  rewrite: { title: "Rewrite", sub: "Revise a murky sentence yourself, then compare with the strongest version.", pts: 25, craft: true },
  structure: { title: "Lead With It", sub: "Choose the opening that leads with the answer. After Minto, McEnerney, Winston.", pts: 10, craft: true },
  usage: { title: "Usage Court", sub: "Real rule, formal convention, or myth? After Curzan and Garner.", pts: 10, craft: true },
  roots: { title: "Root Lab", sub: "Decode advanced words from their Greek and Latin parts. After Flanigan and Lewis.", pts: 10, craft: true },
};

// ---------- Storage ----------
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const defaultState = () => ({
  favorites: [], learned: [], custom: [], levels: ["advanced"], categories: [], theme: "midnight",
  mastery: {}, history: [], streak: 1, lastDay: "",
  stats: { wordsSeen: 0, quizzesTaken: 0, bestQuiz: 0, workoutsDone: 0, bestWorkout: 0, bestStreak: 1 },
});
let S = Object.assign(defaultState(), LS.get("lexis.state", {}));
const save = () => { LS.set("lexis.state", S); Sync.soon(); };

let WORDS = [], BYID = new Map(), CRAFT = null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const word = id => BYID.get(id) || S.custom.find(w => w.id === id);
const isFresh = w => (w.c || []).includes("Fresh Picks");
const deckOf = w => TAILORED.find(t => (w.c || []).includes(t[0]))?.[0];
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200); }

// ---------- Theme ----------
function applyTheme() {
  const t = THEMES.find(x => x.id === S.theme) || THEMES[0];
  const r = document.documentElement.style;
  r.setProperty("--bg", t.bg); r.setProperty("--ink", t.ink); r.setProperty("--sub", t.sub); r.setProperty("--acc", t.acc);
  r.setProperty("--face", t.serif ? "var(--serif)" : "var(--sans)");
  r.setProperty("color-scheme", t.dark ? "dark" : "light");
  document.querySelector('meta[name=theme-color]').content = t.bg;
}

// ---------- Pool & mastery ----------
function pool() {
  const lv = new Set(S.levels), cats = new Set(S.categories), learned = new Set(S.learned);
  const mine = S.custom.filter(w => !learned.has(w.id));
  let f = WORDS.filter(w => (!lv.size || lv.has(w.l || "advanced")) && (!cats.size || (w.c || []).some(c => cats.has(c))) && !learned.has(w.id));
  if (!f.length) f = WORDS.filter(w => !lv.size || lv.has(w.l || "advanced"));
  return (f.length ? f : WORDS).concat(mine);
}
function record(key, correct, production, gate = true) {
  const e = S.mastery[key] || { b: 0, d: 0, a: 0, c: 0, p: 0 };
  e.a++; e.s = Date.now();
  if (correct) {
    e.c++; if (production) e.p++;
    const ceil = (!gate || e.p > 0) ? 5 : 3;
    e.b = Math.min(ceil, e.b + 1);
  } else e.b = Math.max(0, e.b - 2);
  e.d = Date.now() + INTERVALS[Math.min(e.b, 5)] * 864e5;
  S.mastery[key] = e;
}
function summary() {
  const now = Date.now(); let due = 0, learning = 0, familiar = 0, mastered = 0;
  for (const [k, e] of Object.entries(S.mastery)) {
    if (!/^\d+$/.test(k)) continue;
    if (e.d <= now) due++;
    if (e.b === 5) mastered++; else if (e.b >= 3) familiar++; else learning++;
  }
  return { due, learning, familiar, mastered };
}
const recentlyDone = (key, hours) => { const e = S.mastery[key]; return !!(e && e.s && Date.now() - e.s < hours * 36e5); };
const boxLabel = b => b == null ? "New" : b === 5 ? "Mastered" : b >= 3 ? "Familiar" : "Learning";
function markSeen(w) {
  if (S.history[0] === w.id) return;
  const isNew = !S.history.includes(w.id);
  S.history = [w.id, ...S.history.filter(x => x !== w.id)].slice(0, 500);
  if (isNew) S.stats.wordsSeen++;
  save();
}
function touchStreak() {
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  if (S.lastDay === key) return;
  const y = new Date(Date.now() - 864e5), ykey = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
  S.streak = S.lastDay === ykey ? S.streak + 1 : 1;
  S.stats.bestStreak = Math.max(S.stats.bestStreak || 1, S.streak);
  S.lastDay = key; save();
}

// ---------- Sync (Supabase) ----------
const Sync = (() => {
  let meta = LS.get("lexis.sync", { lastPull: null, snap: {} });
  let key = LS.get("lexis.key", "");
  let status = "", busy = false, timer = null;
  const ready = () => key && !CFG.url.startsWith("__");
  const H = () => ({ apikey: CFG.anon, "x-lexis-key": key, "Content-Type": "application/json" });
  const setStatus = s => { status = s; const p = $("#syncpill"); if (p) p.innerHTML = s; };

  function snapshot() {
    const o = {};
    for (const [k, e] of Object.entries(S.mastery)) o["m:" + k] = { b: e.b, d: Math.round(e.d), a: e.a, c: e.c, p: e.p, s: Math.round(e.s || 0) };
    for (const id of S.favorites) o["f:" + id] = { on: true };
    for (const id of S.learned) o["l:" + id] = { on: true };
    for (const w of S.custom) o["w:" + w.id] = w;
    if (S.settingsSet) o["s:settings"] = { levels: [...S.levels].sort(), categories: [...S.categories].sort(), theme: S.theme };
    o["x:stats"] = S.stats;
    return o;
  }
  const hashAll = snap => Object.fromEntries(Object.entries(snap).map(([k, v]) => [k, JSON.stringify(v)]));

  function apply(k, v, t) {
    const [kind, id] = [k.slice(0, 1), k.slice(2)];
    if (kind === "m") S.mastery[id] = { b: v.b | 0, d: +v.d || 0, a: v.a | 0, c: v.c | 0, p: v.p | 0, s: +v.s || 0 };
    else if (kind === "f") {
      const n = +id; S.favorites = S.favorites.filter(x => x !== n);
      if (v.on) S.favorites.unshift(n);
    } else if (kind === "l") {
      const n = +id; S.learned = S.learned.filter(x => x !== n);
      if (v.on) S.learned.push(n);
    } else if (kind === "w") {
      const n = +id; S.custom = S.custom.filter(w => w.id !== n);
      if (!v.del) S.custom.unshift(v);
    } else if (kind === "s") {
      S.settingsSet = true;
      if (Array.isArray(v.levels)) S.levels = v.levels;
      if (Array.isArray(v.categories)) S.categories = v.categories;
      if (v.theme) S.theme = v.theme;
    }
  }
  function mergeStats(v) {
    for (const f of Object.keys(S.stats)) S.stats[f] = Math.max(S.stats[f] || 0, +v[f] || 0);
    for (const f of Object.keys(v)) if (!(f in S.stats)) S.stats[f] = +v[f] || 0;
  }

  async function pull(since) {
    const rows = []; let offset = 0;
    for (;;) {
      let q = `${CFG.url}/rest/v1/lexis_sync?select=k,v,t,updated_at&order=updated_at.asc,k.asc&limit=1000&offset=${offset}`;
      if (since) q += `&updated_at=gt.${encodeURIComponent(since)}`;
      const r = await fetch(q, { headers: H() });
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? "passphrase rejected" : "pull " + r.status);
      const page = await r.json(); rows.push(...page);
      if (page.length < 1000) break; offset += 1000;
    }
    return rows;
  }
  async function push(items) {
    for (let i = 0; i < items.length; i += 500) {
      const r = await fetch(`${CFG.url}/rest/v1/rpc/lexis_push`, { method: "POST", headers: H(), body: JSON.stringify({ items: items.slice(i, i + 500) }) });
      if (!r.ok) throw new Error("push " + r.status);
    }
  }

  async function run() {
    if (!ready() || busy) return;
    busy = true; setStatus("Syncing…");
    try {
      const first = !meta.lastPull, now = Date.now();
      const cur = snapshot(), prev = meta.snap || {};
      const out = new Map();
      for (const [k, v] of Object.entries(cur)) if (JSON.stringify(v) !== prev[k]) out.set(k, { k, v, t: now });
      for (const k of Object.keys(prev)) if (!(k in cur)) {
        if (k.startsWith("f:") || k.startsWith("l:")) out.set(k, { k, v: { on: false }, t: now });
        else if (k.startsWith("w:")) out.set(k, { k, v: { del: true }, t: now });
      }
      const remote = await pull(meta.lastPull);
      let maxU = meta.lastPull, changed = false;
      for (const r of remote) {
        if (!maxU || r.updated_at > maxU) maxU = r.updated_at;
        if (r.k === "x:stats") { mergeStats(r.v); changed = true; continue; }
        const mine = out.get(r.k);
        if (mine && !first && mine.t >= r.t) continue;
        apply(r.k, r.v, r.t); out.delete(r.k); changed = true;
      }
      if (remote.some(r => r.k === "x:stats") || out.has("x:stats")) out.set("x:stats", { k: "x:stats", v: S.stats, t: now });
      if (out.size) await push([...out.values()]);
      const after = await pull(maxU); // pick up our own write stamps so they aren't re-pulled later
      for (const r of after) if (!maxU || r.updated_at > maxU) maxU = r.updated_at;
      meta = { lastPull: maxU, snap: hashAll(snapshot()), at: Date.now() };
      LS.set("lexis.sync", meta); LS.set("lexis.state", S);
      setStatus(`Synced <b>${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</b>`);
      if (changed) { applyTheme(); render(); }
    } catch (e) {
      setStatus("Sync paused: " + esc(e.message || e));
    } finally { busy = false; }
  }
  return {
    get key() { return key; }, get status() { return status; }, ready,
    setKey(k, now = true) { key = k.trim(); LS.set("lexis.key", key); meta = { lastPull: null, snap: {} }; LS.set("lexis.sync", meta); if (now) run(); },
    soon() { clearTimeout(timer); timer = setTimeout(run, 2500); },
    run,
    init() { if (!ready()) setStatus(CFG.url.startsWith("__") ? "Sync not configured" : "Add your passphrase in Settings"); else run(); },
  };
})();

// ---------- Word card ----------
function cardHTML(w, expanded) {
  const m = S.mastery[String(w.id)];
  const fav = S.favorites.includes(w.id), learned = S.learned.includes(w.id);
  const deck = deckOf(w);
  const senses = (w.z || []).slice(0, expanded ? 8 : 3);
  return `<article class="card">
    ${deck || isFresh(w) ? `<div class="deck">${isFresh(w) ? "Fresh pick" + (deck ? " · " : "") : ""}${esc(deck || "")}</div>` : ""}
    <h2 class="word" style="margin:0">${esc(w.w)}</h2>
    <div class="pos">${esc(w.p)}${w.h && w.h !== w.w ? ` · ${esc(w.h)}` : ""}</div>
    <p class="def">${esc(w.d)}</p>
    ${w.e ? `<p class="ex">${esc(w.e)}</p>` : ""}
    ${(w.s || []).length ? `<div class="syn">Similar: ${esc(w.s.slice(0, 6).join(", "))}</div>` : ""}
    ${senses.length ? `<div class="box"><h4>ACROSS FIELDS</h4>${senses.map(s => `<div class="sense"><b>${esc(s.f)}</b><span>${esc(s.m)}</span></div>`).join("")}</div>` : ""}
    ${w.y ? `<div class="box"><h4>ORIGIN</h4><div>${esc(w.y)}</div></div>` : ""}
    ${w.i && expanded ? `<div class="box"><h4>WHY IT'S INTERESTING</h4><div>${esc(w.i)}</div></div>` : ""}
    <div class="cardbar">
      <button class="iconbtn ${fav ? "on" : ""}" data-act="fav" data-id="${w.id}" title="Save (F)" aria-label="Save">${fav ? "♥" : "♡"}</button>
      <button class="iconbtn ${learned ? "on" : ""}" data-act="learned" data-id="${w.id}" title="Mark known (K)" aria-label="Mark known">✓</button>
      ${w.i && !expanded ? `<button class="btn ghost" data-act="open" data-id="${w.id}">Go deeper</button>` : ""}
      <span class="spacer"></span>
      <span class="mbadge">${boxLabel(m?.b)}</span>
    </div>
  </article>`;
}
function toggleFav(id) { S.favorites = S.favorites.includes(id) ? S.favorites.filter(x => x !== id) : [id, ...S.favorites]; save(); }
function toggleLearned(id) { S.learned = S.learned.includes(id) ? S.learned.filter(x => x !== id) : [...S.learned, id]; save(); }
function openWord(id) {
  const w = word(id); if (!w) return;
  markSeen(w);
  $("#sheetBody").innerHTML = cardHTML(w, true);
  $("#sheet").hidden = false;
}

// ---------- Views ----------
let view = "today";
const feed = { list: [], i: 0 };
function refillFeed() {
  const p = pool(), recent = new Set(S.history.slice(0, 300));
  let c = p.filter(w => !recent.has(w.id)); if (c.length < 30) c = p;
  feed.list.push(...shuffle(c).slice(0, 40));
}
function vToday() {
  if (feed.i >= feed.list.length - 3) refillFeed();
  const w = feed.list[feed.i]; if (w) markSeen(w);
  const sm = summary();
  return `<h1>Today</h1>
    <p class="lede">${sm.due ? `${sm.due} word${sm.due === 1 ? "" : "s"} due for review. ` : ""}Streak ${S.streak} day${S.streak === 1 ? "" : "s"}.</p>
    ${w ? cardHTML(w) : `<div class="empty">No words match your settings.</div>`}
    <div class="row" style="margin-top:14px;justify-content:space-between">
      <button class="btn ghost" data-act="prev" ${feed.i ? "" : "disabled"}>← Previous</button>
      <span class="small"><span class="kbd">←</span> <span class="kbd">→</span> to move, <span class="kbd">F</span> save</span>
      <button class="btn" data-act="next">Next word →</button>
    </div>
    <div class="stats">
      <div class="stat"><b>${sm.mastered}</b><span>Mastered</span></div>
      <div class="stat"><b>${sm.familiar}</b><span>Familiar</span></div>
      <div class="stat"><b>${sm.learning}</b><span>Learning</span></div>
      <div class="stat"><b>${S.stats.wordsSeen}</b><span>Words seen</span></div>
    </div>`;
}
function vPractice() {
  const sm = summary();
  const g = k => `<button class="game" data-act="game" data-kind="${k}"><b>${GAMES[k].title}</b><span>${GAMES[k].sub}</span></button>`;
  return `<h1>Practice</h1><p class="lede">Recognize, then produce. Words climb from Learning to Mastered as you use them.</p>
    <div class="hero"><h2>Daily workout</h2>
      <p class="small" style="margin:0 0 14px">About 15 exercises: precision, range, recall, your own sentences, then two writing drills. ${sm.due} due · ${sm.learning} learning · ${sm.familiar} familiar · ${sm.mastered} mastered.</p>
      <div class="row">
        <button class="btn" data-act="workout" data-src="smart">Start workout</button>
        <button class="btn ghost" data-act="workout" data-src="favorites">From saved words</button>
        <button class="btn ghost" data-act="workout" data-src="tailored">Made for you</button>
      </div></div>
    <h2>Vocabulary games</h2><div class="games">${["gap", "field", "recall", "use"].map(g).join("")}</div>
    <h2>Writing craft</h2><div class="games">${["clarity", "rewrite", "structure", "usage", "roots"].map(g).join("")}</div>
    <h2>Principles</h2><div class="list">${(CRAFT?.principles || []).map(p => `<div class="item" style="display:block"><div class="w" style="font-size:16px">${esc(p.title)}</div><div class="small">${esc(p.source)}</div><div style="font-size:14.5px;margin-top:4px">${esc(p.summary)}</div></div>`).join("")}</div>`;
}
let browse = { q: "", deck: null };
function vBrowse() {
  const q = browse.q.trim().toLowerCase();
  let list = [];
  if (q) list = WORDS.concat(S.custom).filter(w => w.w.toLowerCase().includes(q) || (q.length > 3 && w.d.toLowerCase().includes(q)))
    .sort((a, b) => (b.w.toLowerCase().startsWith(q)) - (a.w.toLowerCase().startsWith(q)) || a.w.length - b.w.length).slice(0, 80);
  else if (browse.deck) list = WORDS.filter(w => (w.c || []).includes(browse.deck)).sort((a, b) => a.w.localeCompare(b.w));
  const count = d => WORDS.filter(w => (w.c || []).includes(d)).length;
  const deckBtn = d => `<button class="chip ${browse.deck === d ? "on" : ""}" data-act="deck" data-deck="${esc(d)}">${esc(d)}<small>${count(d)}</small></button>`;
  return `<h1>Browse</h1><p class="lede">${WORDS.length.toLocaleString()} words.</p>
    <input class="search" id="q" placeholder="Search words or meanings" value="${esc(browse.q)}" autocomplete="off">
    <h2>Made for you</h2><div class="chips">${TAILORED.map(t => deckBtn(t[0])).join("")}</div>
    <h2>General</h2><div class="chips">${GENERAL.map(deckBtn).join("")}</div>
    ${list.length ? `<h2>${q ? "Results" : esc(browse.deck)}</h2><div class="list">${list.map(itemHTML).join("")}</div>` : (q ? `<p class="empty" style="margin-top:20px">No matches.</p>` : "")}`;
}
const itemHTML = w => `<button class="item" data-act="open" data-id="${w.id}"><span class="w">${esc(w.w)}</span><span class="d">${esc(w.d)}</span></button>`;
function vSaved() {
  const favs = S.favorites.map(word).filter(Boolean);
  const learned = S.learned.map(word).filter(Boolean);
  const fresh = S.custom.filter(isFresh), mine = S.custom.filter(w => !isFresh(w));
  return `<h1>Saved</h1><p class="lede">${favs.length} saved · ${learned.length} marked known.</p>
    ${favs.length ? `<div class="list">${favs.map(itemHTML).join("")}</div>` : `<div class="empty">Tap ♡ on any word to save it here.</div>`}
    <h2>Your own words</h2>
    <form id="addw" class="card" style="padding:18px">
      <div class="row"><input type="text" name="w" placeholder="Word" required style="flex:1 1 160px"><input type="text" name="p" placeholder="Part of speech" style="flex:1 1 140px"></div>
      <input type="text" name="d" placeholder="Definition" required style="width:100%;margin-top:10px">
      <input type="text" name="e" placeholder="Example sentence (optional)" style="width:100%;margin-top:10px">
      <div class="row" style="margin-top:12px"><button class="btn">Add word</button></div>
    </form>
    ${mine.length ? `<div class="list" style="margin-top:12px">${mine.map(itemHTML).join("")}</div>` : ""}
    ${fresh.length ? `<h2>Fresh picks</h2><p class="small">Added each week from what you've been talking about.</p><div class="list">${fresh.map(itemHTML).join("")}</div>` : ""}
    ${learned.length ? `<h2>Marked known</h2><div class="list">${learned.map(itemHTML).join("")}</div>` : ""}`;
}
function vSettings() {
  const cats = new Set(S.categories), lv = new Set(S.levels);
  const chip = (d, on, act) => `<button class="chip ${on ? "on" : ""}" data-act="${act}" data-v="${esc(d)}">${esc(d)}</button>`;
  return `<h1>Settings</h1><p class="lede">Everything here syncs with Lexis on your iPhone.</p>
    <h2>Sync</h2>
    <div class="set"><div><b>Status</b><p id="syncstatus">${Sync.status || "Not synced yet"}</p></div><button class="btn ghost" data-act="syncnow">Sync now</button></div>
    <div class="set"><div style="flex:1"><b>Passphrase</b><p>Enter it once on each device. It keeps your progress private.</p>
      <div class="row" style="margin-top:8px"><input type="password" id="pass" value="${esc(Sync.key)}" placeholder="Passphrase" style="flex:1 1 220px" autocomplete="off"><button class="btn ghost" data-act="savekey">Save</button></div></div></div>
    <h2>Decks</h2><p class="small">Pick none to draw from every deck.</p>
    <div class="chips">${TAILORED.map(t => chip(t[0], cats.has(t[0]), "cat")).join("")}</div>
    <div class="chips" style="margin-top:10px">${GENERAL.map(d => chip(d, cats.has(d), "cat")).join("")}</div>
    <h2>Levels</h2><div class="chips">${LEVELS.map(([id, t]) => `<button class="chip ${lv.has(id) ? "on" : ""}" data-act="level" data-v="${id}">${t}</button>`).join("")}</div>
    <h2>Theme</h2><div class="themes">${THEMES.map(t => `<button class="swatch ${S.theme === t.id ? "on" : ""}" data-act="theme" data-v="${t.id}" style="background:${t.bg};color:${t.ink}">${t.name}<br><span style="color:${t.acc};font-size:20px">●</span></button>`).join("")}</div>
    <h2>Progress</h2>
    <div class="stats">
      <div class="stat"><b>${S.stats.workoutsDone}</b><span>Workouts</span></div>
      <div class="stat"><b>${S.stats.bestWorkout}</b><span>Best workout</span></div>
      <div class="stat"><b>${S.stats.bestStreak}</b><span>Best streak</span></div>
      <div class="stat"><b>${S.stats.quizzesTaken}</b><span>Quizzes</span></div>
    </div>`;
}

// ---------- Exercises ----------
function blank(sentence, w) {
  if (!sentence) return null;
  const stem = w.slice(0, Math.max(4, w.length - 1)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`\\b${stem}\\w*`, "gi");
  return re.test(sentence) ? sentence.replace(re, "_____") : null;
}
function gapQ(t, distract) {
  const s = blank(t.e, t.w); if (!s) return null;
  if (Array.isArray(t.g)) {
    // Options a local model checked can't also fill the blank.
    const v = shuffle(t.g.map(id => BYID.get(id)).filter(Boolean)).slice(0, 3);
    if (v.length < 3) return null;
    const o = shuffle([...v.map(w => w.w), t.w]);
    return { kind: "gap", word: t, label: "Fill the gap", prompt: s, opts: o, ans: o.indexOf(t.w) };
  }
  const lower = t.w.toLowerCase(), deck = deckOf(t);
  let picks = deck ? shuffle(WORDS.filter(w => w.id !== t.id && w.p === t.p && (w.c || []).includes(deck) && w.w.toLowerCase() !== lower)).slice(0, 3) : [];
  if (picks.length < 3) picks = picks.concat(shuffle(distract.filter(w => w.id !== t.id && w.p === t.p && w.w.toLowerCase() !== lower && !picks.includes(w))).slice(0, 3 - picks.length));
  if (picks.length < 3) return null;
  const opts = shuffle([...picks.map(w => w.w), t.w]);
  return { kind: "gap", word: t, label: "Fill the gap", prompt: s, opts, ans: opts.indexOf(t.w) };
}
function fieldQ(w) {
  if ((w.z || []).length < 2) return null;
  const sense = pick(w.z); const opts = [sense.m];
  for (const s of w.z) if (s.m !== sense.m && opts.length < 4) opts.push(s.m);
  if (opts.length < 3) for (const m of shuffle(WORDS.filter(x => x.id !== w.id && (x.z || []).length)).flatMap(x => x.z.map(s => s.m))) { if (!opts.includes(m) && opts.length < 4) opts.push(m); }
  const sh = shuffle(opts);
  return { kind: "field", word: w, label: `What does it mean in ${sense.f.toLowerCase()}?`, prompt: w.w, big: true, opts: sh, ans: sh.indexOf(sense.m) };
}
function recallQ(w) {
  if (w.w.replace(/[^a-z]/gi, "").length < 3 || w.w.length > 32) return null;
  return { kind: "recall", word: w, clue: w.d, sentence: blank(w.e, w.w) };
}
function useQ(w) {
  const sense = (w.c || []).includes("Cross-Field") && (w.z || []).length ? pick(w.z) : null;
  const sc = sense ? `Use it in its ${sense.f.toLowerCase()} sense.` : ({
    "Deal Room": "Say it the way you would on a deal team call.", "Credit Investing": "Say it the way you would on a deal team call.",
    "Venture & Startups": "Use it in feedback on a startup pitch.", "Healthcare & Biotech": "Use it describing a healthcare company or drug.",
    "Quant & Science": "Use it explaining an idea to a smart friend outside your field.",
    "Mind, Law & Rhetoric": "Use it in an argument you might make in a debate or seminar.", "Wildcards": "Use it in a sentence about one of your hobbies.",
  }[deckOf(w)] || "Use it in a sentence about something from your own week.");
  return { kind: "use", word: w, sense, scenario: sc };
}
function prioritized(items, keyf) {
  const now = Date.now(), due = [], fresh = [], rest = [], recent = [];
  for (const it of shuffle(items)) { const k = keyf(it), e = S.mastery[k]; if (recentlyDone(k, 48)) recent.push(it); else if (!e) fresh.push(it); else if (e.d <= now) due.push(it); else rest.push(it); }
  recent.sort((a, b) => (S.mastery[keyf(a)].s || 0) - (S.mastery[keyf(b)].s || 0));
  return due.concat(fresh, rest, recent);
}
const principle = id => CRAFT.principles.find(p => p.id === id);
function craftQs(kind, n) {
  const b = CRAFT;
  if (kind === "clarity") return prioritized(b.clarity, i => "craft.clarity." + i.id).slice(0, n).map(i => { const o = shuffle(i.options); return { kind, key: "craft.clarity." + i.id, label: "Which revision is clearest?", prompt: i.murky, context: i.context, opts: o, ans: o.indexOf(i.options[0]), why: i.why, pr: principle(i.principle) }; });
  if (kind === "rewrite") return prioritized(b.clarity, i => "craft.rewrite." + i.id).slice(0, n).map(i => ({ kind, key: "craft.rewrite." + i.id, item: i, pr: principle(i.principle) }));
  if (kind === "structure") return prioritized(b.structure, i => "craft.structure." + i.id).slice(0, n).map(i => { const o = shuffle(i.options); return { kind, key: "craft.structure." + i.id, label: i.question, prompt: i.scenario, opts: o, ans: o.indexOf(i.options[0]), why: i.why, pr: principle(i.principle) }; });
  if (kind === "usage") return prioritized(b.usage, i => "craft.usage." + i.id).slice(0, n).map(i => ({ kind, key: "craft.usage." + i.id, label: "Rule, convention, or myth?", prompt: `“${i.claim}”`, opts: ["Real rule", "Formal convention", "Myth"], ans: ["rule", "convention", "myth"].indexOf(i.verdict), why: i.explanation, pr: principle("rules-myths") }));
  if (kind === "roots") return prioritized(b.roots, i => "craft.roots." + i.id).slice(0, n).map(i => { const o = shuffle([i.meaning, ...i.distractors]); return { kind, key: "craft.roots." + i.id, label: "Decode it from its parts", prompt: i.word, big: true, opts: o, ans: o.indexOf(i.meaning), why: `${i.word}: ${i.meaning.toLowerCase()}.`, reveal: i.parts.map(p => `${p.p} (${p.m})`).join(" + "), pr: principle("roots") }; });
  return [];
}
function candidates(src) {
  let list = [];
  if (src === "smart") {
    // A few reviews, a couple of saved words, mostly never-practiced words; nothing from the last 20 hours.
    const now = Date.now(), recent = id => recentlyDone(String(id), 20);
    const reviews = Object.entries(S.mastery).filter(([k, e]) => /^\d+$/.test(k) && e.d <= now && !recent(k)).sort((a, b) => a[1].b - b[1].b).map(([k]) => word(+k)).filter(Boolean).slice(0, 4);
    const saved = shuffle(S.favorites.map(word).filter(w => w && !recent(w.id) && (S.mastery[w.id]?.b ?? 0) < 5)).slice(0, 2);
    const fresh = shuffle(pool().filter(w => !S.mastery[w.id]));
    list = shuffle([...reviews, ...saved, ...fresh.slice(0, 10)]).concat(fresh.slice(10, 260), shuffle(pool().filter(w => !recent(w.id))).slice(0, 100));
  } else if (src === "favorites") {
    list = shuffle(S.favorites.map(word).filter(Boolean));
    if (list.length < 10) list = list.concat(shuffle(pool()).slice(0, 250));
  } else list = shuffle(WORDS.filter(w => (w.c || []).some(c => TAILORED_IDS.has(c)))).slice(0, 400);
  const seen = new Set(); return list.filter(w => !seen.has(w.id) && seen.add(w.id));
}
function dailyPlan() {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const first = day % 2 === 0 ? "clarity" : "structure", second = ["usage", "roots", "rewrite"][day % 3];
  return [["gap", 4], ["field", 3], ["recall", 4], ["use", 2]].concat(first === second ? [[first, 2]] : [[first, 1], [second, 1]]);
}
function build(plan, src) {
  const cands = candidates(src);
  const lv = new Set(S.levels), distract = WORDS.filter(w => !lv.size || lv.has(w.l));
  const used = new Set(), steps = [];
  for (const [kind, n] of plan) {
    if (GAMES[kind].craft) { steps.push(...craftQs(kind, n)); continue; }
    let srcs = cands;
    if (kind === "field") srcs = cands.filter(w => (w.z || []).length >= 2 && !recentlyDone(String(w.id), 20))
      .concat(shuffle(WORDS.filter(w => (w.z || []).length >= 2)).sort((a, b) => (S.mastery[a.id]?.s || 0) - (S.mastery[b.id]?.s || 0)));
    let made = 0;
    for (const w of srcs) {
      if (made >= n) break; if (used.has(w.id)) continue;
      const q = kind === "gap" ? gapQ(w, distract) : kind === "field" ? fieldQ(w) : kind === "recall" ? recallQ(w) : useQ(w);
      if (q) { steps.push(q); used.add(w.id); made++; }
    }
  }
  return steps;
}
function norm(s) { return s.toLowerCase().replace(/[^a-z0-9]/g, ""); }
function lev(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[b.length];
}
function recallCheck(ans, target) {
  const a = norm(ans), w = norm(target);
  if (!a) return "wrong"; if (a === w) return "exact";
  if (w.length >= 6 && Math.abs(a.length - w.length) <= 3 && a.startsWith(w.slice(0, w.length - 2))) return "exact";
  return lev(a, w) <= (w.length >= 8 ? 2 : 1) ? "close" : "wrong";
}

// ---------- Session ----------
let W = null; // { steps, i, results, points, answered }
function startSession(steps, title) {
  if (!steps.length) { toast("Not enough words for that yet."); return; }
  W = { steps, i: 0, results: [], points: 0, answered: false, title };
  view = "session"; render();
}
function recordStep(q, correct, detail) {
  const g = GAMES[q.kind];
  if (q.word) record(String(q.word.id), correct, !!g.prod && correct); else record(q.key, correct, false, false);
  const earned = correct ? g.pts : 0;
  W.points += earned; W.answered = true;
  W.results.push({ title: q.word ? q.word.w : (q.kind === "roots" || q.kind === "usage" ? q.prompt : q.pr?.title || q.label), kind: q.kind, correct, detail, id: q.word?.id });
  touchStreak(); save();
}
function vSession() {
  if (W.i >= W.steps.length) return vResults();
  const q = W.steps[W.i], g = GAMES[q.kind];
  const head = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="small">${esc(W.title)} · ${W.i + 1} of ${W.steps.length}</span><button class="btn ghost" data-act="quit" style="min-height:36px;padding:6px 12px">End</button></div>
    <div class="progress"><i style="width:${(W.i / W.steps.length) * 100}%"></i></div><div class="qlabel">${esc(g.title.toUpperCase())}</div>`;
  if (q.opts) return head + `<p class="prompt ${q.big ? "big" : ""}">${esc(q.prompt)}</p>${q.context ? `<p class="context">${esc(q.context)}</p>` : ""}
    <p class="small">${esc(q.label)}</p>
    <div class="opts">${q.opts.map((o, i) => `<button class="opt" data-act="choose" data-i="${i}"><span class="n">${i + 1}</span><span>${esc(o)}</span></button>`).join("")}</div><div id="fb"></div>`;
  if (q.kind === "recall") return head + `<p class="prompt">${esc(q.clue)}</p>${q.sentence ? `<p class="ex">${esc(q.sentence)}</p>` : ""}
    <p class="small">Type the word. Starts with “${esc(q.word.w[0])}”, ${q.word.w.length} letters.</p>
    <form id="recallf"><input class="answer" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your answer"><div class="next"><button class="btn">Check</button><button type="button" class="btn ghost" data-act="giveup">Show me</button></div></form><div id="fb"></div>`;
  if (q.kind === "use") return head + `<p class="prompt big">${esc(q.word.w)}</p><p class="def" style="font-size:18px">${esc(q.sense ? q.sense.m : q.word.d)}</p>
    <p class="small">${esc(q.scenario)}</p>
    <form id="usef"><textarea class="answer" id="ans" placeholder="Write a sentence that uses “${esc(q.word.w)}”"></textarea><div class="next"><button class="btn">Compare</button></div></form><div id="fb"></div>`;
  if (q.kind === "rewrite") return head + `<p class="small">${esc(q.pr?.title || "")}${q.item.context ? " · " + esc(q.item.context) : ""}</p><p class="prompt">${esc(q.item.murky)}</p>
    <form id="usef"><textarea class="answer" id="ans" placeholder="Rewrite it so it's clearer, keeping the meaning"></textarea><div class="next"><button class="btn">Compare</button></div></form><div id="fb"></div>`;
  return head;
}
function feedback(q, correct, extra = "") {
  const pr = q.pr;
  $("#fb").innerHTML = `<div class="verdict ${correct ? "good" : "bad"}"><h4>${correct ? "Right." : "Not quite."}</h4>
    ${q.why ? `<p>${esc(q.why)}</p>` : ""}${q.reveal ? `<p><b>${esc(q.reveal)}</b></p>` : ""}${extra}
    ${pr ? `<p class="src">${esc(pr.title)} · ${esc(pr.source)}</p>` : ""}
    ${q.word ? `<p>${esc(q.word.w)}: ${esc(q.word.d)}</p>` : ""}</div>
    <div class="next"><button class="btn" data-act="advance" id="adv">Continue</button></div>`;
  $("#adv").focus();
}
function aiPrompt(q, text) {
  if (q.kind === "rewrite") return `Grade my sentence revision strictly.

Original: "${q.item.murky}"
Writing principle: ${q.pr ? q.pr.title + ". " + q.pr.summary : ""}
My rewrite: "${text}"
A strong reference revision: "${q.item.options[0]}"

Answer in four short lines: 1) Meaning kept? (yes/no and what changed) 2) Clearer than the original? Why or why not, against the principle 3) Score out of 5 compared with the reference 4) One concrete improvement.`;
  return `Grade my vocabulary practice strictly.

Word: ${q.word.w} (${q.word.p})
Meaning to use: ${q.sense ? q.sense.f + ": " + q.sense.m : q.word.d}
Task: ${q.scenario}
My sentence: "${text}"

Answer in three short lines: 1) Verdict: correct, partly correct, or incorrect use of the word 2) Why, judging precision of meaning, grammar and register 3) A stronger version of my sentence.`;
}
function selfGrade(q, text) {
  const model = q.kind === "rewrite" ? q.item.options[0] : (q.word.e || "");
  const tip = q.kind === "rewrite" ? (q.item.why || "") : "Check: does the sentence only make sense with this word's meaning, and is the grammar right for its part of speech?";
  $("#fb").innerHTML = `<div class="verdict"><h4>Compare</h4>
    <p><span class="small">Yours</span><br>${esc(text)}</p>
    ${model ? `<p><span class="small">${q.kind === "rewrite" ? "Strongest revision" : "Model sentence"}</span><br><i>${esc(model)}</i></p>` : ""}
    <p class="small">${esc(tip)}</p>${q.pr ? `<p class="src">${esc(q.pr.title)} · ${esc(q.pr.source)}</p>` : ""}</div>
    <div class="row" style="margin-top:12px"><span class="small">Get a real grade (opens with the prompt filled in, tap send):</span>
      <a class="btn ghost" href="https://chatgpt.com/?q=${encodeURIComponent(aiPrompt(q, text))}" target="_blank" rel="noopener">Check with ChatGPT</a>
      <a class="btn ghost" href="https://claude.ai/new?q=${encodeURIComponent(aiPrompt(q, text))}" target="_blank" rel="noopener">Check with Claude</a></div>
    <div class="next"><button class="btn" data-act="grade" data-ok="1">I nailed it</button><button class="btn ghost" data-act="grade" data-ok="0">Not quite</button></div>
    <p class="small">On your iPhone, Apple's on-device model grades these for you. Here, be honest with yourself.</p>`;
}
function vResults() {
  const right = W.results.filter(r => r.correct).length;
  if (!W.saved) { W.saved = true; if (W.title === "Daily workout") { S.stats.workoutsDone++; S.stats.bestWorkout = Math.max(S.stats.bestWorkout, W.points); } else { S.stats.quizzesTaken++; S.stats.bestQuiz = Math.max(S.stats.bestQuiz, Math.round(right / Math.max(1, W.results.length) * 100)); } save(); }
  return `<h1>${W.points} points</h1><p class="lede">${right} of ${W.results.length} right.</p>
    <div class="list results">${W.results.map(r => `<${r.id != null ? `button data-act="open" data-id="${r.id}"` : "div"} class="item"><span class="${r.correct ? "tick" : "cross"}">${r.correct ? "✓" : "✕"}</span><span class="w" style="font-size:16px">${esc(r.title)}</span><span class="d">${esc(GAMES[r.kind].title)}</span></${r.id != null ? "button" : "div"}>`).join("")}</div>
    <div class="next"><button class="btn" data-act="nav" data-view="practice">Done</button></div>`;
}

// ---------- Render & events ----------
function render() {
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.view === (view === "session" ? "practice" : view)));
  const html = { today: vToday, practice: vPractice, browse: vBrowse, saved: vSaved, settings: vSettings, session: vSession }[view]();
  $("#main").innerHTML = html;
  const q = $("#q"); if (q && document.activeElement?.id !== "q" && browse.focus) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  const a = $("#ans"); if (a) a.focus();
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act],[data-view]"); if (!b) { if (e.target.id === "sheet") $("#sheet").hidden = true; return; }
  const act = b.dataset.act, id = +b.dataset.id;
  if (!act && b.dataset.view) { view = b.dataset.view; W = null; render(); window.scrollTo(0, 0); return; }
  switch (act) {
    case "nav": view = b.dataset.view; W = null; render(); break;
    case "next": feed.i++; render(); break;
    case "prev": feed.i = Math.max(0, feed.i - 1); render(); break;
    case "fav": toggleFav(id); refreshSheet(id); break;
    case "learned": toggleLearned(id); refreshSheet(id); break;
    case "open": openWord(id); break;
    case "deck": browse.deck = browse.deck === b.dataset.deck ? null : b.dataset.deck; browse.q = ""; render(); break;
    case "cat": { const v = b.dataset.v; S.settingsSet = true; S.categories = S.categories.includes(v) ? S.categories.filter(x => x !== v) : [...S.categories, v]; feed.list = feed.list.slice(0, feed.i + 1); save(); render(); break; }
    case "level": { const v = b.dataset.v; S.settingsSet = true; let l = S.levels.includes(v) ? S.levels.filter(x => x !== v) : [...S.levels, v]; S.levels = l.length ? l : [v]; feed.list = feed.list.slice(0, feed.i + 1); save(); render(); break; }
    case "theme": S.settingsSet = true; S.theme = b.dataset.v; applyTheme(); save(); render(); break;
    case "savekey": Sync.setKey($("#pass").value); toast("Passphrase saved. Syncing…"); break;
    case "syncnow": Sync.run().then(() => view === "settings" && render()); break;
    case "workout": startSession(build(dailyPlan(), b.dataset.src), "Daily workout"); break;
    case "game": { const k = b.dataset.kind; startSession(GAMES[k].craft ? craftQs(k, 8) : build([[k, 10]], "smart"), GAMES[k].title); break; }
    case "quit": W.i = W.steps.length; render(); break;
    case "choose": choose(+b.dataset.i); break;
    case "advance": W.i++; W.answered = false; render(); window.scrollTo(0, 0); break;
    case "giveup": { const q = W.steps[W.i]; if (W.answered) break; recordStep(q, false, "revealed"); feedback(q, false, `<p>The word was <b>${esc(q.word.w)}</b>.</p>`); break; }
    case "grade": { const q = W.steps[W.i]; if (W.answered) break; recordStep(q, b.dataset.ok === "1", ""); W.i++; W.answered = false; render(); break; }
  }
});
function refreshSheet(id) { if (!$("#sheet").hidden) $("#sheetBody").innerHTML = cardHTML(word(id), true); if (view !== "session") render(); }
function choose(i) {
  const q = W.steps[W.i]; if (W.answered || !q.opts) return;
  const ok = i === q.ans;
  document.querySelectorAll(".opt").forEach((el, j) => { el.disabled = true; if (j === q.ans) el.classList.add("right"); else if (j === i) el.classList.add("wrong"); });
  recordStep(q, ok, q.opts[q.ans]); feedback(q, ok);
}
document.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.id === "addw") {
    const f = new FormData(e.target), w = String(f.get("w") || "").trim();
    if (!w) return;
    S.custom.unshift({ id: 5_000_000 + Math.floor(Math.random() * 4e9), w, p: String(f.get("p") || "").trim(), d: String(f.get("d") || "").trim(), e: String(f.get("e") || "").trim(), l: "advanced", c: ["My Words"], h: w, u: true });
    save(); render(); toast("Added."); return;
  }
  if (!W || W.answered) return;
  const q = W.steps[W.i], val = ($("#ans")?.value || "").trim();
  if (e.target.id === "recallf") {
    const r = recallCheck(val, q.word.w);
    recordStep(q, r !== "wrong", val);
    feedback(q, r !== "wrong", r === "close" ? `<p>Close enough. It's spelled <b>${esc(q.word.w)}</b>.</p>` : r === "wrong" ? `<p>The word was <b>${esc(q.word.w)}</b>.</p>` : "");
  } else if (e.target.id === "usef") {
    if (val.length < 6) { toast("Write a full sentence first."); return; }
    if (q.kind === "use" && !norm(val).includes(norm(q.word.w).slice(0, Math.max(4, norm(q.word.w).length - 2)))) { toast(`Use “${q.word.w}” in the sentence.`); return; }
    selfGrade(q, val);
  }
});
document.addEventListener("input", e => { if (e.target.id === "q") { browse.q = e.target.value; browse.focus = true; render(); } });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !$("#sheet").hidden) { $("#sheet").hidden = true; return; }
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || "");
  if (view === "session" && W && W.i < W.steps.length) {
    const q = W.steps[W.i];
    if (!typing && q.opts && !W.answered && /^[1-9]$/.test(e.key) && +e.key <= q.opts.length) { choose(+e.key - 1); return; }
    if (e.key === "Enter" && W.answered && !typing && $("#adv")) { e.preventDefault(); $("#adv").click(); }
    return;
  }
  if (typing || e.metaKey || e.ctrlKey) return;
  if (view === "today") {
    const w = feed.list[feed.i];
    if (e.key === "ArrowRight" || e.key === "j") { feed.i++; render(); }
    else if (e.key === "ArrowLeft" || e.key === "k") { feed.i = Math.max(0, feed.i - 1); render(); }
    else if ((e.key === "f" || e.key === "s") && w) { toggleFav(w.id); render(); }
  }
});
// Swipe on phones
let tx = null;
document.addEventListener("touchstart", e => { if (view === "today") tx = e.touches[0].clientX; }, { passive: true });
document.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 70 && !e.target.closest("button")) { feed.i = dx < 0 ? feed.i + 1 : Math.max(0, feed.i - 1); render(); } });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") Sync.run(); else Sync.soon(); });

// ---------- Boot ----------
(async () => {
  // One-time setup link: …/#k=PASSPHRASE stores the passphrase and clears it from the address bar.
  const m = location.hash.match(/k=([^&]+)/);
  if (m) { Sync.setKey(decodeURIComponent(m[1]), false); history.replaceState(null, "", location.pathname); }
  applyTheme();
  $("#main").innerHTML = `<p class="lede">Loading words…</p>`;
  const [w, c] = await Promise.all([fetch("words.json").then(r => r.json()), fetch("craft.json").then(r => r.json())]);
  WORDS = w; CRAFT = c; for (const x of WORDS) BYID.set(x.id, x);
  touchStreak(); render(); Sync.init();
  setInterval(() => document.visibilityState === "visible" && Sync.run(), 60000);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
}
