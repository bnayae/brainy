import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Shot, Stage } from "../live";
import { Craft, INK, paintFace } from "./craft";
import { GROUNDS } from "./grounds";

/** In the west of the street: a rope between two posts, and lanterns on it. Each hangs where its number is. */
const LONG = 5.3;
const HIGH = 4;
/** How low the rope hangs in its middle. */
const SAG = 0.34;
/** A lantern: as wide and as high as its glass, and how large all of it is. */
const [ROUND, GLASS, BIG] = [0.4, 0.84, 0.84];
/** From the ring that it hangs on to the middle of its glass. */
const DROP = (GLASS / 2 + 0.43) * BIG;
const HUES = { half: "#ffc45a", first: "#ff9ac4", mine: "#7fd6c8", point: "#a9b6ff" } as const;
export type Hue = keyof typeof HUES;
export const hueOfLantern = (hue: Hue) => HUES[hue];
/** Seconds until it hangs, how long one sees it in the wrong place, and until it slid to its own. */
const HANGS = 0.55;
const WAITS = 0.45;
const SLIDES = 0.8;

const xAt = (f: number) => (f - 0.5) * LONG;
const yAt = (f: number) => HIGH - SAG * Math.sin(f * Math.PI);
const ease = (k: number) => {
  const v = Math.min(1, Math.max(0, k));
  return v * v * (3 - 2 * v);
};

/** What hangs there. `f`: where on the rope, from 0 to 1. */
export interface Hung {
  text: string;
  f: number;
  hue: Hue;
}
export interface RopeLook {
  /** What is written at the end of the rope. */
  most: number;
  hung: readonly Hung[];
  mine: Hung;
  /** Where one hung it: it goes there, and when that isn't its place, it slides to where it is. Null: it is in the hand. */
  to: number | null;
}

/** One of them: its glass and its iron in one shape, and its number with the light around it. */
class Lantern {
  readonly mesh: T.Mesh<T.BufferGeometry, T.Material>;
  readonly #word: { mesh: T.Mesh; say(text: string, color?: string): void };
  /** The middle of its glass. */
  readonly middle = new T.Vector3();
  #grows = 1;
  constructor(craft: Craft, shape: T.BufferGeometry, paint: T.Material) {
    this.mesh = craft.add(new T.Mesh(shape, paint));
    this.#word = craft.label(4, BIG * 0.92);
    craft.add(this.#word.mesh);
  }
  /** Another number, or the same one. A new one grows out of nothing. */
  say(text: string, paint: T.Material, calm: boolean) {
    if (text === this.mesh.name) return;
    this.mesh.name = text;
    this.mesh.material = paint;
    this.#word.say(text);
    this.#grows = calm ? 1 : 0;
  }
  /** The ring is there. `turn`: how it swings. */
  put(x: number, y: number, z: number, turn: number, dt: number) {
    this.#grows = Math.min(1, this.#grows + dt * 3.2);
    const k = ease(this.#grows);
    this.mesh.visible = true;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(0, 0, turn);
    this.mesh.scale.setScalar(Math.max(0.001, k));
    this.middle.set(x + Math.sin(turn) * DROP, y - Math.cos(turn) * DROP * k, z);
    this.#word.mesh.position.copy(this.middle).setZ(z + 0.42);
  }
  hide() {
    this.mesh.visible = false;
    this.mesh.name = "";
    this.#word.say("");
  }
}

export class Lanterns {
  readonly craft: Craft;
  readonly #calm: boolean;
  readonly #paints: Record<Hue, T.Material>;
  /** The light around each of them. */
  readonly #halos: T.InstancedMesh;
  readonly #all: readonly Lantern[];
  readonly #mine: Lantern;
  readonly #ends: { say(text: string): void }[] = [];
  /** Where it was hung and doesn't belong, and the way that it slides. */
  readonly #ghost;
  readonly #way: T.Group;
  #look: RopeLook | null = null;
  #was = "";
  /** Seconds since it left the hand, and where it was then. */
  #gone = 0;
  readonly #left = new T.Vector3();
  #time = 0;

  constructor(stage: Stage) {
    const craft = new Craft(stage, ...GROUNDS.lanterns);
    this.craft = craft;
    this.#calm = stage.calm;
    craft.add(craft.mesh(posts(), craft.painted(256, 256, wood)));
    for (const e of [0, 1]) {
      craft.solid(xAt(e), 0, 0.5, 0.5);
      const end = craft.label(1, 0.95);
      // On the post and not over it: up there are the points at the sides of the page.
      craft.add(end.mesh, xAt(e), 1.75, 0.2);
      this.#ends.push(end);
    }
    const shape = craft.own(lantern());
    const paint = (hue: string) => {
      const map = craft.own(new T.CanvasTexture(glass(hue)));
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      return craft.plain("#ffffff", 1, { map, side: T.DoubleSide });
    };
    this.#paints = {
      half: paint(HUES.half),
      first: paint(HUES.first),
      mine: paint(HUES.mine),
      point: paint(HUES.point),
    };
    const made = () => new Lantern(craft, shape, this.#paints.half);
    this.#all = [made(), made()];
    this.#mine = made();
    const light = craft.own(new T.CanvasTexture(halo()));
    this.#halos = craft.own(
      new T.InstancedMesh(
        craft.own(new T.PlaneGeometry(2.1 * BIG, 2.1 * BIG)),
        craft.plain("#ffffff", 0.99, { map: light, blending: T.AdditiveBlending }),
        3,
      ),
    );
    this.#halos.frustumCulled = false;
    craft.add(this.#halos);
    this.#ghost = craft.dashes("#ff6a5a", 0.055);
    // What is broken around it stands upright, as the lantern did.
    this.#ghost.mesh.rotation.x = Math.PI / 2;
    this.#way = new T.Group();
    craft.group.add(this.#way);
  }
  show(look: RopeLook) {
    const key = JSON.stringify(look);
    if (key === this.#was) return;
    this.#was = key;
    const before = this.#look;
    this.#look = look;
    this.#ends[0]?.say("0");
    this.#ends[1]?.say(`${look.most}`);
    this.#all.forEach((l, i) => {
      const h = look.hung[i];
      if (h) l.say(h.text, this.#paints[h.hue], this.#calm);
      else l.hide();
    });
    if (look.to !== null && (before?.to !== look.to || before.mine.text !== look.mine.text)) {
      // Whatever already hangs at its place stays there.
      const hangs = before?.mine.text === look.mine.text && before.to !== null && look.to === look.mine.f;
      this.#gone = hangs || this.#calm ? 99 : 0;
      this.#left.copy(this.#mine.mesh.position);
    }
    const wrong = look.to !== null && look.to !== look.mine.f;
    this.#ghost.around(
      wrong && look.to !== null ? [{ y: 0, at: around(xAt(look.to), yAt(look.to) - DROP) }] : [],
    );
    for (const o of [...this.#way.children]) this.#way.remove(o);
    if (wrong && look.to !== null) {
      const [a, b] = [look.to, look.mine.f];
      const way = this.craft.beam(
        [
          [xAt(a), yAt(a) + 0.25, 0],
          [xAt((a + b) / 2), HIGH + 0.72, 0],
          [xAt(b), yAt(b) + 0.3, 0],
        ],
        "#ffb0a2",
        0.026,
      );
      this.#way.add(way);
    }
  }
  /** `hand`: the hand that holds it, in the street, or null when nobody is there. */
  step(dt: number, cam: T.Camera, on: boolean, hand: T.Vector3 | null) {
    const { craft } = this;
    const look = this.#look;
    this.#time += dt;
    this.#gone += dt;
    const swing = (i: number) => (this.#calm ? 0 : Math.sin(this.#time * 1.1 + i * 1.9) * 0.035);
    look?.hung.forEach(({ f }, i) => void this.#all[i]?.put(xAt(f), yAt(f), 0, swing(i), dt));
    if (look) {
      const mine = this.#mine;
      if (look.to === null) {
        if (hand && on) {
          mine.say(look.mine.text, this.#paints[look.mine.hue], this.#calm);
          const p = craft.group.worldToLocal(v.copy(hand));
          mine.put(p.x, p.y, p.z, swing(3) * 1.6, dt);
        } else mine.hide();
      } else {
        mine.say(look.mine.text, this.#paints[look.mine.hue], true);
        const k = ease(this.#gone / HANGS);
        const slid = ease((this.#gone - HANGS - WAITS) / SLIDES);
        const f = look.to + (look.mine.f - look.to) * slid;
        const { x, y, z } = this.#left;
        mine.put(
          x + (xAt(f) - x) * k,
          y + (yAt(f) - y) * k + Math.sin(k * Math.PI) * 0.5,
          z * (1 - k),
          // It leans back from where it slides to.
          swing(3) + Math.sin(slid * Math.PI) * 0.25 * Math.sign(look.to - look.mine.f),
          dt,
        );
        this.#way.visible = this.#gone > HANGS + WAITS * 0.5;
        this.#ghost.mesh.visible = look.to !== look.mine.f && this.#gone > HANGS + WAITS;
      }
    }
    // Each light looks at the camera, a little behind its lantern.
    turned.copy(craft.group.quaternion).invert().multiply(cam.quaternion);
    [...this.#all, this.#mine].forEach(({ middle, mesh }, i) => {
      at.copy(middle);
      at.z -= 0.35;
      this.#halos.setMatrixAt(i, m.compose(at, turned, size.setScalar(mesh.visible ? mesh.scale.x : 0)));
    });
    this.#halos.instanceMatrix.needsUpdate = true;
    craft.step(dt, cam, on);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 5.5, 10.6], [0, 2, 0.3], 66)
      : this.craft.shot([0, 4.6, 9.4], [0, 2, 0.2], 48);
  }
  dispose() {
    this.craft.dispose();
  }
}
const [v, at, size] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
const turned = new T.Quaternion();
const m = new T.Matrix4();

/** Around where a lantern would hang, as it is seen from before it. What is drawn lies, and is stood up. */
function around(x: number, y: number): [x: number, z: number][] {
  const [w, h] = [0.33, 0.46];
  return [
    [x - w, -y - h],
    [x + w, -y - h],
    [x + w, -y + h],
    [x - w, -y + h],
  ];
}
/** A part of a painting, from 0 to 1, for a shape that was made with a painting of its own. */
function patch(g: T.BufferGeometry, [x, y, w, h]: readonly [number, number, number, number]) {
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x + uv.getX(i) * w, 1 - (y + (1 - uv.getY(i)) * h));
  return g;
}
/** The two posts with their feet and their balls, and the rope between them, in one shape. */
function posts() {
  const all: T.BufferGeometry[] = [];
  for (const e of [0, 1]) {
    const [x, high] = [xAt(e), HIGH + 0.1];
    all.push(
      patch(new T.CylinderGeometry(0.065, 0.085, high, 24, 1, true), [0, 0, 0.25, 1]).translate(
        x,
        high / 2,
        0,
      ),
      patch(new T.CylinderGeometry(0.28, 0.34, 0.2, 32), [0.27, 0.02, 0.46, 0.46]).translate(x, 0.1, 0),
      patch(new T.SphereGeometry(0.12, 24, 16), [0.77, 0.02, 0.2, 0.46]).translate(x, HIGH + 0.16, 0),
    );
  }
  const line = new T.CatmullRomCurve3(
    Array.from({ length: 21 }, (_, i) => new T.Vector3(xAt(i / 20), yAt(i / 20), 0)),
  );
  all.push(patch(new T.TubeGeometry(line, 60, 0.028, 8), [0.3, 0.55, 0.4, 0.4]));
  return mergeGeometries(all) as T.BufferGeometry;
}
function wood(c: CanvasRenderingContext2D, w: number, h: number) {
  const face = (x: number, y: number, a: number, b: number, color: string, seed: number, line = 4) => {
    c.save();
    c.translate(x * w, y * h);
    c.beginPath();
    c.rect(0, 0, a * w, b * h);
    c.clip();
    paintFace(c, a * w, b * h, color, seed, line);
    c.restore();
  };
  face(0, 0, 0.25, 1, "#54404f", 2, 1);
  face(0.25, 0, 0.5, 0.5, "#d6cfc3", 3);
  c.fillStyle = "#c8a040";
  c.fillRect(0.75 * w, 0, 0.25 * w, 0.5 * h);
  c.fillStyle = "#4a3644";
  c.fillRect(0.25 * w, 0.5 * h, 0.75 * w, 0.5 * h);
}

/** How much of its painting is glass. The iron is under it. */
const PANES = 0.875;
/** A lantern that hangs on its ring, and the ring is at 0. Six panes, a lid, and iron above and below. */
function lantern() {
  const iron = (g: T.BufferGeometry, lid = false) => {
    const uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, lid ? 0.75 : 0.25, (1 - PANES) / 2);
    return g;
  };
  const [r, h] = [ROUND, GLASS];
  const turned = Math.PI / 6;
  const top = -(h / 2 + 0.43);
  const at = (g: T.BufferGeometry, y: number) => g.rotateY(turned).translate(0, top + y, 0);
  return (
    mergeGeometries([
      at(patch(new T.CylinderGeometry(r, r * 0.74, h, 6, 1, true), [0, 0, 1, PANES]), 0),
      at(iron(new T.CylinderGeometry(0.13, r * 1.2, 0.26, 6), true), h / 2 + 0.13),
      at(iron(new T.CylinderGeometry(r * 1.24, r * 1.24, 0.05, 6)), h / 2),
      at(iron(new T.CylinderGeometry(r * 0.84, r * 0.7, 0.09, 6)), -h / 2 - 0.04),
      at(iron(new T.TorusGeometry(0.09, 0.022, 8, 20)), h / 2 + 0.34),
    ]) as T.BufferGeometry
  ).scale(BIG, BIG, BIG);
}
/** Its glass with the light inside, in six panes, and two kinds of iron under them. */
function glass(hue: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 292;
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  const H = Math.round(canvas.height * PANES);
  for (let i = 0; i < 6; i++) {
    const x = i * 128;
    const q = c.createRadialGradient(x + 64, H * 0.56, 4, x + 64, H * 0.56, 150);
    q.addColorStop(0, "#fffdf0");
    q.addColorStop(0.3, hue);
    q.addColorStop(0.75, hue);
    q.addColorStop(1, "#a8656a");
    c.fillStyle = q;
    c.fillRect(x, 0, 128, H);
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.strokeRect(x, 0, 128, H);
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x, H * 0.2);
    c.lineTo(x + 128, H * 0.2);
    c.stroke();
  }
  c.fillStyle = "#3d2a38";
  c.fillRect(0, H, 384, canvas.height - H);
  c.fillStyle = "#5a4152";
  c.fillRect(384, H, 384, canvas.height - H);
  return canvas;
}
function halo() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  const q = c.createRadialGradient(64, 64, 6, 64, 64, 64);
  q.addColorStop(0, "rgb(255 236 190 / 0.75)");
  q.addColorStop(1, "rgb(255 210 140 / 0)");
  c.fillStyle = q;
  c.fillRect(0, 0, 128, 128);
  return canvas;
}
/** Two of them as bars, one over the other, in a circle on the ground: so many parts, and so many of them are lit. */
export const barsInCircle =
  (two: readonly { n: number; of: number; hue: Hue }[], most: number) =>
  (c: CanvasRenderingContext2D, w: number) => {
    const [wide, high] = [w * 0.62, w * 0.15];
    two.forEach(({ n, of, hue }, i) => {
      const [x, y] = [(w - wide) / 2, w * (0.44 + i * 0.22)];
      const part = wide / most / of;
      for (let j = 0; j < of * most; j++) {
        c.fillStyle = j < n ? HUES[hue] : "rgb(255 250 240 / 0.22)";
        c.fillRect(x + j * part, y, part, high);
        c.strokeStyle = "#fffaf0";
        c.lineWidth = w * 0.013;
        c.strokeRect(x + j * part, y, part, high);
      }
      // Where one whole is over.
      if (most > 1) {
        c.lineWidth = w * 0.03;
        c.beginPath();
        c.moveTo(x + wide / most, y - high * 0.12);
        c.lineTo(x + wide / most, y + high * 1.12);
        c.stroke();
      }
    });
  };
