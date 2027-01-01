// The one living mouth of the page: a still position, or a word that can be played, slowed and held at any moment.
import { openFace } from "./kit/face.js"; import { WORDS, AT, wordAt, clock, long } from "./kit/words.js";
const NOSE = ["n", "m", "ng"], STOPS = ["p", "t", "k", "ch", "j"], RELEASE = { p: AT.puff, t: AT.to, k: AT.go, ch: [["sh", 1]], j: [["zh", 1]] };
/** A sound that is held. A stop is held shut, and no air passes. */
export const holdOf = (k) => ({ W: [[k, 1]], air: STOPS.includes(k) || k === "easy" ? 0 : 0.8, nose: NOSE.includes(k), stop: STOPS.includes(k) });
const walk = (M, v, a, b) => { if (v <= M[0][a]) return M[0][b] + (v - M[0][a]); for (let i = 1; i < M.length; i++) if (v <= M[i][a]) return M[i - 1][b] + ((M[i][b] - M[i - 1][b]) * (v - M[i - 1][a])) / (M[i][a] - M[i - 1][a]); return M.at(-1)[b] + (v - M.at(-1)[a]); };
export const slowOf = (w, t) => walk(clock(w), t, 0, 1), realOf = (w, s) => walk(clock(w), s, 1, 0), lengthOf = long;
/** The moment of a word that shows one of its parts best. */
export function momentOf(w, part) { const g = WORDS[w].stages; let i = part === undefined ? g.findIndex((q) => q.key) : g.findIndex((q) => q.on === part && q.key); if (i < 0) i = Math.max(0, part === undefined ? 0 : g.findIndex((q) => q.on === part)); const to = g[i + 1]?.from ?? WORDS[w].end; return g[i].from + (to - g[i].from) * 0.5; }
// the voice
let ctx, out; const raw = {}, clips = {}; const bytes = (k) => (raw[k] ??= fetch(`./sound/${k}.mp3`).then((r) => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); }).catch((e) => { delete raw[k]; throw e; }));
export const ahead = (w) => { bytes(w).catch(() => {}); bytes(`slow-${w}`).catch(() => {}); };
const clip = (k) => (clips[k] ??= bytes(k).then((b) => ctx.decodeAudioData(b.slice(0))).catch((e) => { delete clips[k]; throw e; }));
function wake() { if (!ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; ctx = new A({ latencyHint: "interactive" }); out = ctx.createGain(); out.gain.value = 1.4; out.connect(ctx.destination); } if (ctx.state !== "running") return ctx.resume().catch(() => {}); }
let one = null; const hush = () => { try { one?.stop(); } catch { /* already over */ } one = null; };
/** A part of a recording, without a mouth. */
export async function hear(k, from = 0, to) { hush(); await wake(); if (!ctx) return; const b = await clip(k), s = ctx.createBufferSource(); s.buffer = b; s.connect(out); one = s; await new Promise((done) => { s.onended = done; s.start(0, Math.max(0, from - 0.03), to === undefined ? undefined : to - from + 0.08); }); }
export class Stage {
  /** box: where the canvases are. tell: called when the moment changes. */
  constructor(box, tell) { this.box = box; this.tell = tell; this.world = box.querySelector(".world"); this.over = box.querySelector(".lines"); this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches; this.now = { pose: "easy" }; this.stand = "throat"; this.line = false; this.lay = null; this.play = null; this.blend = 1; this.last = holdOf("easy"); this.from = this.last; this.lines = {}; }
  async open() {
    const ratio = () => Math.min(devicePixelRatio || 1, 2); this.k = ratio(); const v = (this.v = await openFace(this.world, { calm: this.calm, ratio: this.k })); v.iris = 1; this.fit(); v.mix([["easy", 1]], { stand: this.stand }); for (let i = 0; i < 12; i++) v.step(0.1);
    let was = performance.now(), slow = 0, seen = true; new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; }).observe(this.world); new ResizeObserver(() => this.fit()).observe(this.world);
    const tick = (t) => { const d = Math.max(0, (t - was) / 1000); was = t; if (!document.hidden && seen && this.box.isConnected) { slow = d > 0.034 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 40 && this.k > 1) { this.k = Math.max(1, this.k * 0.8); v.g.setPixelRatio(this.k); this.fit(); slow = 0; } this.#follow(Math.min(d, 0.1)); v.step(Math.min(d, 0.1)); this.#draw(); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return this;
  }
  fit() { const S = this.box.clientWidth; if (!this.v || !S) return; this.S = S; this.v.disc = { x: S / 2, y: S / 2, r: S / 2 }; this.v.size(S, S); const q = Math.min(devicePixelRatio || 1, 2); this.over.width = this.over.height = S * q; this.over.getContext("2d").setTransform(q, 0, 0, q, 0, 0); }
  #jump() { this.from = this.last; this.blend = 0; }
  /** { pose } or { word, t }: what is held still. */
  hold(now) { this.quiet(); this.now = now; this.#jump(); }
  look(stand) { if (stand !== this.stand) { this.stand = stand; if (this.v) this.v.turn = this.v.tilt = 0; } }
  get angle() { return this.v ? [this.v.turn, this.v.tilt].map((x) => +x.toFixed(3)) : [0, 0]; }
  set angle([a, b]) { this.goal = [a, b]; }
  quiet() { if (this.play) { this.play.end?.(false); this.play = null; } hush(); }
  /** A sound is made from rest, and let go. */
  move() { this.quiet(); this.#jump(); this.play = { pose: this.now.pose, t: -0.3 }; }
  /** Says a word. It resolves when the word is over, with false if something else came first. */
  async say(w, slow = false) {
    this.quiet(); this.#jump(); const me = (this.play = { w, slow, at: null }), over = new Promise((end) => { me.end = end; }); this.now = { word: w, t: -0.3 }; await wake(); let sound = null; if (ctx) { try { sound = await clip((slow ? "slow-" : "") + w); } catch { /* without its voice */ } } if (this.play !== me) return false;
    me.clock = ctx?.state === "running"; me.at = (me.clock ? ctx.currentTime : performance.now() / 1000) + 0.6; if (sound && me.clock) { one = ctx.createBufferSource(); one.buffer = sound; one.connect(out); one.start(me.at); } return over;
  }
  #now() { return this.play.clock ? ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) : performance.now() / 1000; }
  #follow(dt) {
    let o; const p = this.play;
    if (p?.pose) { p.t += dt; const k = p.pose, stop = STOPS.includes(k), t = p.t, [a, b, c, d] = [0, 0.55, 1.5, 2.1], e = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); }, free = RELEASE[k] ?? [["easy", 1]]; const W = {}; const add = (M, u) => { for (const [n, w] of M) W[n] = (W[n] ?? 0) + w * u; }; if (t < c) { const q = e((t - a) / b); add([["easy", 1]], 1 - q); add([[k, 1]], q); } else if (stop && t < d + 0.5) { const q = e((t - c) / 0.14); add([[k, 1]], 1 - q); add(free, q); } else { const t0 = stop ? d + 0.5 : c, q = e((t - t0) / 0.5); add(stop ? free : [[k, 1]], 1 - q); add([["easy", 1]], q); }
      const held = holdOf(k); o = { W: Object.entries(W).filter((x) => x[1] > 0.001), air: stop ? (t > c && t < d + 0.5 ? 0.9 : 0) : k !== "easy" && t > 0.35 && t < c + 0.15 ? 0.8 : 0, nose: held.nose, stop: stop && t > 0.4 && t < c }; if (t > (stop ? d + 1.2 : d + 0.1)) { this.play = null; this.#jump(); } }
    else if (p) { const s = p.at === null ? -0.6 : this.#now() - p.at, t = p.slow ? realOf(p.w, s) : s, end = p.slow ? long(p.w) + 0.2 : WORDS[p.w].end + 0.4; this.now = { word: p.w, t }; if (s > end) { this.play = null; this.now = { word: p.w, t: momentOf(p.w, this.part) }; this.#jump(); p.end?.(true); } o = wordAt(p.w, t); }
    if (!o) o = this.now.word ? wordAt(this.now.word, this.now.t) : holdOf(this.now.pose);
    this.blend = Math.min(1, this.blend + dt / (this.calm ? 0.01 : 0.45)); let W = o.W; if (this.blend < 1) { const q = this.blend * this.blend * (3 - 2 * this.blend), M = {}; for (const [k, u] of this.from.W) M[k] = (M[k] ?? 0) + u * (1 - q); for (const [k, u] of o.W) M[k] = (M[k] ?? 0) + u * q; W = Object.entries(M).filter((x) => x[1] > 0.001); } this.last = { W: W.map((x) => [...x]) };
    this.v.mix(W, { air: o.air, nose: !!o.nose, stop: !!o.stop, stand: this.stand }); if (this.goal) { [this.v.turn, this.v.tilt] = this.goal; this.goal = null; } this.tell(this.now, !!this.play, o);
  }
  lineOf(w, part) { const key = `${w}-${part}`; return (this.lines[key] ??= (() => { const o = wordAt(w, momentOf(w, part)), B = this.v.bank, all = o.W.reduce((a, x) => a + x[1], 0); return B[o.W[0][0]].line.map((_, i) => o.W.reduce((q, [k, u]) => [q[0] + (B[k].line[i][0] * u) / all, q[1] + (B[k].line[i][1] * u) / all], [0, 0])); })()); }
  #draw() {
    const c = this.over.getContext("2d"), S = this.S; c.clearRect(0, 0, S, S); if (!this.line && !this.lay) return; c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, 7); c.clip(); c.lineCap = c.lineJoin = "round";
    const go = (L, col, dots) => { c.beginPath(); L.forEach(([z, y], i) => { const q = this.v.on(0, y, z); i ? c.lineTo(...q) : c.moveTo(...q); }); c.setLineDash(dots ? [0.1, 8] : []); c.strokeStyle = "rgba(20,8,24,.75)"; c.lineWidth = dots ? 7 : 5; c.stroke(); c.strokeStyle = col; c.lineWidth = dots ? 4.5 : 2.5; c.stroke(); };
    go(this.v.mouth.line, this.lay?.own ?? "#ffffff", false); if (this.lay) go(this.lineOf(this.lay.word, this.lay.part), this.lay.tone, true); c.restore();
  }
}
