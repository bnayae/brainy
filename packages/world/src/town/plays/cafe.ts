import * as T from "three";
import type { Shot, Stage } from "../live";
import { sign as letters } from "./paint";

/** The board of the café in the square, as large as it stands there (`larger` in places.ts). */
const AT = { x: 9.4, z: 9.6, turn: -0.45 };
const LARGE = 3.2;
/** Its side, as the camera of the street counts it. */
export const CAFE_SIDE = AT.turn;
/** From the board: to its right for whoever looks at it, and towards them. */
export const cafeAt = (right: number, near: number): [x: number, z: number] => {
  const [c, s] = [Math.cos(AT.turn), Math.sin(AT.turn)];
  return [AT.x + right * c + near * s, AT.z - right * s + near * c];
};
/** The same the other way round. */
export const fromCafe = (x: number, z: number): [right: number, near: number] => {
  const [c, s] = [Math.cos(AT.turn), Math.sin(AT.turn)];
  const [a, b] = [x - AT.x, z - AT.z];
  return [a * c - b * s, a * s + b * c];
};
/** A little to the left, so that nobody steps into the circle of the gate beside it. */
const MIDDLE = -0.95;
export const NUMBERS = [-1, 0, 1].map((i) => cafeAt(MIDDLE + i * 1.62, 3));
export const LINES = [-1, 1].map((i) => cafeAt(MIDDLE + i * 1.4, 3.1));

const CHALK = "#f4f1e6";
const GOLD = "#ffd05c";
const RED = "#ff9a80";
const GREEN = "#9be38a";
type Draw = CanvasRenderingContext2D;

/** The things of the café in chalk, each in a square from -100 to 100. */
const things: Readonly<Record<string, (c: Draw) => void>> = {
  cup(c) {
    c.beginPath();
    c.moveTo(-86, -62);
    c.lineTo(62, -62);
    c.bezierCurveTo(60, 10, 34, 46, 8, 50);
    c.lineTo(-32, 50);
    c.bezierCurveTo(-58, 46, -84, 10, -86, -62);
    c.fill();
    c.lineWidth = 15;
    c.beginPath();
    c.ellipse(72, -22, 30, 27, 0, -1.9, 2.1);
    c.stroke();
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(-98, 72);
    c.quadraticCurveTo(-12, 86, 74, 72);
    c.stroke();
  },
  cookie(c) {
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, 0, 80, 0, 7);
    c.stroke();
    for (const [a, b, r] of [
      [-34, -30, 13],
      [24, -40, 10],
      [44, 6, 12],
      [-6, 8, 11],
      [-44, 24, 10],
      [16, 46, 13],
    ] as const) {
      c.beginPath();
      c.arc(a, b, r, 0, 7);
      c.fill();
    }
  },
  cone(c) {
    c.beginPath();
    c.arc(0, -34, 50, Math.PI * 0.95, Math.PI * 2.05);
    c.closePath();
    c.fill();
    c.lineWidth = 13;
    c.beginPath();
    c.moveTo(-52, -12);
    c.lineTo(0, 92);
    c.lineTo(52, -12);
    c.closePath();
    c.stroke();
    c.lineWidth = 7;
    for (const [a, b, d, e] of [
      [-30, 2, 16, 62],
      [30, 2, -16, 62],
      [0, -6, 32, 36],
      [0, -6, -32, 36],
    ] as const) {
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(d, e);
      c.stroke();
    }
  },
};
function write(c: Draw, text: string, x: number, y: number, size: number, hue: string) {
  c.fillStyle = hue;
  c.direction = "ltr";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `700 ${size}px ${letters.font}`;
  c.fillText(text, x, y + size * 0.05);
}
function put(c: Draw, what: string, x: number, y: number, size: number, hue: string) {
  const thing = things[what];
  if (!thing) return write(c, what, x, y, size * 1.15, hue);
  c.save();
  c.translate(x, y);
  c.scale(size / 200, size / 200);
  c.fillStyle = c.strokeStyle = hue;
  c.lineCap = c.lineJoin = "round";
  thing(c);
  c.restore();
}

/** One thing in a line, or what stands between two of them. `under`: a number that was tried there. */
export interface Chalk {
  what: string;
  under?: string;
  /** What is asked for, or its answer. */
  asked?: boolean;
}
/** A line of the board, and whether it came out with the number that was tried. */
export interface ChalkLine {
  all: readonly Chalk[];
  right?: boolean | null;
}
const narrow = (what: string) => /^[+−=]$/.test(what);
/** One line, in the middle of a place that is so wide. */
function row(
  c: Draw,
  { all, right }: ChalkLine,
  x: number,
  y: number,
  wide: number,
  size: number,
  hue = CHALK,
) {
  // Signs take less room than things and numbers.
  const room = all.map(
    ({ what }) => (narrow(what) ? 0.72 : things[what] ? 1.08 : 0.42 + 0.66 * what.length) * size,
  );
  const sum = room.reduce((a, b) => a + b, 0);
  const k = Math.min(1, wide / sum);
  let left = x - (sum * k) / 2;
  all.forEach(({ what, under, asked }, i) => {
    const w = (room[i] ?? 0) * k;
    const own = asked ? (right ? GREEN : GOLD) : hue;
    put(c, what, left + w / 2, y, size * 0.94 * k, own);
    if (under)
      write(
        c,
        under,
        left + w / 2,
        y + size * 0.84 * k,
        size * 0.62 * k,
        right === false ? RED : right ? GREEN : GOLD,
      );
    left += w;
  });
}
/** A line of the board in a circle on the ground. */
export const lineIn =
  (all: readonly Chalk[]) =>
  (c: Draw, size: number): void =>
    row(c, { all }, size / 2, size * 0.54, size * 0.74, size * 0.3, "#fffaf0");

const [WIDTH, HEIGHT] = [800, 1000];

/** What is written on the board. It lies over the painted one. */
export class Cafe {
  readonly group = new T.Group();
  readonly #c: Draw | null;
  readonly #map: T.CanvasTexture;
  readonly #mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #slate: HTMLCanvasElement;
  readonly #dust: HTMLCanvasElement;
  #key = "";

  constructor({ scene }: Stage) {
    const canvas = (w = WIDTH, h = HEIGHT) => {
      const one = document.createElement("canvas");
      one.width = w;
      one.height = h;
      return one;
    };
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    this.#slate = canvas();
    const s = this.#slate.getContext("2d");
    if (s) {
      const g = s.createLinearGradient(0, 0, WIDTH, HEIGHT);
      g.addColorStop(0, "#2f3a3e");
      g.addColorStop(1, "#232c31");
      s.fillStyle = g;
      s.fillRect(0, 0, WIDTH, HEIGHT);
      for (let i = 0; i < 22; i++) {
        const [x, y, r] = [random() * WIDTH, random() * HEIGHT, 80 + random() * 180];
        const e = s.createRadialGradient(x, y, 0, x, y, r);
        e.addColorStop(0, "rgba(220,230,226,.06)");
        e.addColorStop(1, "rgba(220,230,226,0)");
        s.fillStyle = e;
        s.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }
    // Chalk leaves small holes, and they are in the same places whatever is written.
    this.#dust = canvas();
    const d = this.#dust.getContext("2d");
    if (d)
      for (let i = 0; i < 6500; i++) {
        d.globalAlpha = 0.1 + random() * 0.3;
        d.beginPath();
        d.arc(random() * WIDTH, random() * HEIGHT, 0.5 + random() * 1.5, 0, 7);
        d.fill();
      }
    const board = canvas();
    this.#c = board.getContext("2d");
    this.#map = new T.CanvasTexture(board);
    this.#map.colorSpace = T.NoColorSpace;
    this.#map.anisotropy = 4;
    const shape = new T.PlaneGeometry(1.075 * LARGE, 1.37 * LARGE);
    shape.setAttribute("shade", new T.Float32BufferAttribute([1, 1, 1, 1], 1));
    this.#mesh = new T.Mesh(shape, scene.painted(this.#map));
    this.#mesh.position.set(0, 0.945 * LARGE, 0.222 * LARGE);
    this.#mesh.rotation.x = -0.17;
    this.group.position.set(AT.x, 0, AT.z);
    this.group.rotation.y = AT.turn;
    this.group.add(this.#mesh);
  }
  show(lines: readonly ChalkLine[]) {
    const c = this.#c;
    const key = JSON.stringify(lines);
    if (!c || key === this.#key) return;
    this.#key = key;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, WIDTH, HEIGHT);
    const each = HEIGHT / lines.length;
    lines.forEach((line, i) => {
      const under = line.all.some((t) => t.under);
      row(c, line, WIDTH / 2, (i + 0.5) * each - (under ? 34 : 0), WIDTH * 0.9, 142);
    });
    c.globalCompositeOperation = "destination-out";
    c.drawImage(this.#dust, 0, 0);
    c.globalCompositeOperation = "destination-over";
    c.drawImage(this.#slate, 0, 0);
    this.#map.needsUpdate = true;
  }
  shot(x: number, z: number, upright: boolean): Shot {
    const [right] = fromCafe(x, z);
    const aside = Math.max(-3, Math.min(2, right));
    const [fx, fz] = upright ? cafeAt(MIDDLE * 0.8 + aside * 0.06, 11.3) : cafeAt(-0.3 + aside * 0.2, 9);
    const [tx, tz] = cafeAt(upright ? MIDDLE * 0.8 : -0.3, 0);
    return { from: [fx, upright ? 5.4 : 3.5, fz], to: [tx, upright ? 2.2 : 2.5, tz], fov: upright ? 62 : 50 };
  }
  dispose() {
    this.#mesh.geometry.dispose();
    this.#mesh.material.dispose();
    this.#map.dispose();
  }
}
