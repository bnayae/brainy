import * as T from "three";
import { KIND, type Letter } from "./garden";
import { RoundGlass } from "./glass";
import { iris } from "./iris";
import { SIDEWAYS } from "./jelly";
import { FITS, fading, half, type LabSpot, OUT, PER, STRIP, see, strand } from "./lab";
import { chromosome, dice, GOLD, ROUND, water, words } from "./scenes";
import { drawn, flat } from "./things";

type Draw = CanvasRenderingContext2D;
type Point = readonly [x: number, y: number];
const SIDE = 768;
/** The picture of the two strands that open: how wide and high, and how far one letter is from the next. */
const FORK = { wide: 5.9, high: 2.3, each: 0.62 };
/** From the middle of a whole coil to its strand, and how far its middle goes up or down when it opens. */
const ARM = STRIP.high * OUT * 0.76;
const APART = ARM + 0.1;

/** What stands before the glass: the letters of the upper strand, and how many of them, from the right, have both copies. */
export interface Copied {
  strand: string;
  done: number;
  /** In the lower copy another letter came in at this place. */
  other: { at: number; letter: Letter } | null;
}
/** How far to the right a letter is. */
const xOf = (i: number, many: number) => (i - (many - 1) / 2) * FORK.each;

function fork(c: Draw, w: number, h: number, { strand: all, done, other }: Copied) {
  const many = all.length;
  const mid = h / 2;
  const [arm, apart, step] = [ARM * PER, APART * PER, FORK.each * PER];
  // From here to the right it lies open.
  const now = many - 1 - done;
  const x = (i: number) => w / 2 + xOf(i, many) * PER;
  const open = (px: number) => {
    const t = Math.min(1, Math.max(0, (px - (x(now) - step * 1.3)) / (step * 1.1)));
    return (now < 0 ? 1 : t * t * (3 - 2 * t)) * apart;
  };
  const wide = step * 0.8;
  const pair = (
    top: Letter,
    px: number,
    middle: number,
    [a, b]: readonly [boolean, boolean],
    low = FITS[top],
  ) => {
    const meet = middle + (KIND[top][3] ? 1 : -1) * arm * 0.1;
    if (b) half(c, low, px, wide, middle + arm, meet, 0.76);
    if (a) half(c, top, px, wide, middle - arm, meet, 0.76);
  };
  const empty = (px: number, from: number, to: number) => {
    c.save();
    c.fillStyle = "rgba(12,26,46,.8)";
    c.strokeStyle = "rgba(255,255,255,.9)";
    c.lineWidth = 3.5;
    c.setLineDash([10, 8]);
    c.beginPath();
    c.roundRect(px - wide / 2, from, wide, to - from, 9);
    c.fill();
    c.stroke();
    c.restore();
  };
  let framed: Point | null = null;
  for (const [i, letter] of ([...all] as Letter[]).entries()) {
    const px = x(i);
    const away = open(px);
    const whole = i > now;
    if (!whole && i !== now) {
      pair(letter, px, mid, [true, true]);
      continue;
    }
    const last = other?.at === i ? other.letter : null;
    pair(letter, px, mid - away, [true, whole]);
    // In the lower coil the lower strand is the old one.
    if (last) {
      pair(last, px, mid + away, [true, true]);
      framed = [px, mid + away];
    } else pair(letter, px, mid + away, [whole, true]);
    if (whole) continue;
    empty(px, mid - away + 8, mid - away + arm - 9);
    empty(px, mid + away - arm + 9, mid + away - 8);
  }
  const line = (from: number, to: number, y: (px: number) => number) => {
    const all: Point[] = Array.from({ length: 50 }, (_, i) => {
      const px = from + ((to - from) * i) / 49;
      return [px, y(px)];
    });
    strand(c, all);
  };
  const [left, right] = [x(0) - step * 0.75, x(many - 1) + step * 0.75];
  const from = now < 0 ? left : x(now) + step * 0.55;
  for (const s of [-1, 1]) {
    if (done) line(from, right, () => mid + s * (apart - arm));
    line(left, right, (px) => mid + s * (open(px) + arm));
  }
  if (!framed) return;
  const [fx, fy] = framed;
  c.save();
  c.shadowColor = c.strokeStyle = "#fff3b0";
  c.lineWidth = 7;
  c.beginPath();
  c.roundRect(fx - wide / 2 - 5, fy - arm - 9, wide + 10, 2 * arm + 18, 14);
  for (const soft of [26, 12, 0]) {
    c.shadowBlur = soft;
    c.stroke();
  }
  c.restore();
}

/** One cell becomes two, in three pictures. In each of them lie the same chromosomes. */
const dividing = (stage: 0 | 1 | 2) => (c: Draw, m: number) => {
  water(c, m, ["#1c5c6e", "#0c2c3e", "#071a2a"]);
  const out = [0, 0.2, 0.37][stage] ?? 0;
  const wide = [0.56, 0.52, 0.44][stage] ?? 0.5;
  const body = (side: number) => {
    c.beginPath();
    c.ellipse(m + side * out * m, m, wide * m, wide * 1.06 * m, 0, 0, ROUND);
  };
  for (const side of [-1, 1]) {
    body(side);
    c.lineWidth = m * 0.028;
    c.strokeStyle = "#dffdf0";
    c.stroke();
  }
  for (const side of [-1, 1]) {
    const x = m + side * out * m;
    const g = c.createRadialGradient(x, m * 0.8, 0, x, m, m * (wide + 0.06));
    g.addColorStop(0, "#c8f7e4");
    g.addColorStop(0.7, "#6fc9b0");
    g.addColorStop(1, "#3c9486");
    c.fillStyle = g;
    body(side);
    c.fill();
  }
  if (stage === 2) {
    c.strokeStyle = "#15433f";
    c.lineWidth = m * 0.008;
    c.beginPath();
    c.moveTo(m, m * 0.76);
    c.lineTo(m, m * 1.24);
    c.stroke();
  }
  for (const side of stage ? [-1, 1] : [0]) {
    const [x, n] = [m + side * (out + 0.05) * m, m * (stage ? 0.24 : 0.3)];
    const h = c.createRadialGradient(x - n * 0.3, m - n * 0.3, 0, x, m, n);
    h.addColorStop(0, "#f0c6ff");
    h.addColorStop(0.7, "#a865cf");
    h.addColorStop(1, "#5b2d86");
    c.fillStyle = h;
    c.beginPath();
    c.arc(x, m, n, 0, ROUND);
    c.fill();
    c.lineWidth = m * 0.008;
    c.strokeStyle = "#2e1450";
    c.stroke();
    for (const [dx, high] of [
      [-0.3, 0.9],
      [0.32, 0.8],
    ] as const)
      chromosome(c, x + dx * n, m, n * high, { hue: GOLD, waist: 0.24, bands: 4, seed: 16 });
  }
};
/** A new letter goes on: two families that are far apart, many generations later, and then two of these letters meet. */
function family(c: Draw, m: number) {
  water(c, m, ["#3a4a7c", "#1d2850", "#0e1430"]);
  const at = (x: number, y: number): Point => [m + x * m, m + y * m];
  const line = (a: Point, b: Point, dots: boolean) => {
    c.setLineDash(dots ? [2, 15] : []);
    c.lineCap = "round";
    c.lineWidth = m * 0.018;
    c.strokeStyle = "#a5f0b8";
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
    c.setLineDash([]);
  };
  line(at(-0.12, -0.5), at(-0.5, -0.14), true);
  line(at(0.12, -0.5), at(0.5, -0.14), true);
  line(at(-0.46, 0.22), at(-0.1, 0.44), false);
  line(at(0.46, 0.22), at(0.1, 0.44), false);
  for (const side of [-1, 1]) {
    const [x, y] = at(side * 0.46, 0.04);
    c.fillStyle = "rgba(18,28,60,.92)";
    c.strokeStyle = "rgba(255,255,255,.75)";
    c.lineWidth = m * 0.008;
    c.beginPath();
    c.roundRect(x - m * 0.36, y - m * 0.18, m * 0.72, m * 0.36, m * 0.18);
    c.fill();
    c.stroke();
  }
  const r = m * 0.145;
  const eye = (a: number, b: number, much: number, letters = "") => {
    const [x, y] = at(a, b);
    c.fillStyle = "#f4f7fb";
    c.beginPath();
    c.arc(x, y, r, 0, ROUND);
    c.fill();
    iris(c, x, y, r * 0.84, much);
    for (const [i, l] of [...letters].entries())
      words(c, l, x + (i ? 1 : -1) * (r + m * 0.075), y, m * 0.145, KIND[l as Letter][0]);
  };
  eye(0, -0.68, 1, "AG");
  eye(-0.63, 0.04, 0.92);
  eye(-0.29, 0.04, 1);
  eye(0.29, 0.04, 0.96);
  eye(0.63, 0.04, 1);
  eye(0, 0.58, 0.04, "GG");
  words(c, "הרבה דורות", m, m * 0.74, m * 0.135, "#ffffff");
}
/** The same two cells, and in one of them something is new. */
function fresh(c: Draw, m: number) {
  dividing(2)(c, m);
  const any = dice(5);
  const [x, y] = [m + 0.42 * m, m];
  c.save();
  c.shadowColor = "#fff3b0";
  c.shadowBlur = m * 0.1;
  c.strokeStyle = "#fff8dc";
  c.lineWidth = m * 0.016;
  c.beginPath();
  c.arc(x, y, m * 0.3, 0, ROUND);
  c.stroke();
  c.fillStyle = "#fff8dc";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * ROUND + any() * 0.2;
    const far = m * (0.34 + any() * 0.05);
    c.beginPath();
    c.arc(x + Math.cos(a) * far, y + Math.sin(a) * far, m * 0.011, 0, ROUND);
    c.fill();
  }
  c.restore();
}

export type CopyPicture = "one" | "longer" | "two" | "fresh" | "family";
const PICTURES: Record<CopyPicture, (c: Draw, m: number) => void> = {
  one: dividing(0),
  longer: dividing(1),
  two: dividing(2),
  fresh,
  family,
};
export interface CopySeen extends Copied {
  on: boolean;
  /** How much of what stands before the glass is seen. */
  before: number;
  picture: CopyPicture;
  low: boolean;
}

/** The coil opens and each side builds a new one, while a cell on the glass becomes two. */
export class Copying {
  readonly group = new T.Group();
  readonly #calm: boolean;
  readonly #glass: RoundGlass;
  readonly #fork: T.Mesh;
  readonly #map: T.CanvasTexture;
  readonly #seen = new Map<CopyPicture, T.Texture>();
  #picture: CopyPicture | null = null;
  #much = 0;
  #strip = 0;
  #large = 1;
  #key = "";
  #many = 8;

  constructor(at: LabSpot, calm: boolean) {
    this.#calm = calm;
    this.#glass = new RoundGlass(at, calm);
    this.#map = drawn(FORK.wide * PER, FORK.high * PER, () => {});
    const plane = (wide: number, high: number, map: T.Texture, order: number) => {
      const mesh = new T.Mesh(flat(wide, high), fading(map));
      mesh.renderOrder = order;
      return mesh;
    };
    this.#fork = plane(FORK.wide, FORK.high, this.#map, 9);
    this.group.add(this.#glass.mesh, this.#fork);
    this.group.position.set(at.x, 0, at.z);
    this.group.rotation.y = at.turn;
    this.group.visible = false;
  }
  get covers() {
    return this.#much > 0.98;
  }
  get goes() {
    return this.#glass.goes;
  }
  /** How far to the right a letter is, and how high the middle of it all. */
  xOf(i: number) {
    return xOf(i, this.#many) * this.#large;
  }
  #draw(now: Copied) {
    const key = JSON.stringify(now);
    if (key === this.#key) return;
    this.#key = key;
    this.#many = now.strand.length;
    const canvas = this.#map.image as HTMLCanvasElement;
    const c = canvas.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    fork(c, canvas.width, canvas.height, now);
    c.restore();
    this.#map.needsUpdate = true;
  }
  step(dt: number, { on, before, picture, low, strand: letters, done, other }: CopySeen) {
    const go = (k: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * k));
    this.#much += ((on ? 1 : 0) - this.#much) * go(7);
    this.group.visible = this.#much > 0.01;
    if (!this.group.visible) return;
    if (picture !== this.#picture) {
      let map = this.#seen.get(picture);
      if (!map) {
        map = drawn(SIDE, SIDE, (c) => PICTURES[picture](c, SIDE / 2));
        map.generateMipmaps = false;
        map.minFilter = T.LinearFilter;
        this.#seen.set(picture, map);
      }
      this.#glass.show(map, null, !this.#picture);
      this.#picture = picture;
    }
    this.#glass.step(dt, this.#much);
    this.#large = low ? SIDEWAYS * 0.9 : 1;
    this.#fork.scale.setScalar(this.#large);
    const y = low ? 1.72 : 1.92;
    this.#fork.position.set(0, y, STRIP.near);
    this.#draw({ strand: letters, done, other });
    this.#strip += ((picture === "family" ? 0 : 1) - this.#strip) * go(6);
    see(this.#fork, this.#strip * before * this.#much);
  }
  dispose() {
    this.#glass.dispose();
    for (const map of [...this.#seen.values(), this.#map]) map.dispose();
    this.#fork.geometry.dispose();
    (this.#fork.material as T.Material).dispose();
  }
}
