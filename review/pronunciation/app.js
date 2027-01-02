// The page: a list of everything, and one item at a time with what there is to say about it.
import { ITEMS, SECTIONS } from "./items.js"; import { UI, SAY } from "./text.js"; import { WORDS } from "./kit/words.js"; import { SOUNDS as ROWS } from "./kit/sounds.js";
import * as Mine from "./save.js"; import { Stage, hear, ahead, momentOf, slowOf, realOf, lengthOf } from "./stage.js";
const $ = (id) => document.getElementById(id), LANGS = ["en", "he"], kept = (() => { try { return localStorage.getItem("byebored-lang"); } catch { return null; } })();
let lang = LANGS.includes(kept) ? kept : /^(he|iw)/i.test(navigator.language) ? "he" : "en", only = false, stage = null, live = null, off = [];
const L = () => LANGS.indexOf(lang), t = (k) => UI[k][L()], of = (pair) => pair[L()];
/** el("button.go", { onclick }, child, ...) */
function el(tag, props = {}, ...kids) { const [n, ...c] = tag.split("."), e = document.createElement(n); if (c.length) e.className = c.join(" "); for (const [k, v] of Object.entries(props)) if (v === undefined || v === null || v === false) continue; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== "string") e[k] = v; else e.setAttribute(k, v); e.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e; }
const svg = (d, c = "") => { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.setAttribute("viewBox", "0 0 24 24"); e.setAttribute("aria-hidden", "true"); if (c) e.setAttribute("class", c); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); e.append(p); return e; };
const I = { play: "M8 5.500l11 6.500-11 6.500z", next: "M9.500 5l7 7-7 7", prev: "M14.500 5l-7 7 7 7", list: "M5 6.500h14M5 12h14M5 17.500h14", flag: "M6 21V4M6 5c5-3 7 2 12 0v8c-5 2-7-3-12 0", pin: "M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", x: "M6.500 6.500l11 11M17.500 6.500l-11 11" };
const press = (b, on) => b.setAttribute("aria-pressed", String(!!on));
const title = (i) => ({ sound: () => i.sign || (L() ? "מנוחה" : "rest"), word: () => i.word, group: () => i.words.join(", "), mistake: () => i.words.join(" → "), race: () => i.words.join(", "), film: () => t("s_film"), overall: () => t("s_overall") })[i.type]();
const pic = (w) => el("img", { src: `./thumbs/word-${w}.webp`, alt: "", loading: "lazy", width: 96, height: 96 });
const count = (list = ITEMS) => list.filter((i) => Mine.said(i.id)).length;

function top() {
  const state = el("span.state", { role: "status" }); $("top").replaceChildren(el("button.brand.bare", { onclick: () => go(""), "aria-label": `Byebored. ${t("list")}` }, "Byebored"), state,
    el("button.tongue", { lang: L() ? "en" : "he", onclick: () => { lang = LANGS[1 - L()]; try { localStorage.setItem("byebored-lang", lang); } catch { /* not kept */ } draw(); } }, L() ? "English" : "עברית"));
  const say = () => { state.textContent = `${count()} ${t("of")} ${ITEMS.length} ${t("done_of")}`; }; say(); return say;
}
let tally = () => {};
Mine.onState(() => tally());

function home() {
  const begun = count(), first = ITEMS.find((i) => !Mine.said(i.id)) ?? ITEMS[0]; $("bar").hidden = true;
  const name = el("input", { id: "name", maxlength: 60, autocomplete: "off", value: Mine.name(), onchange: (e) => Mine.name(e.target.value.trim()) });
  $("main").replaceChildren(el("section.intro", {}, el("h1", {}, t("title")), el("p.lead", {}, t("lead")), el("p", {}, t("about")), el("ol", {}, ["how1", "how2", "how3"].map((k) => el("li", {}, t(k)))),
    el("h2", {}, t("know")), el("ul", {}, ["know3", "know1", "know2"].map((k) => el("li", {}, t(k)))),
    el("div.ask-name", {}, el("label", { for: "name" }, t("name")), name), el("p.small.soft", {}, t("privacy")),
    el("div.meter", { role: "img", "aria-label": `${begun} ${t("of")} ${ITEMS.length}` }, (() => { const i = el("i"); i.style.width = `${(100 * begun) / ITEMS.length}%`; return i; })()),
    el("div.row.start", {}, el("button.go", { onclick: () => go(first.id) }, begun ? t("go_on") : t("start")), filter("all", !only), filter("left", only))),
  ...SECTIONS.map(([key, list]) => { const shown = list.filter((i) => !only || !Mine.said(i.id)); return el(`section.part${["groups", "mistakes", "race"].includes(key) ? ".wide" : ""}`, {}, el("h2", {}, t(`s_${key}`), " ", el("span.count", {}, `${count(list)}/${list.length}`)), el("p.soft", {}, t(`t_${key}`)), shown.length ? el("div.grid", {}, shown.map(card)) : el("p.soft.small", {}, t("none_left"))); }),
  el("footer.small.soft", {}, el("h3", {}, t("credits")), el("p", {}, "Voices: Kokoro-82M, hexgrad, Apache 2.0. 3D: three.js, MIT. Font: Rubik, SIL OFL 1.1."), el("p", {}, ...[["Kim 2011", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3310329/"], ["Boyce 2015", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4915106/"], ["Stone 2019", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6808342/"], ["Story 2008", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC2377017/"]].flatMap(([n, h], i) => [i ? ", " : "", el("a", { href: h, target: "_blank", rel: "noopener noreferrer" }, n)]), ".")));
}
const filter = (k, on) => { const b = el("button", { onclick: () => { only = k === "left"; home(); } }, t(k)); press(b, on); return b; };
function card(i) {
  const done = Mine.said(i.id), look = i.type === "sound" ? el("img", { src: `./thumbs/${i.id}.webp`, alt: "", loading: "lazy", width: 96, height: 96 }) : i.type === "word" ? pic(i.word) : ["group", "mistake"].includes(i.type) ? el("span.pair", {}, i.words.map(pic)) : el("span.round", {}, svg(i.type === "overall" ? I.list : I.play));
  return el(`button.card.bare${done ? ".done" : ""}`, { onclick: () => go(i.id) }, look, el("b", {}, title(i)), i.ipa ? el("span.small.soft.word", {}, `/${i.ipa}/`) : null, i.fixed?.length && !i.pair ? el("span.new.small", {}, t("new_")) : null, done ? el("span.tick", { "aria-label": t("saved") }, "✓") : null);
}

// one item
const VIEWS = ["throat", "turn", "side", "front", "out"];
function item(i) {
  const n = ITEMS.indexOf(i), moving = ["sound", "word", "group", "mistake"].includes(i.type), see = el("div.see"), say = el("section.say"); off = [];
  $("main").replaceChildren(el(`article.item${i.type === "overall" ? "" : ".two"}`, {}, see, i.type === "overall" ? el("div", {}, see, say) : say)); if (i.type === "overall") see.parentNode.style.cssText = "display:grid;gap:20px;max-width:740px";
  see.append(el("div", {}, el("p.small.soft", {}, `${t(`s_${i.section}`)} · ${n + 1} ${t("of")} ${ITEMS.length}`), el("div.head", {}, el("h1", {}, title(i)), i.ipa ? el("span.ipa", {}, `/${i.ipa}/`) : null)));
  live = null; if (moving) living(i, see); else if (i.type === "race") race(i, see); else if (i.type === "film") see.append(el("p", {}, t("t_film")), el("video", { src: i.src, controls: true, playsInline: true, preload: "metadata", loop: false })); else see.append(el("p", {}, t("t_overall")));
  form(i, say, moving);
  const nav = (k, to, c) => el(`button${c}`, { disabled: !to, onclick: () => go(to.id), "aria-label": t(k) }, k === "prev" ? svg(I.prev, "flip") : null, t(k), k === "next" ? svg(I.next, "flip") : null);
  $("bar").hidden = false; $("bar").replaceChildren(n ? nav("prev", ITEMS[n - 1], "") : "", el("button.mid", { onclick: () => go("") }, svg(I.list), t("list")), ITEMS[n + 1] ? nav("next", ITEMS[n + 1], ".go") : "");
}
function living(i, see) {
  const words = i.words ?? (i.word ? [i.word] : null), me = (live = { i, word: words?.[0], view: i.view, mark: null, over: null, marks: () => {} }), part = (w) => (i.at === undefined ? undefined : Array.isArray(i.at) ? i.at[0] : i.at);
  const tone = (w) => i.tones?.[words.indexOf(w)] ?? "#ffe08a", box = el("div.stage"), still = el("img.still", { alt: "", src: words ? `./thumbs/word-${words[0]}.webp` : `./thumbs/${i.id}.webp` }), wait = el("p.wait.small", {}, t("wait")); box.append(still, wait);
  const big = el("p.big"), what = el("p", { lang }), he = el("p.small.soft", { lang: "he" }), telling = el("div.telling", {}, words ? big : null, what, he), range = el("input", { type: "range", min: -0.2, step: 0.01, "aria-label": t("scrub") });
  const dots = el("div"); box.append(dots); me.box = box;
  const views = el("div.row.views", { role: "group" }, VIEWS.map((v) => { const b = el("button.bare", { onclick: () => { me.view = v; stage?.look(v); mark(); } }, t(`v_${v}`)); b.dataset.v = v; return b; })), line = el("button", { onclick: () => { stage.line = !stage.line; mark(); } }, t("line"));
  const mark = () => { for (const b of views.children) press(b, b.dataset.v === me.view); press(line, stage?.line); for (const b of tabs?.children ?? []) press(b, b.dataset.w === me.word); for (const b of lays?.querySelectorAll("button") ?? []) { b.hidden = b.dataset.w === me.word; press(b, b.dataset.w === me.over); } place(); };
  const choose = (w) => { me.word = w; if (me.over === w) me.over = null; lay(); range.max = lengthOf(w); ahead(w); mark(); };
  const lay = () => { if (stage) stage.lay = me.over ? { word: me.over, part: part(me.over), tone: tone(me.over), own: tone(me.word) } : null; };
  const rest = () => { if (!stage) return; stage.part = words ? part(me.word) : undefined; stage.hold(words ? { word: me.word, t: momentOf(me.word, part(me.word)) } : { pose: i.pose }); };
  const speak = async (slow) => { if (!stage) return; stage.part = part(me.word); return stage.say(me.word, slow); };
  const tabs = words?.length > 1 ? el("div.row", { role: "group" }, words.map((w) => { const b = el("button.bare.word", { onclick: () => { choose(w); speak(false); } }, w); b.style.color = tone(w); b.dataset.w = w; return b; })) : null;
  const lays = words?.length > 1 && i.lay ? el("div.row.views", {}, el("span.small.soft", {}, t("over")), words.map((w) => { const b = el("button.bare.word", { onclick: () => { me.over = me.over === w ? null : w; lay(); if (me.over) { rest(); if (!["side", "turn", "throat"].includes(me.view)) { me.view = "side"; stage.look("side"); } } mark(); } }, w); b.style.color = tone(w); b.dataset.w = w; return b; })) : null;
  const pause = el("button", { hidden: true, onclick: () => { const at = { ...stage.now }; stage.hold(at); } }, t("stop"));
  const keys = words ? el("div.row", {}, el("button.go", { onclick: () => speak(false) }, svg(I.play), t("play")), el("button", { onclick: () => speak(true) }, svg(I.play), t("slow")), tabs ? el("button", { onclick: async () => { for (const w of words) { choose(w); if (!(await speak(false))) break; } } }, t("each")) : null, pause) : el("div.row", {}, i.pose === "easy" ? null : el("button.go", { onclick: () => stage?.move() }, svg(I.play), t("move")), i.hear ? el("button", { onclick: () => hear(i.hear).catch(() => {}) }, svg(I.play), `${t("hear")} `, el("span.word", {}, i.hear)) : null);
  range.oninput = () => { if (!stage) return; stage.quiet(); stage.now = { word: me.word, t: realOf(me.word, +range.value) }; stage.blend = 1; };
  // the numbers that were put on the picture, where they belong
  const place = () => { const M = Mine.get(i.id).marks ?? []; dots.replaceChildren(...M.map((m, k) => [m, k]).filter(([m]) => m.view === me.view && (!m.word || m.word === me.word)).map(([m, k]) => { const d = el("button.dot", { onclick: (e) => { e.stopPropagation(); me.show(m); } }, String(k + 1)); d.style.left = `${m.x * 100}%`; d.style.top = `${m.y * 100}%`; return d; })); }; me.marks = place;
  me.show = (m) => { if (!stage) return; if (m.word && m.word !== me.word) choose(m.word); me.view = m.view; stage.look(m.view); stage.hold(m.word ? { word: m.word, t: m.t } : { pose: i.pose }); stage.angle = m.angle ?? [0, 0]; mark(); box.scrollIntoView({ block: "center", behavior: "smooth" }); };
  me.halt = () => { if (stage) stage.hold({ ...stage.now }); };
  // a touch plays, a drag turns, and while marking a touch marks
  let down = null; const at = (e) => { const r = box.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  box.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, far: 0 }; }); box.addEventListener("pointermove", (e) => { if (!down || !e.buttons) return; const dx = e.clientX - down.x; down.far += Math.abs(dx) + Math.abs(e.clientY - down.y); if (!me.mark && down.far > 8 && stage) { stage.v.drag(dx, e.pointerType === "mouse" ? e.clientY - down.y : 0); } down.x = e.clientX; down.y = e.clientY; });
  box.addEventListener("pointerup", (e) => { if (!down) return; const tap = down.far < 9; down = null; if (!tap || e.target.closest(".dot")) return; if (me.mark) { const [x, y] = at(e); if (Math.hypot(x - 0.5, y - 0.5) < 0.5) me.mark(x, y); } else if (words) speak(false); else if (i.pose !== "easy") stage?.move(); }); box.addEventListener("pointercancel", () => { down = null; });
  let was = ""; me.tell = (now, on, o) => {
    if (now.word && now.word !== me.word) return; pause.hidden = !on; if (!now.word) return; const w = now.word, s = slowOf(w, now.t); if (document.activeElement !== range || on) range.value = s; const in_ = now.t > WORDS[w].stages[0].from - 0.02 && now.t < WORDS[w].end + 0.05, g = in_ ? o.g : null, key = `${w}|${g?.on}|${g?.say}`; if (key === was) return; was = key;
    big.style.setProperty("--c", tone(w)); big.replaceChildren(...WORDS[w].parts.map((p, k) => el(k === g?.on ? "b" : "span", {}, p))); what.textContent = g ? (L() ? g.say : SAY[g.say] ?? "") : " "; he.textContent = L() || !g ? "" : g.say; };
  see.append(...[i.pic ? el("div", {}, el("img.awake", { src: `./pics/${i.pic}.webp`, alt: "" }), el("p.small.soft", { style: "" }, `${t("wanted")}: `, el("b.word", {}, i.words[0]), ` · ${t("got")}: `, el("b.word", {}, i.words[1]))) : null, tabs, box, telling, words ? range : null, keys, views, el("div.row", {}, line), lays].filter(Boolean));
  if (i.pic) see.querySelector(".awake + p").style.textAlign = "center";
  if (!words) { what.textContent = L() ? (ROWS[i.pose].how || "הפה במנוחה, לפני מילה ואחריה.") : i.en; he.textContent = L() ? "" : ROWS[i.pose].how; }
  if (i.fixed?.length) { const box_ = el("section.changed", {}, el("h3", {}, t("changed")), ...i.fixed.map((k) => el("p", {}, t(`f_${k}`)))); if (i.pair) box_.append(el("div.two-pics", {}, ["before", "now"].map((k) => el("figure", {}, el("img", { src: `./pics/${k}-${i.id}.webp`, alt: "", loading: "lazy", width: 200, height: 200 }), el("figcaption.small", {}, t(k)))))); see.append(box_); }
  see.append(el("div.facts", {}, i.teach ? el("p", {}, el("span", {}, `${t("teach")}: `), of(i.teach)) : null, i.say ? el("p", {}, el("span", {}, `${t("teach")}: `), of(i.say)) : null, i.basis ? el("p", {}, el("span", {}, `${t("basis")}: `), `${t(`b_${i.basis}`)}.`) : null, i.ask ? el("p.ask", {}, el("span", {}, `${t("ask")}: `), of(i.ask)) : null, el("p.small.soft", {}, t("turn"))));
  if (words) { choose(words[0]); for (const w of words) ahead(w); } mark();
  // the mouth itself: made once, and moved from item to item
  const join = () => { if (live !== me) return; box.prepend(stage.world, stage.over); stage.box = box; still.remove(); wait.remove(); stage.fit(); stage.line = false; stage.lay = null; stage.look(me.view); stage.v.turn = stage.v.tilt = 0; rest(); mark(); };
  if (stage) join(); else if (stage !== false) ready().then(join, (e) => { console.error(e); stage = false; if (live === me) { wait.textContent = t("flat"); } }); else wait.textContent = t("flat");
}
let making = null;
const ready = () => (making ??= (async () => { const box = el("div.stage", {}, el("canvas.world"), el("canvas.lines")); const s = new Stage(box, (...a) => live?.tell?.(...a)); await s.open(); stage = s; return s; })());
function race(i, see) {
  const flags = () => Mine.get(i.id).flags ?? []; see.append(el("div.race", {}, i.words.map((w) => el("section", {}, el("h2.word", {}, `a ${w}`), el("div.calls", {}, i.clips.filter((c) => c.word === w).map((c) => { const f = el("button", { "aria-label": `${w}, ${t("voice")} ${c.n}: ${t("flag1")}`, onclick: () => { const a = flags(); Mine.put(i.id, { flags: a.includes(c.id) ? a.filter((x) => x !== c.id) : [...a, c.id] }); press(f, flags().includes(c.id)); } }, svg(I.flag)); press(f, flags().includes(c.id)); return el("div.call", {}, el("button", { onclick: () => hear("race", ...c.at).catch(() => {}) }, svg(I.play), `${t("voice")} ${c.n}`), f); }))))), el("p.small.soft", {}, t("flag")), el("div.facts", {}, el("p", {}, el("span", {}, `${t("shown")} `), of(i.say))));
}
function form(i, say, moving) {
  const ask = (key, q, c = "a") => { const set = el("div.chips", { role: "group", "aria-label": t(q) }); const draw_ = () => { const now = Mine.get(i.id).verdict?.[key]; for (const b of set.children) press(b, b.dataset.v === now); }; for (const v of c === "a" ? ["right", "near", "wrong", "unsure"] : ["right", "near", "wrong"]) { const b = el("button", { onclick: () => { const o = { ...(Mine.get(i.id).verdict ?? {}) }; if (o[key] === v) delete o[key]; else o[key] = v; Mine.put(i.id, { verdict: o }); draw_(); } }, t(`${c}_${v}`)); b.dataset.v = v; set.append(b); } draw_(); return el("div.q", {}, el("h3", {}, t(q)), set); };
  const Q = { sound: [["mouth", "q_mouth"]], word: [["mouth", "q_move"], ["voice", "q_voice"]], group: [["difference", "q_diff"]], mistake: [["difference", "q_diff"]], race: [["clear", "q_clear", "c"]], film: [["film", "q_film"]], overall: [] }[i.type]; say.append(...Q.map((q) => ask(...q)));
  if (moving) {
    const P = ["tongue", "lips", "teeth", "jaw", "throat", "air", "nose", ...(i.type === "sound" ? [] : ["timing", "sound"]), "text"], set = el("div.chips", { role: "group", "aria-label": t("parts") }, P.map((p) => { const b = el("button", { onclick: () => { const a = Mine.get(i.id).parts ?? []; Mine.put(i.id, { parts: a.includes(p) ? a.filter((x) => x !== p) : [...a, p] }); press(b, Mine.get(i.id).parts.includes(p)); } }, t(`p_${p}`)); press(b, Mine.get(i.id).parts?.includes(p)); return b; })); say.append(el("div.q", {}, el("h3", {}, t("parts")), set));
    const list = el("ol.marks"), b = el("button", {}, svg(I.pin), t("mark")), me = live, stop = () => { me.mark = null; press(b, false); b.lastChild.textContent = t("mark"); me.box.classList.remove("marking"); }, get = () => Mine.get(i.id).marks ?? [];
    const rows = (focus) => { list.replaceChildren(...get().map((m, k) => el("li", {}, el("button.dot", { "aria-label": `${t("show")} ${k + 1}`, onclick: () => me.show(m) }, String(k + 1)), el("input", { value: m.note ?? "", maxlength: 300, placeholder: t("mark_note"), "aria-label": `${k + 1}. ${t("mark_note")}`, dir: "auto", oninput: (e) => { const a = get().slice(); a[k] = { ...a[k], note: e.target.value }; Mine.put(i.id, { marks: a }); } }), el("button.x", { "aria-label": `${t("remove")} ${k + 1}`, onclick: () => { Mine.put(i.id, { marks: get().filter((_, j) => j !== k) }); rows(); } }, svg(I.x))))); list.hidden = !get().length; b.hidden = get().length >= 12; me.marks(); if (focus) list.lastChild?.querySelector("input").focus({ preventScroll: true }); };
    b.onclick = () => { if (me.mark) return stop(); if (!stage) return; me.halt(); press(b, true); b.lastChild.textContent = t("marking"); me.box.classList.add("marking"); me.box.scrollIntoView({ block: "center", behavior: "smooth" }); me.mark = (x, y) => { const now = stage.now; Mine.put(i.id, { marks: [...get(), { x: +x.toFixed(3), y: +y.toFixed(3), view: me.view, angle: stage.angle, ...(now.word ? { word: now.word, t: +now.t.toFixed(3) } : {}), note: "" }] }); stop(); rows(true); list.lastChild?.scrollIntoView({ block: "center", behavior: "smooth" }); }; };
    press(b, false); rows(); say.append(el("div.q", {}, el("div", {}, b), list));
  }
  const id = "note", area = el("textarea", { id, maxlength: 2000, dir: "auto", placeholder: t("note_hint"), oninput: (e) => Mine.put(i.id, { note: e.target.value }) }); area.value = Mine.get(i.id).note ?? ""; say.append(el("div.q", {}, el("label", { for: id }, el("h3", {}, t("note"))), i.type === "overall" ? el("p.soft", {}, t("g_note")) : null, area));
  const line = el("p.saved", { role: "status" }), copy = el("button", { hidden: true, onclick: async () => { try { await navigator.clipboard.writeText(Mine.all()); copy.textContent = t("copied"); } catch { /* not allowed here */ } } }, t("copy")); say.append(line, copy);
  Mine.onState((s) => { if (!line.isConnected) return; line.textContent = s === "saved" && Mine.said(i.id) ? (i.type === "overall" ? t("thanks") : `✓ ${t("saved")}`) : s === "saving" ? t("saving") : s === "kept" ? t("kept") : ""; copy.hidden = s !== "kept"; });
}
const go = (id) => { location.hash = id; };
function draw() {
  stage && stage.quiet?.(); live = null; document.documentElement.lang = lang; document.documentElement.dir = L() ? "rtl" : "ltr"; tally = top(); const id = decodeURIComponent(location.hash.slice(1)), i = ITEMS.find((x) => x.id === id); document.title = i ? `${title(i)} · Byebored` : t("title"); if (i) item(i); else home();
}
addEventListener("hashchange", () => { draw(); scrollTo(0, 0); $("main").focus({ preventScroll: true }); }); draw();
