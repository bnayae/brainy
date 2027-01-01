import * as T from "three";
import type { Shot, Stage } from "../live";
import { sign } from "./paint";
import type { Takes } from "./play";
import { bright, drawn, flat, Many, type Stand } from "./things";

/** The four halves of a step: their light, their own colour and their shade, whether they are long, and how many teeth. */
export const KIND = {
  A: ["#e2796a", "#a93a34", "#4f1718", true, 2],
  T: ["#ffe391", "#c08a2a", "#6d4611", false, 2],
  G: ["#7fcfa0", "#2f7f5a", "#123c2c", true, 3],
  C: ["#86b6f2", "#2f5faf", "#14294f", false, 3],
} as const;
export type Letter = keyof typeof KIND;
const LETTERS = ["A", "T", "G", "C"] as const;
const SIDES = [-1, 1] as const;
export const INK = "#0e1726";
/** The rings of the tower, where its strands are of the same stuff. */
const RING = ["#f4f9ff", "#a9bcd8", "#55698f"] as const;

/** The flat ladder at the foot of the tower. */
const Z = -19.2;
const TOP = 5.25;
const LOW = 0.45;
/** From the middle to a strand, and how high a step is. */
const WIDE = 3.45;
const HIGH = 0.8;
/** Two ladders side by side are as high, and narrow, so everything in them is smaller. */
const NARROW = 1.42;
const SMALL = 0.66;
const BESIDE = 2.05;
const MOST = 10;
/** A long half goes so far towards the other strand, and the teeth of a short one go so far into it, in its heights. */
const FAR = 0.57;
const TOOTH = 0.56;
/** The rings stand out from a half, so a picture of it is so much higher than the half itself. */
const ROOM = 1.3;
/** How long a half is on its way to its step, and how long the light of a joint lasts. */
const COMES = 0.6;
const FLASH = 0.5;
/** Where the circles are, for four and for three of them. */
export const FOUR = [-2.18, -0.73, 0.73, 2.18].map((x) => [x, -11.9] as const);
export const THREE = [-2, 0, 2].map((x) => [x, -11.9] as const);

/** The tower opens at its foot, so it is drawn here without what was there. */
export const gardenTakes: Takes = { "dna-tower": () => true };

/** How far a half goes from its strand, without its teeth. `wide`: from strand to strand. */
const reach = (letter: Letter, wide: number) => wide * (KIND[letter][3] ? FAR : 1 - FAR);
/** A round tube, lit from above. */
export function tube(
  c: CanvasRenderingContext2D,
  h: number,
  [light, own, dark]: readonly [string, string, string],
) {
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
  for (const [k, hue] of [
    [0, own],
    [0.16, light],
    [0.3, light],
    [0.46, own],
    [0.72, own],
    [1, dark],
  ] as const)
    g.addColorStop(k, hue);
  return g;
}
/**
 * The seam between two halves, from top to bottom: round teeth that go `way` from `x`. Those of a short half are a
 * little smaller than the gaps of a long one, so that light goes between them.
 */
export function seam(
  c: CanvasRenderingContext2D,
  teeth: number,
  x: number,
  h: number,
  way: 1 | -1,
  more: number,
) {
  const each = h / teeth;
  const r = each * 0.29 + more;
  const long = h * TOOTH;
  const q = (each / 2 - r) * 0.8;
  for (let i = 0; i < teeth; i++) {
    const y = -h / 2 + (i + 0.5) * each;
    c.lineTo(x, y - r - q);
    c.quadraticCurveTo(x, y - r, x + way * q, y - r);
    c.lineTo(x + way * (long - r), y - r);
    c.arc(x + way * (long - r), y, r, -Math.PI / 2, Math.PI / 2, way < 0);
    c.lineTo(x + way * q, y + r);
    c.quadraticCurveTo(x, y + r, x, y + r + q);
  }
}
/**
 * Draws a half from its strand, at 0, towards the other one. `wide`: from strand to strand. `turned`: it comes from the
 * right, and its letter is read all the same.
 */
export function half(c: CanvasRenderingContext2D, letter: Letter, wide: number, h: number, turned = false) {
  const [light, own, dark, long, teeth] = KIND[letter];
  const far = reach(letter, wide);
  c.save();
  if (turned) c.scale(-1, 1);
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.beginPath();
  c.moveTo(0, -h / 2);
  c.lineTo(far - 0.02 * h, -h / 2);
  seam(c, teeth, far - 0.02 * h, h, long ? -1 : 1, (long ? 0.018 : -0.018) * h);
  c.lineTo(far - 0.02 * h, h / 2);
  c.lineTo(0, h / 2);
  c.closePath();
  c.fillStyle = tube(c, h, [light, own, dark]);
  c.fill();
  c.lineWidth = h * 0.045;
  c.stroke();
  const ring = h * 0.2;
  const at = far - h * (long ? TOOTH + 0.32 : 0.34);
  c.beginPath();
  c.roundRect(at - ring / 2, -h * 0.58, ring, h * 1.16, ring * 0.45);
  c.fillStyle = tube(c, h * 1.16, RING);
  c.fill();
  c.stroke();
  // In the middle of what is seen between the strand and the ring. In a long one a little nearer to the ring, so that
  // the strand doesn't hide it when the half stands out.
  const [from, to] = [Math.min(h * 0.5, at * 0.3), at - ring / 2];
  c.translate(from + (to - from) * (long && wide > h * 5 ? 0.58 : 0.5), h * 0.04);
  if (turned) c.scale(-1, 1);
  c.font = `800 ${h * 0.72}px ${sign.font}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = sign.text;
  c.shadowColor = "rgba(6,10,20,.9)";
  for (const soft of [0.2, 0.1, 0.05]) {
    c.shadowBlur = h * soft;
    c.fillText(letter, 0, 0);
  }
  c.restore();
}
/** One half in a circle, or a whole side from top to bottom, as they will lie in the ladder. */
export const picture =
  (letters: readonly Letter[]) =>
  (c: CanvasRenderingContext2D, size: number): void => {
    const n = letters.length;
    const k = size / 400;
    const [h, each] = n > 1 ? [76, 90] : [160, 0];
    const wide = n > 1 ? 450 : 500;
    letters.forEach((letter, i) => {
      const far = reach(letter, wide) + (KIND[letter][3] ? 0 : h * TOOTH);
      c.save();
      // In the near part of the circle, so that whoever stands there doesn't hide it.
      c.translate((200 + far / 2) * k, ((n > 1 ? 138 : 226) + i * each) * k);
      c.scale(k, k);
      half(c, letter, wide, h, true);
      c.restore();
    });
  };

/** What a ladder shows: its steps from the top, each with its left and its right half, where there is one. */
export type Steps = readonly (readonly [Letter | null, Letter | null])[];

/** What every ladder is made with. */
interface Made {
  strand: T.Texture;
  /** The light in a closed joint, for two teeth and for three. */
  seams: readonly [T.Texture, T.Texture];
  flash: T.Texture;
}

/** One ladder: two strands, and as many halves of each kind as there can be. */
class Ladder {
  readonly group = new T.Group();
  /**
   * All the halves are one thing to draw, and each kind has its own piece of them, from this one on. By letter, and by the
   * side they are on: on the right they are turned, and their letter isn't.
   */
  readonly #kinds = new Map<string, number>();
  readonly #halves: Many;
  readonly #strands: Many;
  readonly #seams: readonly [Many, Many];
  readonly #flash: Many;
  readonly #wide: number;
  readonly #tall: number;
  readonly #paint: T.Texture;
  /** Which one is which step: by side and step. */
  #at = new Map<string, { kind: string; i: number }>();
  /** Joints that were closed already, and what is still to come. */
  #closed = new Set<number>();
  #soon: { after: number; go: () => void }[] = [];

  constructor(stage: Stage, wide: number, tall: number, { strand, seams, flash }: Made) {
    this.#wide = wide;
    this.#tall = tall;
    // As wide as a long half, and a short one with its teeth.
    const box = wide * 2 * FAR + 0.06;
    const high = tall * ROOM;
    const px = 112 / high;
    this.#paint = drawn(Math.ceil(box * px) * 2, 448, (c, w) => {
      LETTERS.forEach((letter, row) => {
        for (const side of SIDES) {
          c.save();
          c.translate(side < 0 ? 0 : w, (row + 0.5) * 112);
          half(c, letter, wide * 2 * px, tall * px, side > 0);
          c.restore();
        }
      });
    });
    // Of each one: to which side of its place it lies, and where its picture is in the painting.
    const most = LETTERS.length * SIDES.length * MOST;
    const own = new T.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    LETTERS.forEach((letter, row) => {
      for (const side of SIDES) {
        const first = this.#kinds.size * MOST;
        this.#kinds.set(`${side}${letter}`, first);
        for (let i = 0; i < MOST; i++)
          own.setXYZ(first + i, (-side * box) / 2, side < 0 ? 0 : 0.5, (3 - row) / 4);
      }
    });
    const shape = flat(box, high).setAttribute("own", own);
    const uv = shape.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 4);
    // As far as one reaches on either side.
    shape.boundingBox = new T.Box3(new T.Vector3(-box, -high / 2, 0), new T.Vector3(box, high / 2, 0));
    shape.boundingSphere = shape.boundingBox.getBoundingSphere(new T.Sphere());
    const look = bright(this.#paint);
    look.vertexShader = look.vertexShader
      .replace("void main(){vU=uv;", "attribute vec3 own;void main(){vU=uv+own.yz;")
      .replace("vec4(position,1.)", "vec4(position+vec3(own.x,0.,0.),1.)");
    this.#halves = new Many(stage, shape, look, most);
    this.#halves.mesh.renderOrder = 7;
    this.#strands = new Many(
      stage,
      flat(tall * 1.06 - (HIGH - tall) * 1.2, TOP - LOW + 0.56),
      bright(strand),
      2,
    );
    this.#strands.mesh.renderOrder = 8;
    const light = (map: T.Texture) => new Many(stage, flat(tall * 1.5, tall * 1.5), bright(map), MOST);
    this.#seams = [light(seams[0]), light(seams[1])];
    this.#flash = new Many(stage, flat(2.6, 2.1), bright(flash), MOST);
    for (const m of this.#seams) m.mesh.renderOrder = 9;
    this.#flash.mesh.renderOrder = 10;
    this.group.add(...this.#all.map((m) => m.mesh));
  }
  get #all() {
    return [this.#strands, this.#halves, ...this.#seams, this.#flash];
  }
  /** `x`: where its middle is. Null: it isn't there. */
  show(x: number | null, steps: Steps, lone: boolean) {
    const y = (TOP + LOW) / 2;
    this.#soon = [];
    for (const i of [0, 1])
      this.#strands.send(
        i,
        x === null || (i && lone) ? null : { x: x + (i ? 1 : -1) * this.#wide, y, z: Z + 0.02 },
        { long: 0.4 },
      );
    const old = this.#at;
    const next = new Map<string, { kind: string; i: number }>();
    const free = new Map(
      [...this.#kinds].map(([k, first]) => [k, new Set(Array.from({ length: MOST }, (_, i) => first + i))]),
    );
    const all: { key: string; kind: string; to: Stand }[] = [];
    steps.forEach((step, row) => {
      SIDES.forEach((side, i) => {
        const letter = step[i];
        if (x === null || !letter) return;
        const to = { x: x + side * this.#wide, y: this.#high(row, steps.length), z: Z };
        all.push({ key: `${side}/${row}`, kind: `${side}${letter}`, to });
      });
    });
    // What is there already stays the one that it was.
    for (const { key, kind } of all) {
      const was = old.get(key);
      if (was?.kind !== kind) continue;
      next.set(key, was);
      free.get(kind)?.delete(was.i);
    }
    for (const { key, kind, to } of all) {
      let mine = next.get(key);
      if (!mine) {
        const i = free.get(kind)?.values().next().value ?? 0;
        free.get(kind)?.delete(i);
        mine = { kind, i };
        next.set(key, mine);
        this.#halves.put(i, this.#from);
      }
      this.#halves.send(mine.i, to, { long: COMES, high: 0.2 });
    }
    for (const rest of free.values()) for (const i of rest) this.#halves.send(i, null, { long: 0.25 });
    this.#at = next;
    this.#join(x, steps);
  }
  /** Light goes through a joint that closes, and stays in it. */
  #join(x: number | null, steps: Steps) {
    const was = this.#closed;
    this.#closed = new Set();
    for (let row = 0; row < MOST; row++) {
      const [a, b] = steps[row] ?? [null, null];
      const [p, q] = [a && KIND[a], b && KIND[b]];
      const fits = x !== null && p && q && p[3] !== q[3] && p[4] === q[4];
      if (!fits || !a) {
        for (const m of [...this.#seams, this.#flash]) m.send(row, null, { long: 0.1 });
        continue;
      }
      this.#closed.add(row);
      // The teeth go from the short half into the long one.
      const at = {
        x: x - this.#wide + reach(a, this.#wide * 2),
        y: this.#high(row, steps.length),
        z: Z + 0.01,
      };
      const middle = { ...at, x: at.x + (p[3] ? -1 : 1) * (TOOTH / 2) * this.#tall };
      const old = was.has(row);
      this.#seams.forEach((m, i) => {
        const mine = p[4] === i + 2;
        m.send(row, mine ? { ...middle, turn: p[3] ? Math.PI : 0 } : null, {
          after: old ? 0 : COMES,
          long: 0.12,
        });
      });
      if (old) continue;
      this.#soon.push(
        {
          after: COMES,
          go: () => this.#flash.send(row, { ...middle, z: Z + 0.06 }, { long: FLASH * 0.3 }),
        },
        { after: COMES + FLASH * 0.4, go: () => this.#flash.send(row, null, { long: FLASH }) },
      );
    }
  }
  /** Where a new half comes from: the hands of the player. */
  #from: Stand = { x: 0, y: 1.2, z: -12.5, size: 0.3 };
  from(x: number) {
    this.#from = { x, y: 1.2, z: -12.6, size: 0.3 };
  }
  #high(row: number, many: number) {
    return TOP - ((row + 0.5) * (TOP - LOW)) / many;
  }
  /** Where a step is. */
  gap(row: number, many: number): Stand {
    return { x: 0, y: this.#high(row, many), z: Z - 0.02 };
  }
  /** A half that doesn't fit comes as far as the other one, and goes back a little. */
  aside(row: number, much: number) {
    const it = this.#at.get(`1/${row}`);
    const halves = this.#halves;
    if (!it) return;
    const to = { ...halves.goal(it.i) };
    halves.send(it.i, { ...to, x: to.x + much * 0.7 }, { long: COMES, high: 0.2 });
    this.#soon.push({
      after: COMES + 0.05,
      go: () => halves.send(it.i, { ...to, x: to.x + much }, { long: 0.3 }),
    });
  }
  step(dt: number) {
    const now = this.#soon;
    for (const s of now) s.after -= dt;
    this.#soon = now.filter((s) => s.after > 0);
    for (const s of now) if (s.after <= 0) s.go();
    for (const m of this.#all) m.step(dt);
  }
  dispose() {
    for (const m of this.#all) m.dispose();
    this.#paint.dispose();
  }
}

/** What is seen at the foot of the tower. */
export interface Shown {
  steps: Steps;
  /** The same ladder as it was before. */
  before: Steps | null;
  /** There is no second strand. */
  lone: boolean;
  /** The step that waits for a half, or -1. */
  waits: number;
  /**
   * Steps whose halves don't close. They stay apart, without the light of a joint and with an ember between them. A half
   * never takes another colour: by its colour one knows which one it is.
   */
  off: readonly number[];
  /** The step that is meant, in both ladders: a line goes around it. Or -1. */
  meant: number;
}

/** The foot of the tower of the living garden, opened into a ladder. */
export class Foot {
  readonly group = new T.Group();
  readonly glows = new T.Group();
  readonly #tower: Many;
  readonly #stems: Many;
  readonly #caps: Many;
  readonly #ladder: Ladder;
  readonly #now: Ladder;
  readonly #then: Ladder;
  readonly #gap: Many;
  /** An ember in a step that doesn't close, and a line around the one that is meant. */
  readonly #open: Many;
  readonly #meant: Many;
  readonly #maps: T.Texture[];
  readonly #calm: boolean;
  #time = 0;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    // Its strands end where the flat ladder begins. The floor it stands on and its ring stay.
    this.#tower = Many.of(stage, "dna-tower", 1, (low, high, triangles) => {
      const out = Math.hypot(low.x + high.x, low.z + high.z) / 2;
      return low.y > (out > 2.8 ? 4.55 : 5.3) || high.y < 0.5 || triangles === 188;
    });
    this.#tower.put(0, { x: 0, y: 0, z: -19.4 });
    const strand = drawn(112, 720, (c, w, h) => {
      const [x, r] = [w / 2, w * 0.44];
      const g = c.createLinearGradient(x - r, 0, x + r, 0);
      for (const [k, hue] of [
        [0, "#4b628f"],
        [0.28, "#dcebfb"],
        [0.5, "#b5cbe8"],
        [0.8, "#7f97c0"],
        [1, "#3c5079"],
      ] as const)
        g.addColorStop(k, hue);
      c.fillStyle = g;
      c.lineWidth = 5;
      c.strokeStyle = INK;
      c.save();
      c.beginPath();
      c.roundRect(x - r, 4, 2 * r, h - 8, r * 0.7);
      c.fill();
      c.stroke();
      c.clip();
      c.lineWidth = 3;
      c.strokeStyle = "rgba(20,34,60,.6)";
      for (let y = 52; y < h - 40; y += 58) {
        c.beginPath();
        c.moveTo(x - r, y);
        c.quadraticCurveTo(x, y + 20, x + r, y);
        c.stroke();
      }
      c.restore();
    });
    /** A joint of its own height, with room around it for its light. */
    const light = (teeth: 2 | 3) =>
      drawn(144, 144, (c, w) => {
        const h = w / 1.5;
        c.translate(w / 2, w / 2);
        c.beginPath();
        c.rect(-w / 2, -h / 2 + 3, w, h - 6);
        c.clip();
        c.beginPath();
        c.moveTo((-h * TOOTH) / 2, -h / 2);
        seam(c, teeth, (-h * TOOTH) / 2, h, 1, 0);
        c.lineTo((-h * TOOTH) / 2, h / 2);
        c.lineJoin = "round";
        c.shadowColor = "#8feaff";
        for (const [wide, soft] of [
          [8, 24],
          [6, 13],
          [4.2, 6],
          [3.6, 0],
        ] as const) {
          c.lineWidth = wide;
          c.shadowBlur = soft;
          c.strokeStyle = soft ? "rgba(180,243,255,.85)" : "#ffffff";
          c.stroke();
        }
      });
    const soft = (hue: string) => (c: CanvasRenderingContext2D, w: number, h: number) => {
      c.scale(w / 2, h / 2);
      const g = c.createRadialGradient(1, 1, 0, 1, 1, 1);
      for (const [k, much] of [
        [0, 1],
        [0.25, 0.7],
        [0.6, 0.2],
        [1, 0],
      ] as const)
        g.addColorStop(k, `rgba(${hue},${much})`);
      c.fillStyle = g;
      c.fillRect(0, 0, 2, 2);
    };
    const flash = drawn(128, 128, soft("214,248,255"));
    const ember = drawn(128, 128, soft("255,92,56"));
    const gap = drawn(480, 120, (c, w, h) => {
      const g = c.createLinearGradient(w * 0.5, 0, w, 0);
      g.addColorStop(0, "rgba(214,248,255,0)");
      g.addColorStop(0.3, "rgba(214,248,255,.7)");
      g.addColorStop(0.92, "rgba(214,248,255,.7)");
      g.addColorStop(1, "rgba(214,248,255,0)");
      c.filter = "blur(7px)";
      c.fillStyle = g;
      c.fillRect(w * 0.5, 20, w * 0.5, h - 40);
    });
    const gold = drawn(280, 70, (c, w, h) => {
      c.strokeStyle = c.shadowColor = "#ffc24a";
      c.shadowBlur = 9;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(10, 10, w - 20, h - 20, 16);
      c.stroke();
    });
    const made: Made = { strand, seams: [light(2), light(3)], flash };
    this.#maps = [strand, ...made.seams, flash, ember, gap, gold];
    this.#open = new Many(stage, flat(2.3, 1.5), bright(ember), MOST);
    this.#meant = new Many(stage, flat(NARROW * 2 + 0.66, 0.98), bright(gold), 2);
    this.#open.mesh.renderOrder = 6;
    this.#meant.mesh.renderOrder = 9;
    this.#ladder = new Ladder(stage, WIDE, HIGH, made);
    this.#now = new Ladder(stage, NARROW, SMALL, made);
    this.#then = new Ladder(stage, NARROW, SMALL, made);
    this.#gap = new Many(stage, flat(WIDE * 2, HIGH), bright(gap), 1);
    this.#gap.mesh.renderOrder = 6;
    // Two small mushrooms beside the way, whose caps tell when something in the ladder has changed.
    this.#stems = Many.of(stage, "mushroom-3", 2, (low) => low.y < 2.2);
    this.#caps = Many.of(stage, "mushroom-3", 2, (low) => low.y >= 2.2);
    for (const m of [this.#stems, this.#caps]) {
      m.put(0, { x: -3.15, y: 0, z: -13.3, turn: 5, size: 0.34 });
      m.put(1, { x: 3.3, y: 0, z: -13.6, turn: 1, size: 0.38 });
    }
    this.group.add(this.#tower.mesh, this.#stems.mesh, this.#caps.mesh);
    this.glows.add(this.#ladder.group, this.#now.group, this.#then.group, this.#gap.mesh);
    this.glows.add(this.#open.mesh, this.#meant.mesh);
  }
  /** `hand`: where the player stands, and so where a half comes from. */
  show({ steps, before, lone, waits, off, meant }: Shown, hand: number) {
    for (const l of [this.#ladder, this.#now, this.#then]) l.from(hand);
    this.#ladder.show(before ? null : 0, before ? [] : steps, lone);
    this.#now.show(before ? -BESIDE : null, before ? steps : [], false);
    this.#then.show(before ? BESIDE : null, before ?? [], false);
    const many = steps.length;
    for (let i = 0; i < MOST; i++) {
      const row = off[i] ?? -1;
      const [a, b] = steps[row] ?? [null, null];
      if (!a || !b) {
        this.#open.send(i, null, { long: 0.2 });
        continue;
      }
      // Two long halves don't get past each other, and between two short ones there is a gap anyway.
      const [p, q] = [KIND[a][3], KIND[b][3]];
      const over = WIDE * 2 * (2 * FAR - 1);
      const much = p && q ? over + 0.16 : p || q ? 0.46 : 0.1;
      const x = -WIDE + reach(a, WIDE * 2) + (p && q ? 0.1 : p || q ? 0.1 : over / 2);
      this.#ladder.aside(row, much);
      this.#open.send(i, { ...this.#ladder.gap(row, many), x }, { after: COMES, long: 0.25 });
    }
    for (const i of [0, 1]) {
      const x = i ? BESIDE : -BESIDE;
      const to = before && meant >= 0 ? { ...this.#now.gap(meant, many), x, z: Z + 0.05 } : null;
      this.#meant.send(i, to, { long: 0.25 });
    }
    this.#gap.send(0, waits >= 0 ? this.#ladder.gap(waits, steps.length) : null, { long: 0.3 });
    for (const i of [0, 1]) this.#caps.glow(i, before ? [0.25, 0.8, 1] : null, 0.72);
  }
  get #all() {
    const ladders = [this.#ladder, this.#now, this.#then];
    return [this.#tower, this.#stems, this.#caps, ...ladders, this.#gap, this.#open, this.#meant];
  }
  /** Where the numbers of the steps stand, and the names of two ladders. */
  static label(row: number, many: number): [x: number, y: number, z: number] {
    return [0, TOP - ((row + 0.5) * (TOP - LOW)) / many, Z + 0.1];
  }
  static readonly names = { after: [-BESIDE, 0.75, Z + 3], before: [BESIDE, 0.75, Z + 3] } as const;
  /** In front of the ladder and not on it, so that what the power of a player leaves behind hides no joint. */
  get aim(): [x: number, y: number, z: number] {
    return [0, 0.5, -15];
  }
  step(dt: number) {
    this.#time += dt;
    this.#gap.glow(0, [0.55, 0.9, 1], this.#calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.#time * 3.4));
    for (const m of this.#all) m.step(dt);
  }
  shot(x: number, upright: boolean): Shot {
    return upright
      ? { from: [x * 0.08, 5, -2], to: [0, 2.35, -17], fov: 64 }
      : { from: [x * 0.2, 3.7, -4.7], to: [x * 0.08, 2.5, -17], fov: 50 };
  }
  dispose() {
    for (const m of this.#all) m.dispose();
    for (const t of this.#maps) t.dispose();
  }
}
