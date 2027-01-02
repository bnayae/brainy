import { Ear, judge } from "./engine.js";

const PAIRS = ["three-tree", "west-vest", "pig-big"], TIMES = 3, KEY = "hearing-test-1";
const ROUNDS = { quiet: "בשקט", noise: "עם רעש", child: "עם ילד" };
const MARK = { heard: "✓", unsure: "?", other: "⇄" };
const LINK = document.querySelector("[name=link]")?.content;
const $ = (id) => document.getElementById(id);
const show = (id) => { for (const s of ["home", "start", "say", "end"]) $(s).hidden = s !== id && !(id === "start" && s === "home"); document.body.classList.toggle("busy", id === "say"); };
const pairOf = (w) => PAIRS.find((p) => p.split("-").includes(w));
const twin = (w) => pairOf(w).split("-").find((v) => v !== w);

let ear, mic, round = null, all = [];
try { all = JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { all = []; }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* the numbers stay on the page */ } };

// ---- the house: a window for each time a word is said
function house() {
  $("house").replaceChildren(...PAIRS.map((p) => {
    const floor = document.createElement("div");
    floor.className = "floor";
    floor.append(...p.split("-").map((w) => {
      const flat = document.createElement("div"), name = document.createElement("b");
      flat.className = "flat";
      name.textContent = w;
      flat.append(name, ...Array.from({ length: TIMES }, (_, i) => {
        const d = document.createElement("div");
        d.className = "win";
        d.dataset.at = `${w}${i}`;
        return d;
      }));
      return flat;
    }));
    return floor;
  }));
}
function light() {
  for (const d of document.querySelectorAll(".win")) { d.className = "win"; d.textContent = ""; }
  if (!round) return;
  const n = {};
  for (const r of round.items) {
    const i = (n[r.word] = (n[r.word] ?? -1) + 1), d = document.querySelector(`[data-at="${r.word}${i}"]`);
    d.classList.add(r.said);
    d.textContent = MARK[r.said];
  }
  const w = round.list[round.items.length];
  if (w) document.querySelector(`[data-at="${w}${(n[w] ?? -1) + 1}"]`).classList.add("now");
}

// ---- the model, loaded as it is needed, with what came so far
async function bytes(url, tick) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  const reader = r.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); n += value.length; tick(value.length);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
async function load() {
  const t0 = performance.now();
  let got = 0;
  const tick = (n) => { got += n; $("load").textContent = `טוען את המודל, ${(got / 1e6).toFixed(0)} מתוך 19 מגה`; };
  try {
    const ort = await import("./ort.js");
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmBinary = (await bytes("ort.wasm", tick)).buffer;
    ear = await Ear.load(ort, (n) => bytes(n, tick));
    $("load").textContent = "בודק שהכול עובד";
    await ear.compare(new Float32Array(16000).map((_, i) => Math.sin(i / 9) * 0.1), PAIRS[0]);
    ear.ready = Math.round(performance.now() - t0);
    $("load").hidden = true;
    $("rounds").hidden = false;
    $("see").hidden = !all.length;
  } catch (e) {
    $("load").textContent = `המודל לא נטען. אפשר לרענן את הדף ולנסות שוב. (${e.message})`;
  }
}

// ---- the microphone: open only during a round
async function open() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const ctx = new AudioContext({ sampleRate: 16000 });
  await ctx.resume();
  const from = ctx.createMediaStreamSource(stream), m = { stream, ctx, take: null };
  try {
    await ctx.audioWorklet.addModule("rec.js");
    const node = new AudioWorkletNode(ctx, "rec");
    node.port.onmessage = (e) => m.take?.(e.data);
    from.connect(node);
  } catch {
    const node = ctx.createScriptProcessor(1024, 1, 1);
    node.onaudioprocess = (e) => m.take?.(e.inputBuffer.getChannelData(0).slice());
    from.connect(node);
    node.connect(ctx.destination);
  }
  return m;
}
function close() { mic?.stream.getTracks().forEach((t) => t.stop()); mic?.ctx.close(); mic = null; }

// One word: from the press until half a second of quiet after it, three seconds at most.
function listen() {
  return new Promise((done) => {
    const F = 160, loud = [], buf = new Float32Array(16000 * 3.2);
    let n = 0, seen = 0, quiet = 0;
    const limit = setTimeout(finish, 3600);
    function finish() {
      clearTimeout(limit);
      mic.take = null;
      const s = [...loud].sort((a, b) => a - b), floor = s[Math.floor(s.length * 0.15)] || 1e-5, top = s[Math.floor(s.length * 0.98)] || 1e-5;
      const gate = Math.max(floor * 2.5, top * 0.06), on = loud.findIndex((v, i) => v > gate && loud[i + 1] > gate && loud[i + 2] > gate);
      if (on < 0 || top < floor * 3 || top < 0.002) { buf.fill(0); return done(null); }
      let off = loud.length - 1;
      while (off > on && loud[off] < gate) off--;
      let a = Math.max(0, on * F - 4800), b = Math.min(n, off * F + 4000);
      while (b - a < 16000 && (a > 0 || b < n)) { a = Math.max(0, a - 800); b = Math.min(n, b + 800); }
      const x = new Float32Array(Math.max(16000, b - a));
      x.set(buf.subarray(a, b));
      buf.fill(0);
      done({ x, db: Math.round(20 * Math.log10(top / floor)) });
    }
    mic.take = (p) => {
      if (n + p.length > buf.length) return finish();
      buf.set(p, n);
      const from = Math.floor(n / F);
      n += p.length;
      for (let f = from; (f + 1) * F <= n; f++) {
        let e = 0;
        for (let i = f * F; i < (f + 1) * F; i++) e += buf[i] * buf[i];
        const v = Math.sqrt(e / F);
        loud[f] = v;
        const low = Math.min(...loud.slice(-120).filter((q) => q > 0), 1);
        $("talk").style.setProperty("--level", Math.min(1, v * 8).toFixed(2));
        if (v > Math.max(low * 4, 0.006)) { seen++; quiet = 0; } else if (seen > 8) quiet++;
      }
      if (quiet > 50 && n > 12000) finish();
    };
  });
}

// ---- a round
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function order() {
  for (;;) {
    const l = shuffle(PAIRS.flatMap((p) => p.split("-")).flatMap((w) => Array(TIMES).fill(w)));
    if (l.every((w, i) => w !== l[i - 1])) return l;
  }
}
function next() {
  const w = round.list[round.items.length];
  light();
  if (!w) return finish();
  $("word").textContent = w;
  $("ask").textContent = round.kind === "child" ? "הילד אומר את המילה" : "תגיד את המילה";
}
async function begin(kind) {
  for (const b of document.querySelectorAll("#rounds button")) b.disabled = true;
  try {
    mic ??= await open();
  } catch (e) {
    const why = e.name === "NotFoundError" ? "לא נמצא מיקרופון." : "אין גישה למיקרופון. הוא עובד רק כשהדף פתוח ב-Chrome, ולא בתוך האפליקציה. מעתיקים את הכתובת, מדביקים ב-Chrome ומאשרים את המיקרופון.";
    $("link").hidden = e.name === "NotFoundError" || !LINK;
    $("load").hidden = false;
    $("load").textContent = why;
    return;
  } finally {
    for (const b of document.querySelectorAll("#rounds button")) b.disabled = false;
  }
  $("load").hidden = true;
  round = { kind, at: new Date().toLocaleString("sv-SE").slice(0, 16), list: order(), items: [], load: ear.ready };
  $("told").textContent = "";
  $("again").hidden = true;
  show("say");
  next();
}
async function talk() {
  const w = round.list[round.items.length], b = $("talk"), mine = round;
  b.disabled = true;
  b.classList.add("live");
  $("again").hidden = true;
  $("told").textContent = "";
  $("hint").textContent = "עכשיו";
  const got = await listen();
  b.classList.remove("live");
  if (round !== mine) return;
  if (!got) { $("told").textContent = "לא נשמעה מילה. עוד פעם?"; $("hint").textContent = "לוחצים, ואז אומרים"; b.disabled = false; return; }
  $("hint").textContent = "בודק";
  const t0 = performance.now(), r = await ear.compare(got.x, pairOf(w)), ms = Math.round(performance.now() - t0);
  got.x.fill(0);
  const human = round.kind === "child" ? await heardBy(w) : w;
  if (round !== mine) return;
  const said = judge(r, pairOf(w), w);
  round.items.push({ word: w, human, said, x: +r.x.toFixed(2), fit: +r.fit.toFixed(2), ms, db: got.db });
  $("told").textContent = "הקודמת: " + (said === "heard" ? `✓ נשמעה ${w}` : said === "other" ? `⇄ נשמעה ${twin(w)}` : `? ${w}, לא בטוח`);
  $("hint").textContent = "לוחצים, ואז אומרים";
  $("again").hidden = false;
  b.disabled = false;
  if (round.items.length === round.list.length) { light(); $("word").textContent = ""; b.disabled = true; $("again").hidden = true; setTimeout(() => round === mine && next(), 1100); setTimeout(() => (b.disabled = false), 1200); }
  else next();
}
function heardBy(w) {
  return new Promise((done) => {
    const row = $("heard").querySelector(".row");
    const end = (v) => { $("heard").hidden = true; $("talk").hidden = $("hint").hidden = false; done(v); };
    row.replaceChildren(...[...pairOf(w).split("-"), null].map((v) => { const b = document.createElement("button"); b.textContent = v ?? "לא ברור"; b.onclick = () => end(v); return b; }));
    $("talk").hidden = $("hint").hidden = true;
    $("heard").hidden = false;
  });
}

// ---- what came out
function sums(r) {
  const known = r.items.filter((i) => i.human), n = { heard: 0, unsure: 0, other: 0, fooled: 0, caught: 0 };
  for (const i of known) {
    const p = pairOf(i.word);
    n[judge(i, p, i.human)]++;
    const asked = judge(i, p, twin(i.human));
    if (asked === "heard") n.fooled++;
    if (asked === "other") n.caught++;
  }
  const ms = r.items.map((i) => i.ms).sort((a, b) => a - b), db = r.items.map((i) => i.db).sort((a, b) => a - b), mid = (a) => a[Math.floor(a.length / 2)] ?? 0;
  return { ...n, of: known.length, ms: mid(ms), slow: ms.at(-1) ?? 0, db: mid(db), pass: n.other <= 1 && mid(ms) < 1000 };
}
function report() {
  const lines = [`hearing-test v1 | cores ${navigator.hardwareConcurrency ?? "?"} | screen ${screen.width}x${screen.height} | ${(navigator.userAgent.match(/Chrome\/\d+|Firefox\/\d+|Version\/\d+/) ?? ["?"])[0]}${/Android/.test(navigator.userAgent) ? " Android" : ""}`];
  for (const r of all) {
    const s = sums(r);
    lines.push(`${r.kind} ${r.at} | of ${s.of}: heard ${s.heard}, unsure ${s.unsure}, other ${s.other} | wrong word: accepted ${s.fooled}, caught ${s.caught} | ms ${s.ms} max ${s.slow} | dB ${s.db} | load ${r.load}`);
    lines.push("  " + r.items.map((i) => `${i.word}${i.human === i.word ? "" : `(${i.human ?? "-"})`}:${i.x}/${i.fit}`).join(" "));
  }
  return lines.join("\n");
}
function finish() {
  close();
  all.push({ kind: round.kind, at: round.at, load: round.load, items: round.items });
  keep();
  results(all.at(-1));
}
function results(r) {
  const s = sums(r);
  round = { ...r, list: [] };
  show("end");
  light();
  $("verdict").textContent = s.pass ? "עבר את הרף" : "לא עבר את הרף";
  $("sum").replaceChildren(...[
    ["הסבב", ROUNDS[r.kind]],
    ["נשמעו נכון", `${s.heard} מתוך ${s.of}`],
    ["לא בטוח", s.unsure],
    ["נפסלו בטעות, הרף הוא עד 1", s.other],
    ["מילה לא נכונה שהייתה מתקבלת", s.fooled],
    ["זמן תשובה, הרף הוא עד שנייה", `${(s.ms / 1000).toFixed(2)} שנ׳`],
  ].flatMap(([k, v]) => { const a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = k; b.textContent = v; return [a, b]; }));
  $("text").textContent = report();
  $("copied").textContent = "";
}

house();
show("start");
$("rounds").addEventListener("click", (e) => { const k = e.target.dataset.round; if (k) begin(k); });
$("see").onclick = () => results(all.at(-1));
$("talk").onclick = talk;
$("again").onclick = () => { round.items.pop(); $("told").textContent = ""; $("again").hidden = true; next(); };
const home = () => { close(); round = null; $("heard").hidden = true; $("talk").hidden = $("hint").hidden = $("talk").disabled = false; $("see").hidden = !all.length; show("start"); light(); };
$("link").onclick = async () => {
  try { await navigator.clipboard.writeText(LINK); $("link").textContent = "הכתובת הועתקה"; } catch { $("load").textContent = LINK; }
};
$("stop").onclick = home;
$("home2").onclick = home;
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("text").textContent); $("copied").textContent = "הועתק. אפשר להדביק לי בשיחה."; }
  catch { getSelection().selectAllChildren($("text")); $("copied").textContent = "סימנתי את המספרים למטה. אפשר להעתיק אותם משם."; }
};
addEventListener("pagehide", close);
load();
