import * as T from "three";
import type { Shot, Stage } from "../live";
import type { Takes } from "./play";
import { bright, drawn, flat, Many, type Stand } from "./things";

/** The four halves of a step: their colours, whether they are long, and how many teeth they have. */
const KIND = {
  A: ["#d8493f", "#8f2a28", true, 2],
  T: ["#e0b13a", "#936a1c", false, 2],
  G: ["#3aa35c", "#1f6439", true, 3],
  C: ["#3b78c9", "#224a86", false, 3],
} as const;
export type Letter = keyof typeof KIND;
const LETTERS = ["A", "T", "G", "C"] as const;

/** The flat ladder at the foot of the tower. */
const Z = -19.2;
const TOP = 5.25;
const LOW = 0.45;
/** From the middle to a strand, and how high a step is. */
const WIDE = 3.45;
const HIGH = 0.66;
/** Two ladders side by side are as high, and narrow. */
const NARROW = 1.42;
const BESIDE = 2.05;
const MOST = 14;
/** Where the circles are, for four and for three of them. */
export const FOUR = [-2.18, -0.73, 0.73, 2.18].map((x) => [x, -11.9] as const);
export const THREE = [-2, 0, 2].map((x) => [x, -11.9] as const);

/** The tower opens at its foot, so it is drawn here without what was there. */
export const gardenTakes: Takes = { "dna-tower": () => true };

/** The outline of a half from its strand, on the left, to its teeth or the gaps for them. */
function outline(c: CanvasRenderingContext2D, letter: Letter, w: number, h: number) {
  const [, , long, teeth] = KIND[letter];
  const wide = long ? w * 0.6 : w * 0.4 - 4;
  const [edge, deep] = [8, w / 12];
  const each = (h - 2 * edge) / teeth;
  c.beginPath();
  c.moveTo(0, edge);
  c.lineTo(wide, edge);
  for (let i = 0; i < teeth; i++) {
    const y = edge + i * each;
    const out = long ? -deep : deep - 4;
    const [a, b] = long ? [0.24, 0.32] : [0.28, 0.36];
    for (const [x, k] of [
      [wide, a],
      [wide + out, b],
      [wide + out, 1 - b],
      [wide, 1 - a],
      [wide, 1],
    ] as const)
      c.lineTo(x, y + each * k);
  }
  c.lineTo(0, h - edge);
  c.closePath();
}
/** Draws a half in a box. It looks to the right; whoever wants it from the other strand turns the box round. */
export function half(c: CanvasRenderingContext2D, letter: Letter, w: number, h: number) {
  const [light, dark] = KIND[letter];
  const g = c.createLinearGradient(0, 8, 0, h - 8);
  g.addColorStop(0, light);
  g.addColorStop(0.55, light);
  g.addColorStop(1, dark);
  outline(c, letter, w, h);
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = "rgba(255,255,255,.28)";
  c.fillRect(0, h * 0.13, w, h * 0.11);
  c.restore();
  c.lineJoin = "round";
  c.lineWidth = h * 0.06;
  c.strokeStyle = "#14202c";
  c.stroke();
}
/** One half in a circle, or a whole side from top to bottom, as they will lie in the ladder. */
export const picture =
  (letters: readonly Letter[]) =>
  (c: CanvasRenderingContext2D, size: number): void => {
    const n = letters.length;
    const k = size / 400;
    const each = (n > 1 ? 236 : 150) / n;
    letters.forEach((letter, i) => {
      const wide = KIND[letter][2] ? 288 : 228;
      const q = n > 1 ? 0.86 : 1.06;
      c.save();
      // In the near part of the circle, so that whoever stands there doesn't hide it.
      c.translate((200 + (wide * q) / 2) * k, ((n > 1 ? 112 : 152) + i * each) * k);
      c.scale(-q * k, ((each * (n > 1 ? 0.86 : 1)) / 120) * k);
      half(c, letter, 480, 120);
      c.restore();
    });
  };

/** What a ladder shows: its steps from the top, each with its left and its right half, where there is one. */
export type Steps = readonly (readonly [Letter | null, Letter | null])[];

/** One ladder: two strands, and as many halves of each kind as there can be. */
class Ladder {
  readonly group = new T.Group();
  readonly #halves: Record<Letter, Many>;
  readonly #strands: Many;
  readonly #wide: number;
  /** Which one is which step: by side and step. */
  #at = new Map<string, { letter: Letter; i: number }>();

  constructor(stage: Stage, wide: number, halves: T.Texture, strand: T.Texture) {
    this.#wide = wide;
    const many = (letter: Letter) => {
      const shape = flat(wide * 2, HIGH).translate(wide, 0, 0);
      const row = LETTERS.indexOf(letter);
      const uv = shape.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setY(i, (3 - row + uv.getY(i)) / 4);
      const m = new Many(stage, shape, bright(halves), MOST);
      m.mesh.renderOrder = 7;
      return m;
    };
    this.#halves = { A: many("A"), T: many("T"), G: many("G"), C: many("C") };
    this.#strands = new Many(stage, flat(0.62, TOP - LOW + 0.3), bright(strand), 2);
    this.#strands.mesh.renderOrder = 8;
    this.group.add(this.#strands.mesh, ...Object.values(this.#halves).map((m) => m.mesh));
  }
  /** `x`: where its middle is. Null: it isn't there. */
  show(x: number | null, steps: Steps, lone: boolean) {
    const y = (TOP + LOW) / 2;
    for (const i of [0, 1])
      this.#strands.send(
        i,
        x === null || (i && lone) ? null : { x: x + (i ? 1 : -1) * this.#wide, y, z: Z + 0.02 },
        { long: 0.4 },
      );
    const old = this.#at;
    const next = new Map<string, { letter: Letter; i: number }>();
    const free = { A: new Set<number>(), T: new Set<number>(), G: new Set<number>(), C: new Set<number>() };
    for (const l of LETTERS) for (let i = 0; i < MOST; i++) free[l].add(i);
    const all: { key: string; letter: Letter; to: Stand }[] = [];
    steps.forEach(([a, b], row) => {
      if (x === null) return;
      for (const [side, letter] of [
        [-1, a],
        [1, b],
      ] as const)
        if (letter)
          all.push({
            key: `${side}/${row}`,
            letter,
            to: {
              x: x + side * this.#wide,
              y: this.#high(row, steps.length),
              z: Z,
              turn: side > 0 ? Math.PI : 0,
            },
          });
    });
    // What is there already stays the one that it was.
    for (const { key, letter } of all) {
      const was = old.get(key);
      if (was?.letter === letter) {
        next.set(key, was);
        free[letter].delete(was.i);
      }
    }
    for (const { key, letter, to } of all) {
      let mine = next.get(key);
      if (!mine) {
        const i = free[letter].values().next().value ?? 0;
        free[letter].delete(i);
        mine = { letter, i };
        next.set(key, mine);
        this.#halves[letter].put(i, { ...this.#from, turn: to.turn });
      }
      this.#halves[letter].send(mine.i, to, { long: 0.6, high: 0.2 });
    }
    for (const l of LETTERS) for (const i of free[l]) this.#halves[l].send(i, null, { long: 0.25 });
    this.#at = next;
  }
  /** Where a new half comes from: the hands of the player. */
  #from: Stand = { x: 0, y: 1.2, z: -12.5, size: 0.3 };
  from(x: number) {
    this.#from = { x, y: 1.2, z: -12.6, size: 0.3 };
  }
  #high(row: number, many: number) {
    return TOP - ((row + 0.5) * (TOP - LOW)) / many;
  }
  /** Where the missing half of a step would be. */
  gap(row: number, many: number): Stand {
    return { x: 0, y: this.#high(row, many), z: Z - 0.02 };
  }
  /** A half that doesn't fit stays a little outside. */
  aside(row: number, much: number) {
    const it = this.#at.get(`1/${row}`);
    if (!it) return;
    const many = this.#halves[it.letter];
    const { x, ...to } = many.goal(it.i);
    many.send(it.i, { ...to, x: x + much }, { long: 0.6, high: 0.2 });
  }
  step(dt: number) {
    for (const m of [this.#strands, ...Object.values(this.#halves)]) m.step(dt);
  }
  dispose() {
    for (const m of [this.#strands, ...Object.values(this.#halves)]) m.dispose();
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
   * Steps whose halves don't close. They stay apart, with a red line around them. A half never takes another colour: by
   * its colour one knows which one it is.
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
  /** The lines around a step that doesn't close, and around the one that is meant. */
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
    const halves = drawn(480, 480, (c) => {
      LETTERS.forEach((letter, i) => {
        c.save();
        c.translate(0, i * 120);
        half(c, letter, 480, 120);
        c.restore();
      });
    });
    const strand = drawn(96, 768, (c, w, h) => {
      const [x, r] = [w / 2, w * 0.42];
      const g = c.createLinearGradient(x - r, 0, x + r, 0);
      for (const [k, hue] of [
        [0, "#5d78a6"],
        [0.3, "#d9e8fb"],
        [0.55, "#aac3e6"],
        [1, "#465f8c"],
      ] as const)
        g.addColorStop(k, hue);
      c.beginPath();
      c.roundRect(x - r, -20, 2 * r, h + 12, 22);
      c.fillStyle = g;
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = "#0f1a2c";
      c.stroke();
      c.clip();
      c.lineWidth = 3;
      c.strokeStyle = "rgba(20,34,60,.55)";
      for (let y = 20; y < h; y += 50) {
        c.beginPath();
        c.moveTo(x - r, y);
        c.quadraticCurveTo(x, y + 16, x + r, y);
        c.stroke();
      }
    });
    const gap = drawn(480, 120, (c, w, h) => {
      const g = c.createLinearGradient(w * 0.5, 0, w, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.3, "rgba(255,255,255,.75)");
      g.addColorStop(0.92, "rgba(255,255,255,.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.filter = "blur(7px)";
      c.fillStyle = g;
      c.fillRect(w * 0.5, 22, w * 0.5, h - 44);
    });
    const line = (colour: string, wide: number) =>
      drawn(wide * 70, 70, (c, w, h) => {
        c.strokeStyle = colour;
        c.shadowColor = colour;
        c.shadowBlur = 9;
        c.lineWidth = 5;
        c.beginPath();
        c.roundRect(10, 10, w - 20, h - 20, 16);
        c.stroke();
      });
    const [red, gold] = [line("#ff5a42", 8), line("#ffc24a", 4)];
    this.#maps = [halves, strand, gap, red, gold];
    this.#open = new Many(stage, flat(WIDE * 2 + 0.3, 0.92), bright(red), MOST);
    this.#meant = new Many(stage, flat(NARROW * 2 + 0.5, 0.92), bright(gold), 2);
    for (const m of [this.#open, this.#meant]) m.mesh.renderOrder = 9;
    this.#ladder = new Ladder(stage, WIDE, halves, strand);
    this.#now = new Ladder(stage, NARROW, halves, strand);
    this.#then = new Ladder(stage, NARROW, halves, strand);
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
      const row = off[i];
      const to = row === undefined ? null : { ...this.#ladder.gap(row, many), z: Z + 0.05 };
      this.#open.send(i, to, { after: to ? 0.45 : 0, long: 0.2 });
      if (row !== undefined) this.#ladder.aside(row, 0.42);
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
  get aim(): [x: number, y: number, z: number] {
    return [0, 2.9, Z + 0.4];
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
