import { dir } from "@brainy/language";
import * as T from "three";
import { INK } from "./garden";
import { RoundGlass } from "./glass";
import { iris } from "./iris";
import { formula, SIDEWAYS, soft } from "./jelly";
import { fading, type LabSpot, PER, STRIP, see, skinAt } from "./lab";
import { sign } from "./paint";
import { dice, mix, ROUND } from "./scenes";
import { drawn, flat } from "./things";

type Draw = CanvasRenderingContext2D;
const SIDE = 640;
/** What stands before the glass: how much there is of it, and what the skin makes of the light. */
const BOARD = { wide: 5.9, high: 2.05 };
/** Not more often than this it is painted anew while the amount changes, in seconds. */
const OFTEN = 0.07;

export interface Need {
  name: string;
  formula: string;
  /** From 0 to 1, how well it does. */
  much: number;
}
export interface MelaninShown {
  view: "eye" | "strong" | "weak";
  /** From 0 to 1. */
  amount: number;
  /** How much light comes through the skin, from 0 to 1. */
  through: number;
  name: string;
  /** What it is made of, in an eye, or the two that the light works on, in the skin. */
  made: readonly string[];
  needs: readonly Need[];
}

const grain = (c: Draw, x: number, y: number, size: number, turn: number, hue: string) => {
  c.fillStyle = hue;
  c.beginPath();
  c.ellipse(x, y, size, size * 0.62, turn, 0, ROUND);
  c.fill();
};
/** An eye from so near that one sees only its ring, with the grains in it. */
function eye(c: Draw, m: number, { amount }: MelaninShown) {
  const g = c.createRadialGradient(m * 0.9, m * 0.75, 0, m, m, m);
  g.addColorStop(0, "#eef3f8");
  g.addColorStop(0.6, "#c7d3e0");
  g.addColorStop(1, "#8fa0b6");
  c.fillStyle = g;
  c.fillRect(0, 0, 2 * m, 2 * m);
  iris(c, m, m, m * 0.74, amount);
  const any = dice(12);
  for (let i = 0; i < 150; i++) {
    const a = any() * ROUND;
    const far = m * (0.33 + any() * 0.36);
    const hue = any();
    // Not over the glint.
    if (Math.hypot(Math.cos(a) * far + m * 0.26, Math.sin(a) * far + m * 0.24) < m * 0.15) continue;
    if (i < 150 * amount)
      grain(c, m + Math.cos(a) * far, m + Math.sin(a) * far, m * 0.014, a, hue > 0.5 ? "#5a3114" : "#40210d");
  }
}
/** A slice of skin. Light comes down, the grains stand over every nucleus like a shade, and some of it goes through. */
function slice(c: Draw, m: number, { amount, through, view }: MelaninShown) {
  const strong = view === "strong";
  const sky = c.createLinearGradient(0, 0, 0, m);
  sky.addColorStop(0, strong ? "#5fb2ec" : "#8fa9c4");
  sky.addColorStop(1, strong ? "#c9ebff" : "#c5d3e0");
  c.fillStyle = sky;
  c.fillRect(0, 0, 2 * m, 2 * m);
  const top = m * 0.86;
  const [sx, sy] = [m, m * 0.34];
  c.save();
  c.shadowColor = "#fff4b0";
  c.shadowBlur = m * (strong ? 0.2 : 0.08);
  c.fillStyle = strong ? "#fff2a8" : "#f7efc4";
  c.beginPath();
  c.arc(sx, sy, m * (strong ? 0.17 : 0.11), 0, ROUND);
  c.fill();
  c.fill();
  c.restore();
  const layer = (y: number, hue: string, waves: number) => {
    c.fillStyle = hue;
    c.beginPath();
    c.moveTo(0, 2 * m);
    for (let i = 0; i <= 40; i++) c.lineTo((i / 40) * 2 * m, y + Math.sin(i * 0.9) * waves * m);
    c.lineTo(2 * m, 2 * m);
    c.fill();
  };
  const own = skinAt(1 - amount);
  layer(top, own, 0.012);
  layer(top + m * 0.5, "#d9968a", 0.022);
  layer(top + m * 0.84, "#c97d78", 0.022);
  c.lineWidth = m * 0.008;
  c.strokeStyle = "#4a2a20";
  c.beginPath();
  for (let i = 0; i <= 40; i++) c.lineTo((i / 40) * 2 * m, top + Math.sin(i * 0.9) * 0.012 * m);
  c.stroke();
  const any = dice(44);
  for (let j = 0; j < 5; j++) {
    const [x, y, w] = [m + (j - 2) * m * 0.38, top + m * 0.27, m * 0.17];
    c.fillStyle = mix(own, "#fff1e2", 0.55);
    c.strokeStyle = "#7d4a38";
    c.lineWidth = m * 0.007;
    c.beginPath();
    c.roundRect(x - w, y - w, 2 * w, 2 * w, m * 0.066);
    c.fill();
    c.stroke();
    c.fillStyle = "#a865cf";
    c.strokeStyle = "#4b2372";
    c.beginPath();
    c.arc(x, y + w * 0.34, w * 0.42, 0, ROUND);
    c.fill();
    c.stroke();
    for (let i = 0; i < 44; i++) {
      const a = Math.PI * (1.05 + any() * 0.9);
      const far = w * (0.56 + any() * 0.34);
      const hue = any();
      if (i < 44 * amount)
        grain(
          c,
          x + Math.cos(a) * far,
          y + w * 0.38 + Math.sin(a) * far,
          m * 0.016,
          a,
          hue > 0.5 ? "#6a3a1c" : "#3d1f0e",
        );
    }
  }
  // So many of the rays go through as there is light left.
  const rays = strong ? 11 : 6;
  const pass = Math.round(11 * through);
  // Those in the middle go on first.
  const order = Array.from({ length: rays }, (_, j) => j).sort(
    (a, b) => Math.abs(a - (rays - 1) / 2) - Math.abs(b - (rays - 1) / 2),
  );
  const gone = new Set(order.slice(0, Math.min(rays, pass)));
  c.lineCap = "round";
  for (let j = 0; j < rays; j++) {
    const k = (j - (rays - 1) / 2) / 5;
    const on = gone.has(j);
    const [x, y] = [m + k * m * 0.82, on ? top + m * 0.66 : top + m * 0.1];
    c.strokeStyle = on ? "rgba(255,250,190,.95)" : "rgba(255,244,160,.75)";
    c.lineWidth = m * (on ? 0.019 : 0.014);
    c.beginPath();
    c.moveTo(sx + k * m * 0.24, sy + m * (strong ? 0.25 : 0.19));
    c.lineTo(x, y);
    c.stroke();
    if (!on) continue;
    c.fillStyle = "#fff6b4";
    c.beginPath();
    c.moveTo(x - m * 0.034, y - m * 0.01);
    c.lineTo(x + m * 0.034, y - m * 0.01);
    c.lineTo(x + k * m * 0.02, y + m * 0.05);
    c.fill();
  }
}

/** A soft dark under words that stand before a bright street. It has no edge. */
function dusk(c: Draw, x: number, y: number, wide: number, high: number) {
  c.save();
  c.translate(x, y);
  c.scale(wide / high, 1);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, high);
  g.addColorStop(0, "rgba(8,14,28,.82)");
  g.addColorStop(0.55, "rgba(8,14,28,.7)");
  g.addColorStop(1, "rgba(8,14,28,0)");
  c.fillStyle = g;
  c.fillRect(-high, -high, 2 * high, 2 * high);
  c.restore();
}
/** The amount from little to much with its grains, and under it what it is made of, or the two needs. */
function board(c: Draw, w: number, { amount, name, made, needs }: MelaninShown) {
  c.direction = "rtl";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const [x0, long, y, r] = [w * 0.1, w * 0.8, 74, 42];
  const any = dice(21);
  c.save();
  c.beginPath();
  c.roundRect(x0, y - r, long, 2 * r, r);
  c.fillStyle = "rgba(16,30,50,.86)";
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = "rgba(255,255,255,.9)";
  c.stroke();
  c.clip();
  for (let i = 0; i < 620; i++) {
    const [t, q, up, hue, turn] = [any(), any(), any(), any(), any()];
    if (q > t * 1.05 + 0.05) continue;
    const there = t < amount;
    grain(
      c,
      x0 + t * long,
      y + (up - 0.5) * 2 * r * 0.86,
      9.5,
      turn * 3,
      there ? mix("#d19a5c", "#7a4622", hue) : "rgba(160,130,110,.25)",
    );
  }
  c.restore();
  const x = x0 + amount * long;
  c.save();
  c.lineCap = "round";
  for (const [wide, hue] of [
    [17, INK],
    [10, "#ffffff"],
  ] as const) {
    c.lineWidth = wide;
    c.strokeStyle = hue;
    c.beginPath();
    c.moveTo(x, y - r - 13);
    c.lineTo(x, y + r + 13);
    c.stroke();
  }
  c.restore();
  if (!needs.length) {
    dusk(c, w / 2, 222, w * 0.44, 104);
    soft(c, name, w / 2, 178, 66, sign.text);
    made.forEach((f, i) => {
      formula(c, f, w / 2 + (i - (made.length - 1) / 2) * 400, 260, 62);
      if (i) soft(c, "+", w / 2, 260, 62, sign.text);
    });
    return;
  }
  needs.forEach((need, i) => {
    const mid = w / 2 + (i ? -1 : 1) * w * 0.235;
    dusk(c, mid, 244, w * 0.235, 82);
    const [wide, high, top] = [w * 0.4, 72, 142];
    c.save();
    c.beginPath();
    c.roundRect(mid - wide / 2, top, wide, high, high / 2);
    c.fillStyle = "rgba(16,30,50,.86)";
    c.fill();
    c.save();
    c.clip();
    const fill = c.createLinearGradient(0, top, 0, top + high);
    fill.addColorStop(0, "#e2a93c");
    fill.addColorStop(1, "#a86a12");
    c.fillStyle = fill;
    // From where one begins to read.
    c.fillRect(
      dir === "ltr" ? mid - wide / 2 : mid + wide / 2 - wide * need.much,
      top,
      wide * need.much,
      high,
    );
    c.restore();
    c.lineWidth = 4.5;
    c.strokeStyle = "rgba(255,255,255,.9)";
    c.stroke();
    c.restore();
    soft(c, need.name, mid, top + high / 2 + 3, 54, sign.text);
    formula(c, need.formula, mid, 258, 56);
  });
}

/** One material in an eye and in the skin: how much there is of it, and what comes of that. */
export class Melanin {
  readonly group = new T.Group();
  readonly #calm: boolean;
  readonly #glass: RoundGlass;
  readonly #board: T.Mesh;
  readonly #maps: Record<"eye" | "skin" | "board", T.CanvasTexture>;
  #much = 0;
  #since = 0;
  #keys = { glass: "", board: "" };
  #seen: "eye" | "skin" | null = null;

  constructor(at: LabSpot, calm: boolean) {
    this.#calm = calm;
    this.#glass = new RoundGlass(at, calm);
    const picture = () => {
      const map = drawn(SIDE, SIDE, () => {});
      map.generateMipmaps = false;
      map.minFilter = T.LinearFilter;
      return map;
    };
    this.#maps = {
      eye: picture(),
      skin: picture(),
      board: drawn(BOARD.wide * PER, BOARD.high * PER, () => {}),
    };
    this.#board = new T.Mesh(flat(BOARD.wide, BOARD.high), fading(this.#maps.board));
    this.#board.renderOrder = 9;
    this.group.add(this.#glass.mesh, this.#board);
    this.group.position.set(at.x, 0, at.z);
    this.group.rotation.y = at.turn;
    this.group.visible = false;
  }
  get covers() {
    return this.#much > 0.98;
  }
  #paint(map: T.CanvasTexture, draw: (c: Draw, w: number) => void) {
    const canvas = map.image as HTMLCanvasElement;
    const c = canvas.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    draw(c, canvas.width);
    c.restore();
    map.needsUpdate = true;
  }
  step(
    dt: number,
    { on, before, low, shown }: { on: boolean; before: number; low: boolean; shown: MelaninShown },
  ) {
    this.#much += ((on ? 1 : 0) - this.#much) * (this.#calm ? 1 : 1 - Math.exp(-dt * 7));
    this.group.visible = this.#much > 0.01;
    if (!this.group.visible) return;
    this.#since += dt;
    const key = JSON.stringify(shown);
    const which = shown.view === "eye" ? "eye" : "skin";
    // One thing in each picture, so that no picture has to wait for both.
    if (this.#since > OFTEN || which !== this.#seen) {
      if (this.#keys.glass !== key) {
        this.#paint(this.#maps[which], (c, w) => (which === "eye" ? eye : slice)(c, w / 2, shown));
        this.#keys.glass = key;
        if (which !== this.#seen) this.#glass.show(this.#maps[which], null, !this.#seen);
        this.#seen = which;
      } else if (this.#keys.board !== key) {
        this.#paint(this.#maps.board, (c, w) => board(c, w, shown));
        this.#keys.board = key;
        this.#since = 0;
      }
    }
    this.#glass.step(dt, this.#much);
    this.#board.scale.setScalar(low ? SIDEWAYS : 1);
    this.#board.position.set(0, low ? 1.66 : 1.98, STRIP.near);
    see(this.#board, before * this.#much);
  }
  dispose() {
    this.#glass.dispose();
    for (const map of Object.values(this.#maps)) map.dispose();
    this.#board.geometry.dispose();
    (this.#board.material as T.Material).dispose();
  }
}
