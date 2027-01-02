import {
  after,
  alike,
  type Exercise,
  ground,
  hints,
  kindsOf,
  LADDER,
  MEETS,
  make,
  draw as next,
  type Rung,
  STAGES,
  type Stage,
} from "../../../games/electric-street/src/logic/lesson";
import { draw } from "./draw";

const still = new URLSearchParams(location.search).has("still");
/** A number with a part, such as 7½, is read from left to right inside the Hebrew too. */
const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/\d+[½¼¾⅓⅔]/g, (n) => `<bdi dir="ltr">${n}</bdi>`);
const root = document.querySelector("#stages") as HTMLElement;

function boards(e: Exercise, live: boolean, chosen?: string) {
  const c = e.choices.find((x) => x.id === chosen);
  const all = c?.board ? [c.board] : chosen === e.answer && e.after ? [e.after] : e.boards;
  const volts =
    STAGES.indexOf(e.stage) >= 3 ||
    all.some((b) => new Set(b.cells.map((x) => x.kind === "cell" && x.volts)).size > 1);
  return `<div class="walls n${all.length}">${all
    .map((b, i) => {
      // On a phone a wide one is turned on its side, so that it can be read.
      const narrow = Math.min(innerWidth - 32, 560);
      const fits = (s: number) => {
        const d = draw(b, { ...e.laid, side: s }, live, volts);
        return { d, unit: Math.min(62, narrow / d.wide, 430 / d.high) };
      };
      const [as, turned] = [fits(e.laid.side), fits((e.laid.side + 1) % 4)];
      const w =
        all.length > 1
          ? draw(b, { side: 0, mirror: false }, live, volts)
          : as.unit < 46 && turned.unit > as.unit * 1.15
            ? turned.d
            : as.d;
      // All of them in one scale, and a single one never larger than it has to be.
      const unit = all.length > 2 ? 42 : all.length > 1 ? 48 : Math.min(62, 560 / w.wide, 430 / w.high);
      return `<figure style="--w:${w.wide};--h:${w.high};--u:${unit}px">${all.length > 1 ? `<b>${["א", "ב", "ג"][i]}</b>` : ""}<div class="wall">${w.html}</div></figure>`;
    })
    .join("")}</div>`;
}

/** For a picture of the page: one of each stage that shows what it is about. */
const SHOWN: readonly (readonly [string, number, number])[] = [
  ["switches", 1, 4],
  ["turn", 1, 2],
  ["broken", 1, 3],
  ["bright", 1, 5],
  ["wire", 0, 4],
  ["strong", 1, 6],
  ["guard", 1, 2],
  ["adds", 1, 2],
  ["bypass", 0, 2],
];
class Card {
  rung: Rung = ground;
  lately: Exercise[] = [];
  e!: Exercise;
  missed = 0;
  helped = false;
  solved = false;
  chosen = "";
  other: Exercise | null = null;
  hint = 0;
  step = 0;
  el: HTMLElement;
  constructor(
    readonly stage: Stage,
    readonly n: number,
  ) {
    this.el = document.createElement("section");
    this.el.id = stage.id;
    root.append(this.el);
    this.fresh(still ? 7 + n : Math.floor(Math.random() * 1e9));
    this.el.addEventListener("click", (ev) => this.press(ev));
  }
  fresh(seed: number) {
    const r = next(this.stage.id, this.rung, this.lately, seed);
    Object.assign(this, {
      e: r.exercise,
      lately: r.lately,
      missed: 0,
      helped: false,
      solved: false,
      chosen: "",
      other: null,
      step: 0,
      hint: 0,
    });
    if (still) {
      const [kind, level, one] = SHOWN[this.n - 1] as (typeof SHOWN)[number];
      this.e = make(this.stage.id, kind, level, one);
      if (this.e.stage !== "fuse") Object.assign(this, { chosen: this.e.answer, solved: true });
    }
    this.show();
  }
  press(ev: Event) {
    const b = (ev.target as HTMLElement).closest("button");
    if (!b) return;
    const { pick, go } = b.dataset;
    if (pick) {
      if (this.solved) return;
      this.chosen = pick;
      if (pick === this.e.answer) {
        this.solved = true;
        this.rung = after(this.rung, this.e, this.missed, this.helped);
      } else this.missed++;
      this.show();
    } else if (go === "next") this.fresh(Math.floor(Math.random() * 1e9));
    else if (go === "hint") {
      this.hint++;
      this.helped = true;
      this.show();
    } else if (go === "help") {
      this.other = alike(this.e);
      this.helped = true;
      this.step = 0;
      this.show();
    } else if (go === "on" && this.other) {
      if (this.step > this.other.how.length) this.other = null;
      else this.step++;
      this.show();
    } else if (go === "back") {
      this.step = Math.max(0, this.step - 1);
      this.show();
    } else if (go === "close") {
      this.other = null;
      this.show();
    }
  }
  play() {
    const e = this.e;
    if (this.other) {
      const o = this.other;
      const end = this.step > o.how.length;
      return `<div class="play help"><p class="tag">ככה פותרים, על מעגל אחר</p>${boards(o, end, end ? o.answer : undefined)}<p class="ask">${esc(o.ask)}</p>
      <p class="says" role="status">${this.step === 0 ? "נפתור אותו יחד, צעד אחרי צעד" : end ? `✓ ${esc(o.choices.find((c) => c.id === o.answer)?.name ?? "")}. ${esc(o.because)}` : `${this.step}. ${esc(o.how[this.step - 1] ?? "")}`}</p>
      <div class="ways">${this.step ? `<button data-go="back">צעד אחורה</button>` : ""}<button class="lead" data-go="on">${end ? "עכשיו תורי" : "הלאה"}</button></div></div>`;
    }
    const c = e.choices.find((x) => x.id === this.chosen);
    return `<div class="play">${boards(e, !!this.chosen, this.chosen || undefined)}<p class="ask">${esc(e.ask)}</p>
    <div class="picks">${e.choices.map((x) => `<button data-pick="${x.id}" class="${this.solved && x.id === e.answer ? "right" : x.id === this.chosen ? "near" : ""}" ${this.solved ? "disabled" : ""}>${this.solved && x.id === e.answer ? "✓ " : ""}${esc(x.name)}</button>`).join("")}</div>
    ${c ? `<p class="says ${this.solved ? "ok" : ""}" role="status">${this.solved ? esc(e.because) : `לא הפעם. ${esc(c.tells)}`}</p>` : ""}
    ${this.hint && !this.solved ? `<p class="says hint">${esc(hints(e)[this.hint - 1] ?? "")}</p>` : ""}
    <div class="ways">${this.solved ? "" : this.hint < 2 ? `<button data-go="hint">${this.hint ? "עוד רמז" : "רמז"}</button>` : `<button data-go="help">פותרים יחד מעגל אחר</button>`}<button class="${this.solved ? "lead" : ""}" data-go="next">עוד תרגיל</button><span>קושי ${this.rung.level + 1} מתוך 3</span></div></div>`;
  }
  show() {
    const s = this.stage;
    this.el.innerHTML = `<header><i>${this.n}</i><h2>${s.name}</h2></header><p class="makes">${s.makes}</p><p class="why">${s.why}</p>
    <dl class="meets">${MEETS[s.id].map((m) => `<div><dt>${m.word}</dt><dd>${m.says}</dd></div>`).join("")}</dl>
    ${this.play()}
    <ul class="facts"><li><b>עוברים הלאה כשיודעים:</b> ${s.able}</li><li><b>חושבים בטעות:</b> ${s.myth}. <em>${s.truth}</em></li><li><b>נדלק ברחוב:</b> ${s.lights}</li>${s.badge ? `<li class="badge"><b>תג:</b> ${s.badge}</li>` : ""}${s.link ? `<li><b>רמז קטן אל ${s.link.to}:</b> ${s.link.why}</li>` : ""}</ul>
    <div class="points">${s.points.map((p) => `<details${still ? " open" : ""}><summary>${p.asks}</summary><p>${p.says}</p></details>`).join("")}</div>`;
    for (const path of this.el.querySelectorAll<SVGPathElement>(".dots")) path.style.strokeDashoffset = "0";
  }
}
for (const [i, s] of LADDER.entries()) new Card(s, i + 1);
// For looking over many at once: ?sheet=<seed> puts one of every kind and level on one page.
const sheet = new URLSearchParams(location.search).get("sheet");
if (sheet) {
  root.innerHTML = `<div style="display:grid;grid-template-columns:repeat(6,330px);gap:8px;margin-inline:-660px">${STAGES.flatMap(
    (s) =>
      [0, 1, 2].flatMap((l) =>
        kindsOf(s, l).map((k, i) => {
          const e = make(s, k, l, Number(sheet) + i);
          return `<div class="play" style="margin:0"><small>${e.id}</small>${boards(e, Number(sheet) % 2 === 1, e.answer)}<p class="ask">${esc(e.ask)}</p></div>`;
        }),
      ),
  ).join("")}</div>`;
}

(document.querySelector("#nav") as HTMLElement).innerHTML = LADDER.map(
  (s, i) => `<a href="#${s.id}">${i + 1}. ${s.name}</a>`,
).join("");

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let before = performance.now();
const at = new WeakMap<SVGPathElement, number>();
if (!still)
  requestAnimationFrame(function go(now) {
    const dt = Math.min(0.05, (now - before) / 1000) * (calm ? 0.25 : 1);
    before = now;
    for (const p of document.querySelectorAll<SVGPathElement>(".dots")) {
      const v = Number(p.dataset.v);
      if (!v) continue;
      const to = ((at.get(p) ?? 0) - v * dt) % 0.46;
      at.set(p, to);
      p.style.strokeDashoffset = String(to);
    }
    requestAnimationFrame(go);
  });
