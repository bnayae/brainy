import { dir } from "@brainy/language";
import * as T from "three";
import { bead, hueOfLink, LIGHTS, type LightName, ring } from "./beads";
import { RoundGlass } from "./glass";
import { formula, oneOf, soft, threeOf } from "./jelly";
import type { LabSpot } from "./lab";
import { sign } from "./paint";
import { paintDepth } from "./scenes";
import { drawn } from "./things";

type Draw = CanvasRenderingContext2D;
/** What is made of atoms: its sign, its name and its formula. */
export type Material = readonly [sign: string, name: string, formula: string];
/** What is explained on the round glass. The words in it come from the game. */
export type Lesson =
  | { id: "cell" }
  | { id: "bases"; all: readonly Material[] }
  | { id: "swap"; from: string; to: string }
  | { id: "three"; letters: string; link: Material }
  | { id: "chain" }
  | { id: "ring"; link: Material }
  | { id: "more"; yellow: string; red: string }
  | { id: "place" }
  | { id: "colours"; rows: readonly { link: Material; light: LightName; says: string }[] }
  | { id: "letters"; rows: readonly { link: Material; threes: readonly string[] }[] }
  /** A picture that whoever shows it brings along, so that only what is opened is loaded. `r`: from the middle to the edge. */
  | { id: "own"; paint(c: CanvasRenderingContext2D, r: number): void };

const SIDE = 768;
/** What has very small things in it is painted finer. */
const FINE = 1024;
/** From the middle of the glass to its edge. */
const R = SIDE / 2;

const name = (c: Draw, text: string, x: number, y: number, size: number, hue: string = sign.text) => {
  c.save();
  c.direction = dir;
  c.textAlign = "center";
  c.textBaseline = "middle";
  soft(c, text, x, y, size, hue);
  c.restore();
};
const made = (c: Draw, text: string, x: number, y: number, size: number) => {
  c.save();
  c.textBaseline = "middle";
  formula(c, text, x, y, size);
  c.restore();
};
/** A drawing that fills a square, somewhere on the glass and as large as one likes. */
const put = (c: Draw, draw: (c: Draw, size: number) => void, x: number, y: number, size: number) => {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  draw(c, size);
  c.restore();
};
const arrow = (c: Draw, x: number, from: number, to: number) => {
  c.save();
  c.strokeStyle = sign.text;
  c.lineWidth = 6;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  c.moveTo(x, from);
  c.lineTo(x, to);
  c.moveTo(x - 15, to - 15);
  c.lineTo(x, to);
  c.lineTo(x + 15, to - 15);
  c.stroke();
  c.restore();
};
const KEYS = "SYGHLWVKET";
/** The protein: a long chain that winds, and in its middle the three that give the light. */
function chain(c: Draw, lit: { at: number; light: string } | null, wide = 1, x0 = 0) {
  const many = 46;
  const at = (i: number) => {
    const u = i / (many - 1);
    const a = u * Math.PI * 7.4;
    return [
      x0 + Math.cos(a) * R * 0.62 * wide * (1 - 0.12 * Math.cos(u * 6.28)),
      (u - 0.5) * R * 1.3 + Math.sin(a) * R * 0.15,
      Math.sin(a),
    ] as const;
  };
  const all = Array.from({ length: many }, (_, i) => ({ i, p: at(i) }));
  c.strokeStyle = "#a9bdd6";
  c.lineWidth = R * 0.03;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  for (const { p } of all) c.lineTo(p[0], p[1]);
  c.stroke();
  for (const { i, p } of [...all].sort((a, b) => a.p[2] - b.p[2])) {
    if (!lit && Math.abs(i - 23) < 2) continue;
    c.globalAlpha = 0.62 + 0.19 * (p[2] + 1);
    const link = KEYS[(i * 7 + (i >> 2)) % KEYS.length] ?? "S";
    bead(c, p[0], p[1], R * (0.062 + 0.02 * p[2]) * (0.5 + wide / 2), hueOfLink(link));
  }
  c.globalAlpha = 1;
  if (lit) {
    const [x, y] = at(lit.at);
    bead(c, x, y, R * 0.1, hueOfLink("T"), lit.light);
    return;
  }
  [..."SYG"].forEach((l, k) => {
    bead(c, (k - 1) * R * 0.25, 0, R * 0.125, hueOfLink(l), LIGHTS.green);
  });
}
/** A branch of a coral, and smaller ones that grow out of it. */
function coral(c: Draw, x: number, y: number, long: number, turn: number, wide: number) {
  const [a, b] = [x + Math.sin(turn) * long, y - Math.cos(turn) * long];
  c.lineWidth = wide;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + Math.sin(turn * 0.4) * long * 0.6, y - long * 0.55, a, b);
  c.stroke();
  if (wide < R * 0.03) return;
  for (const s of [-0.55, 0.06, 0.6]) coral(c, a, b, long * 0.68, turn + s, wide * 0.68);
}
const THREE_ROWS = [-0.52, 0, 0.52] as const;

/** Paints what is explained. Zero is the middle of the glass. */
const PAINTS: { [K in Lesson["id"]]: (c: Draw, l: Extract<Lesson, { id: K }>) => void } = {
  cell(c) {
    c.save();
    c.translate(-R, -R * 1.22);
    paintDepth(c, SIDE, "cell", []);
    c.restore();
    const g = c.createLinearGradient(0, R * 0.1, 0, R * 0.5);
    g.addColorStop(0, "rgba(5,15,34,0)");
    g.addColorStop(1, "rgba(5,15,34,.96)");
    c.fillStyle = g;
    c.fillRect(-R, R * 0.1, SIDE, R);
    [..."ATGC"].forEach((l, i) => {
      put(c, oneOf(l), (i - 1.5) * R * 0.33, R * 0.56, R * 0.62);
    });
  },
  bases(c, { all }) {
    all.forEach(([letter, says, is], i) => {
      const [x, y] = [((i % 2) - 0.5) * R * 0.84, Math.floor(i / 2) * R * 0.72 - R * 0.4];
      put(c, oneOf(letter), x, y - R * 0.13, R * 0.56);
      name(c, says, x, y + R * 0.13, 50);
      made(c, is, x, y + R * 0.28, 46);
    });
  },
  swap(c, { from, to }) {
    put(c, oneOf(from), -R * 0.5, 0, R * 1.5);
    put(c, oneOf(to), R * 0.5, 0, R * 1.5);
    // One goes and the other comes.
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, s);
      c.rotate(-Math.PI / 2);
      arrow(c, -R * 0.07, -R * 0.12, R * 0.12);
      c.restore();
    }
  },
  three(c, { letters, link }) {
    put(c, threeOf(letters), 0, -R * 0.48, R * 1.15);
    arrow(c, 0, -R * 0.18, R * 0.04);
    bead(c, 0, R * 0.25, R * 0.15, hueOfLink(link[0]));
    name(c, link[1], 0, R * 0.53, 58);
    made(c, link[2], 0, R * 0.74, 54);
  },
  chain(c) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.8);
    g.addColorStop(0, "rgba(93,255,142,.5)");
    g.addColorStop(1, "rgba(93,255,142,0)");
    c.fillStyle = g;
    c.fillRect(-R, -R, SIDE, SIDE);
    chain(c, null);
  },
  ring(c, { link }) {
    bead(c, 0, -R * 0.2, R * 0.36, hueOfLink(link[0]), LIGHTS.green);
    ring(c, 0, -R * 0.2, R * 0.4, link[0]);
    name(c, link[1], 0, R * 0.4, 62);
    made(c, link[2], 0, R * 0.62, 60);
  },
  more(c, { yellow, red }) {
    c.save();
    c.translate(0, -R * 0.06);
    c.save();
    c.scale(0.72, 0.72);
    chain(c, { at: 39, light: "#ffe14d" }, 0.72, R * 0.58);
    c.restore();
    c.save();
    c.lineCap = "round";
    c.shadowColor = "#ff5a4a";
    c.shadowBlur = R * 0.1;
    c.strokeStyle = "#ff6a58";
    coral(c, -R * 0.44, R * 0.5, R * 0.36, -0.05, R * 0.085);
    c.restore();
    name(c, yellow, R * 0.42, R * 0.68, 58, "#ffe14d");
    name(c, red, -R * 0.4, R * 0.68, 58, "#ff8a78");
    c.restore();
  },
  place(c) {
    c.strokeStyle = "#a9bdd6";
    c.lineWidth = R * 0.035;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-R * 0.86, R * 0.16);
    c.lineTo(R * 0.86, R * 0.16);
    c.stroke();
    [..."SYG"].forEach((l, k) => {
      const mid = k === 1;
      c.globalAlpha = mid ? 1 : 0.6;
      bead(
        c,
        (k - 1) * R * 0.58,
        R * 0.16,
        R * (mid ? 0.27 : 0.16),
        hueOfLink(l),
        mid ? LIGHTS.green : undefined,
      );
      c.globalAlpha = 1;
    });
    ring(c, 0, R * 0.16, R * 0.32, "Y");
    arrow(c, 0, -R * 0.56, -R * 0.24);
  },
  colours(c, { rows }) {
    rows.forEach(({ link, light, says }, i) => {
      const y = (THREE_ROWS[i] ?? 0) * R - R * 0.02;
      bead(c, R * 0.5, y, R * 0.155, hueOfLink(link[0]), LIGHTS[light]);
      ring(c, R * 0.5, y, R * 0.2, link[0]);
      name(c, link[1], -R * 0.05, y - R * 0.07, 52);
      made(c, link[2], -R * 0.05, y + R * 0.1, 46);
      name(c, says, -R * 0.64, y, 54, LIGHTS[light]);
    });
  },
  own(c, { paint }) {
    paint(c, R);
  },
  letters(c, { rows }) {
    rows.forEach(({ link, threes }, i) => {
      const y = [-0.5, -0.02, 0.44][i] ?? 0;
      const x = ([0.5, 0.58, 0.42][i] ?? 0.5) * R;
      bead(c, x, y * R - R * 0.07, R * 0.13, hueOfLink(link[0]));
      ring(c, x, y * R - R * 0.07, R * 0.17, link[0]);
      name(c, link[1], x, y * R + R * 0.15, 46);
      threes.forEach((t, k) => {
        put(c, threeOf(t), R * (threes.length > 1 ? 0.04 - k * 0.57 : -0.25), y * R - R * 0.02, R * 0.58);
      });
    });
  },
};
export function paintLesson(c: Draw, lesson: Lesson) {
  const g = c.createRadialGradient(R * 0.9, R * 0.75, 0, R, R, R);
  g.addColorStop(0, "#153f5e");
  g.addColorStop(1, "#050f22");
  c.fillStyle = g;
  c.fillRect(0, 0, SIDE, SIDE);
  c.save();
  c.translate(R, R);
  (PAINTS[lesson.id] as (c: Draw, l: Lesson) => void)(c, lesson);
  c.restore();
}

/** In a low picture the glass of the laboratory is too small to read on, so this one comes nearer, and turns to the camera. */
const NEAR = { at: new T.Vector3(-0.63, 4.28, 5.67), tilt: -0.221, large: 1.19 };

/** What is explained, on a glass of its own that lies over the one of the laboratory. */
export class Lessons {
  readonly group = new T.Group();
  readonly #calm: boolean;
  readonly #glass: RoundGlass;
  readonly #edge: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
  readonly #home: T.Vector3;
  /** Only the one that is seen and the one before it are kept. */
  #maps: T.Texture[] = [];
  #shown: Lesson | null = null;
  #much = 0;

  constructor(at: LabSpot, calm: boolean) {
    this.#calm = calm;
    this.#glass = new RoundGlass(at, calm);
    this.#home = this.#glass.mesh.position.clone().add(new T.Vector3(0, 0, 0.03));
    this.#glass.mesh.position.set(0, 0, 0);
    this.#glass.mesh.renderOrder = 11;
    const { radius } = this.#glass.mesh.geometry.parameters;
    this.#edge = new T.Mesh(
      new T.RingGeometry(radius * 0.985, radius * 1.045, 64),
      new T.MeshBasicMaterial({ color: "#b3d1f5", transparent: true, depthWrite: false }),
    );
    this.#edge.renderOrder = 12;
    this.group.add(this.#glass.mesh, this.#edge);
    this.group.visible = false;
  }
  /** It covers what is behind it. */
  get covers() {
    return this.#much > 0.98;
  }
  show(lesson: Lesson | null) {
    if (lesson === this.#shown) return;
    const had = this.#shown;
    this.#shown = lesson;
    if (!lesson) return;
    const side = lesson.id === "own" ? FINE : SIDE;
    const map = drawn(side, side, (c) => {
      c.scale(side / SIDE, side / SIDE);
      paintLesson(c, lesson);
    });
    map.generateMipmaps = false;
    map.minFilter = T.LinearFilter;
    this.#maps.push(map);
    this.#glass.show(map, null, !had);
    while (this.#maps.length > 2) this.#maps.shift()?.dispose();
  }
  step(dt: number, on: boolean, low: boolean) {
    const there = on && !!this.#shown;
    this.#much += ((there ? 1 : 0) - this.#much) * (this.#calm ? 1 : 1 - Math.exp(-dt * 8));
    this.group.visible = this.#much > 0.01;
    if (!this.group.visible) return;
    const { at, tilt, large } = NEAR;
    this.group.position.copy(low ? at : this.#home);
    this.group.rotation.x = low ? tilt : 0;
    // Where it comes nearer it grows on its way.
    this.group.scale.setScalar(low ? large * (0.8 + 0.2 * this.#much) : 1);
    this.#edge.visible = low;
    this.#edge.material.opacity = this.#much;
    this.#glass.step(dt, this.#much);
  }
  dispose() {
    this.#glass.dispose();
    this.#edge.geometry.dispose();
    this.#edge.material.dispose();
    for (const m of this.#maps) m.dispose();
  }
}
