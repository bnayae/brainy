import * as T from "three";
import type { PlaceScene } from "../scene";
import { type Language, languages } from "./pack";

const FONT = '"Rubik Variable", "Rubik", sans-serif';
/** Where the line hangs, how high, and how much higher once the street is open. */
const Z = 11.9;
const HIGH = 6.1;
const SAG = 0.9;
const LIFT = 5;
/** Half of how long it is: from house to house. */
const HALF = 12.9;
/** The page of the first language and the one beside it, from the middle of the street. */
export const ASIDE = 1.35;
const WIDE = 2.15;
const TALL = 2.4;
/** Where the other pages hang: upright on a second line over the first, and sideways beside it. */
const OVER = [-4.16, -2.08, 0, 2.08, 4.16];
const BESIDE = [-5.9, -4, 4, 5.9, 7.8];

const sags = (x: number, high: number, sag: number) => high - sag * (1 - (x / HALF) ** 2);

/** Cream paper, a little worn, with its edge in ink, in the manner of the street. */
function paper(w: number, h: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#fbf3df");
  g.addColorStop(0.6, "#f6ebcf");
  g.addColorStop(1, "#ecdcb6");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgba(120,92,58,.3)";
  c.lineWidth = w / 300;
  for (const [x, y, way] of [
    [0, 0.08, 1],
    [w, 0.55, -1],
    [0, 0.82, 1],
  ] as const) {
    c.beginPath();
    c.moveTo(x, y * h);
    c.quadraticCurveTo(x + way * w * 0.06, (y + 0.02) * h, x + way * w * 0.11, (y + 0.09) * h);
    c.stroke();
  }
  c.strokeStyle = "#4a3a2c";
  c.lineWidth = w / 75;
  c.strokeRect(0, 0, w, h);
  return { canvas, c };
}
const texture = (canvas: HTMLCanvasElement) => {
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.NoColorSpace;
  t.anisotropy = 8;
  return t;
};
const write = (c: CanvasRenderingContext2D, text: string, size: number, hue: string, most: number) => {
  c.font = `800 ${size}px ${FONT}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = hue;
  const wide = c.measureText(text).width;
  if (wide > most) c.scale(most / wide, most / wide);
  c.fillText(text, 0, 0);
};

/** The line at the entrance: a page for each language. What can't be learned yet is rolled up and tied. */
export class Line {
  readonly group = new T.Group();
  readonly #scene: PlaceScene;
  readonly #held: T.Texture[] = [];
  readonly #plain = new Map<string, T.ShaderMaterial>();
  readonly #pages: { of: Language; o: T.Group; hangs: boolean; swing: number }[] = [];
  readonly #second: T.Mesh;
  #up: boolean | null = null;
  /** It hangs low, for whoever chooses. */
  down = true;
  #lift = 0;
  #t = 0;

  constructor(scene: PlaceScene, down: boolean) {
    this.#scene = scene;
    this.down = down;
    this.#lift = down ? 0 : 1;
    this.#second = this.#rope(7.7, 1, -1.1);
    this.group.add(this.#rope(HIGH, SAG, 0), this.#second);
    languages.forEach((of, i) => {
      const open = !!of.pack;
      const o = new T.Group();
      if (open) this.#sheet(o, of);
      else this.#roll(o, of, i < 2 ? 1.95 : 1.56);
      this.group.add(o);
      this.#pages.push({ of, o, hangs: open, swing: i * 1.7 });
    });
  }
  #mesh(shape: T.BufferGeometry, m: T.ShaderMaterial) {
    const n = shape.getAttribute("position").count;
    shape.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(n).fill(1), 1));
    return new T.Mesh(shape, m);
  }
  #flat(colour: string) {
    const made = this.#plain.get(colour);
    if (made) return made;
    const c = new T.Color(colour).convertLinearToSRGB();
    const t = new T.DataTexture(new Uint8Array([...c.toArray().map((v) => Math.round(v * 255)), 255]), 1, 1);
    t.needsUpdate = true;
    this.#held.push(t);
    const m = this.#scene.painted(t);
    this.#plain.set(colour, m);
    return m;
  }
  #painted(canvas: HTMLCanvasElement) {
    const t = texture(canvas);
    this.#held.push(t);
    return this.#scene.painted(t);
  }
  #rope(high: number, sag: number, z: number) {
    const points = Array.from({ length: 25 }, (_, i) => {
      const x = -HALF + (i / 24) * 2 * HALF;
      return new T.Vector3(x, sags(x, high, sag), Z + z);
    });
    return this.#mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 60, 0.032, 5),
      this.#flat("#3a2c22"),
    );
  }
  #peg(o: T.Group, x: number, y: number) {
    const a = this.#mesh(new T.BoxGeometry(0.09, 0.26, 0.09), this.#flat("#d7a869"));
    a.position.set(x, y, 0.03);
    const b = this.#mesh(new T.BoxGeometry(0.1, 0.03, 0.1), this.#flat("#5d4127"));
    b.position.set(x, y + 0.02, 0.03);
    o.add(a, b);
  }
  #sheet(o: T.Group, { hello, hue }: Language) {
    const { canvas, c } = paper(540, 600);
    c.fillStyle = hue;
    for (const [x, y, w, h] of [
      [90, 150, 360, 11],
      [126, 170, 288, 4],
      [90, 438, 360, 11],
      [126, 425, 288, 4],
    ] as const)
      c.fillRect(x, y, w, h);
    c.translate(270, 298);
    write(c, hello, 142, hue, 440);
    const g = new T.PlaneGeometry(WIDE, TALL, 1, 12);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.14 * Math.sin((0.5 - p.getY(i) / TALL) * 2.7));
    o.add(this.#mesh(g.translate(0, -TALL / 2 - 0.02, 0), this.#painted(canvas)));
    for (const side of [-1, 1]) this.#peg(o, side * WIDE * 0.36, 0.02);
  }
  #roll(o: T.Group, { hello, hue }: Language, long: number) {
    const r = 0.19;
    const [w, h] = [200, 260];
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [at, colour] of [
      [0, "#cdb88e"],
      [0.3, "#d8c59c"],
      [0.44, "#efe2c2"],
      [0.58, "#fbf2dc"],
      [0.72, "#f1e4c6"],
      [1, "#cdb88e"],
    ] as const)
      g.addColorStop(at, colour);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#4a3a2c";
    c.fillRect(0, 0, w, 3);
    c.fillRect(0, h - 3, w, 3);
    c.translate(w * 0.51, h / 2);
    c.rotate(Math.PI / 2);
    c.globalAlpha = 0.62;
    write(c, hello, 42, hue, h * 0.6);
    const y = -0.47;
    const body = this.#mesh(
      new T.CylinderGeometry(r, r, long, 24, 1, true, -Math.PI).rotateZ(Math.PI / 2),
      this.#painted(canvas),
    );
    body.position.y = y;
    o.add(body);
    for (const side of [-1, 1]) {
      const end = this.#mesh(
        new T.CircleGeometry(r, 24).rotateY((side * Math.PI) / 2),
        this.#flat("#d9c69e"),
      );
      end.position.set((side * long) / 2, y, 0);
      const core = this.#mesh(
        new T.CircleGeometry(r * 0.42, 16).rotateY((side * Math.PI) / 2),
        this.#flat("#8a6c46"),
      );
      core.position.set((side * long) / 2 + side * 0.004, y, 0);
      const band = this.#mesh(
        new T.CylinderGeometry(r + 0.016, r + 0.016, 0.085, 24, 1, true).rotateZ(Math.PI / 2),
        this.#flat(hue),
      );
      band.position.set(side * long * 0.38, y, 0);
      const string = this.#mesh(new T.CylinderGeometry(0.014, 0.014, 0.3, 5), this.#flat("#3a2c22"));
      string.position.set(side * long * 0.38, y + r + 0.13, 0);
      o.add(end, core, band, string);
      this.#peg(o, side * long * 0.38, y + r + 0.26);
    }
  }
  /** Where each page hangs is another place in an upright picture than in one on its side. */
  #hang(up: boolean) {
    this.#up = up;
    this.#second.visible = up;
    this.#pages.forEach(({ o }, i) => {
      if (i < 2) {
        const x = i ? ASIDE : -ASIDE;
        return void o.position.set(x, sags(x, HIGH, SAG), Z);
      }
      const x = (up ? OVER : BESIDE)[i - 2] ?? 0;
      o.position.set(x, up ? sags(x, 7.7, 1) : sags(x, HIGH, SAG), up ? Z - 1.1 : Z);
    });
  }
  step(dt: number, up: boolean, calm: boolean) {
    if (up !== this.#up) this.#hang(up);
    this.#t += calm ? 0 : dt;
    const to = this.down ? 0 : 1;
    const step = calm ? 1 : dt / 1.5;
    this.#lift += T.MathUtils.clamp(to - this.#lift, -step, step);
    this.group.position.y = T.MathUtils.smootherstep(this.#lift, 0, 1) * LIFT;
    for (const { o, hangs, swing } of this.#pages) {
      o.rotation.x = (hangs ? 0.03 : 0.012) * Math.sin(this.#t * 1.1 + swing);
      // The open page is drawn up to the line, so that it doesn't hang behind what is written on the screen.
      if (hangs) o.scale.y = 1 - 0.9 * T.MathUtils.smootherstep(this.#lift, 0.35, 1);
    }
  }
  /** The page that a finger touched. */
  tap(ray: T.Raycaster): Language | null {
    if (!this.down) return null;
    return this.#pages.find(({ o }) => ray.intersectObject(o, true).length)?.of ?? null;
  }
  dispose() {
    for (const t of this.#held) t.dispose();
  }
}
