import * as T from "three";
import type { Shot } from "../live";
import type { Craft } from "./craft";
import { china, crust, dish, FILLINGS, slice } from "./pies";

/** How large these pies are next to those that one fills: four of them have room on the table. */
const BIG = 0.674;
const HIGH = 0.8;
/** Where the plates stand: those of two amounts with a gap between them, and those of one amount side by side. */
const TWO = [-2.35, -1, 0.95, 2.3] as const;
const ROW = [-2.25, -0.75, 0.75, 2.25] as const;
const BACK = -1.35;
/** What is written stands before them on the table. */
const WORDS = 0.45;
export type Filling = keyof typeof FILLINGS;

/** So much of one pie: whole ones, and slices of one size. */
export interface Amount {
  n: number;
  of: number;
}
export interface TableLook {
  does: "add" | "take";
  a: Amount;
  b: Amount;
  /** Into how many slices both are cut once they come together. */
  common: number;
  /** It was done, and one sees what came out. */
  done: boolean;
  /** What is written: under the left half, between them, and under the right half. */
  says: readonly { text: string; x: number }[];
  /** A light shows where the slice came from that fills a pie. */
  shines: boolean;
}
interface Part {
  /** It keeps it as long as it is somewhere on the table. */
  name: string;
  filling: Filling;
  of: number;
  /** On which place, and the how manieth slice from the far side on. */
  x: number;
  turn: number;
}

/** Pies that are more than one, put together or taken away, on the long table before the stall. */
export class MixedPies {
  readonly craft: Craft;
  readonly #plates: T.InstancedMesh;
  readonly #kinds = new Map<string, T.InstancedMesh>();
  #parts: { part: Part; mesh: T.Object3D; out: boolean }[] = [];
  readonly #says;
  #beam: T.Object3D | null = null;
  #shines = false;
  #was = "";
  #many: readonly number[] = [];

  constructor(craft: Craft) {
    this.craft = craft;
    this.#plates = craft.many(dish(), craft.painted(256, 256, china), 4);
    this.#says = [6, 1, 11].map((letters) => {
      const l = craft.label(letters, 1.05);
      craft.add(l.mesh);
      return l;
    });
  }
  /** Nothing of it is seen while something else is on the table. */
  away(gone: boolean) {
    this.#plates.visible = !gone;
    for (const k of this.#kinds.values()) k.visible = !gone;
    if (this.#beam) this.#beam.visible = !gone && this.#shines;
    if (!gone) return;
    this.#was = "";
    for (const { say } of this.#says) say("");
  }
  show(look: TableLook) {
    const key = JSON.stringify(look);
    if (key === this.#was) return;
    this.#was = key;
    const { parts, plates } = look.done ? after(look) : before(look);
    this.#many = plates;
    const { craft } = this;
    const stays = new Map(parts.map((p) => [p.name, p]));
    for (const one of this.#parts) {
      const to = stays.get(one.part.name);
      if (to && !one.out) {
        stays.delete(to.name);
        const moved = to.x !== one.part.x || to.turn !== one.part.turn;
        one.part = to;
        if (!moved) continue;
        one.mesh.rotation.y = to.turn;
        craft.send(one.mesh, at(to), { long: 0.55, high: 0.55, size: BIG });
      } else if (!one.out) {
        // What is taken away goes up and is gone, and what was cut makes room for its slices.
        one.out = true;
        craft.send(one.mesh, [one.mesh.position.x, HIGH + 0.07, BACK - 0.3], {
          long: 0.4,
          high: 0.5,
          size: 0,
        });
      }
    }
    for (const part of stays.values()) {
      const mesh = new T.Object3D();
      mesh.rotation.y = part.turn;
      craft.group.add(mesh);
      craft.send(mesh, at(part), { from: at(part), born: 0, long: 0.35, size: BIG });
      this.#parts.push({ part, mesh, out: false });
    }
    this.#says.forEach(({ mesh, say }, i) => {
      const s = look.says[i];
      say(s?.text ?? "");
      mesh.position.set(s?.x ?? 0, HIGH + 0.55, WORDS);
    });
    if (this.#beam) craft.group.remove(this.#beam);
    this.#beam = null;
    this.#shines = look.shines;
    const [last = 0, full = 0] = [plates.at(-1), plates.at(-2)];
    if (look.shines && plates.length > 1)
      this.#beam = craft.beam(
        [
          [last, 1.5, BACK + 0.1],
          [(last + full) / 2, 2.1, BACK],
          [full, 1.45, BACK],
        ],
        "#ffe08a",
        0.03,
      );
  }
  #kind({ of, filling }: Part): T.InstancedMesh {
    const key = `${of} ${filling}`;
    let mesh = this.#kinds.get(key);
    if (!mesh) {
      const { craft } = this;
      mesh = craft.many(slice(of), craft.painted(512, 512, crust(of, FILLINGS[filling])), 24);
      this.#kinds.set(key, mesh);
    }
    return mesh;
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    this.craft.step(dt, cam, on);
    this.#parts = this.#parts.filter(({ out, mesh }) => {
      if (!out || mesh.scale.x > 0.01) return true;
      this.craft.group.remove(mesh);
      return false;
    });
    for (const k of this.#kinds.values()) k.count = 0;
    for (const { part, mesh } of this.#parts) {
      const all = this.#kind(part);
      mesh.updateMatrix();
      all.setMatrixAt(all.count++, mesh.matrix);
      all.instanceMatrix.needsUpdate = true;
    }
    this.#plates.count = this.#many.length;
    this.#many.forEach((x, i) => {
      this.#plates.setMatrixAt(i, m.makeScale(BIG, 1, BIG).setPosition(x, HIGH, BACK));
    });
    this.#plates.instanceMatrix.needsUpdate = true;
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 8, 9.9], [0, 0.45, 0], 60)
      : this.craft.shot([0, 6.6, 7.9], [0, 0.45, 0.35], 46);
  }
}
const m = new T.Matrix4();
const TURN = 2 * Math.PI;
/** A slice lies a little out of the middle, so that one sees how many there are. */
function at({ of, x, turn }: Part): [x: number, y: number, z: number] {
  if (of === 1) return [x, HIGH + 0.06, BACK];
  const a = -turn + TURN / of / 2;
  return [x + Math.sin(a) * 0.045, HIGH + 0.06, BACK - Math.cos(a) * 0.045];
}
const slices = (name: string, filling: Filling, of: number, n: number, x: number, from = 0): Part[] =>
  Array.from({ length: n }, (_, i) => ({
    name: `${name}${of}-${i}`,
    filling,
    of,
    x,
    turn: -((i + from) / of) * TURN,
  }));
const wholes = (name: string, filling: Filling, places: readonly number[]): Part[] =>
  places.map((x, i) => ({ name: `${name}-${i}`, filling, of: 1, x, turn: 0 }));

/** As it is asked: both amounts side by side, or the one of which something is taken. */
function before({ does, a, b }: TableLook): { parts: Part[]; plates: number[] } {
  const [x, p] = [Math.floor(a.n / a.of), a.n % a.of];
  if (does === "take") {
    const plates = ROW.slice(0, Math.ceil(a.n / a.of));
    return {
      parts: [...wholes("A", "red", plates.slice(0, x)), ...slices("a", "red", a.of, p, plates[x] ?? 0)],
      plates: [...plates],
    };
  }
  const [y, q] = [Math.floor(b.n / b.of), b.n % b.of];
  // One plate alone stands in the middle of its half.
  const left = x ? [TWO[0], TWO[1]] : [(TWO[0] + TWO[1]) / 2];
  const right = y ? [TWO[2], TWO[3]] : [(TWO[2] + TWO[3]) / 2];
  return {
    parts: [
      ...wholes("A", "red", left.slice(0, x)),
      ...slices("a", "red", a.of, p, left[x] ?? 0),
      ...wholes("B", "blue", right.slice(0, y)),
      ...slices("b", "blue", b.of, q, right[y] ?? 0),
    ],
    plates: [...left, ...right],
  };
}
/** What came out: whole ones first, then the slices, which fill one plate after the other. */
function after({ does, a, b, common: of }: TableLook): { parts: Part[]; plates: number[] } {
  const [x, p] = [Math.floor(a.n / a.of), ((a.n % a.of) * of) / a.of];
  const [y, q] = [Math.floor(b.n / b.of), ((b.n % b.of) * of) / b.of];
  if (does === "add") {
    const plates = ROW.slice(0, x + y + Math.ceil((p + q) / of));
    const places = plates.slice(0, x + y);
    // The larger part lies first, and the other one fills it up.
    const [big, small] = p > q ? (["a", "b"] as const) : (["b", "a"] as const);
    const order = [
      ...Array.from({ length: Math.max(p, q) }, (_, i) => ({ who: big, i })),
      ...Array.from({ length: Math.min(p, q) }, (_, i) => ({ who: small, i })),
    ];
    return {
      parts: [
        ...wholes("A", "red", places.slice(0, x)),
        ...wholes("B", "blue", places.slice(x)),
        ...order.map(({ who, i }, k) => ({
          name: `${who}${of}-${i}`,
          filling: who === "a" ? ("red" as const) : ("blue" as const),
          of,
          x: plates[x + y + Math.floor(k / of)] ?? 0,
          turn: -((k % of) / of) * TURN,
        })),
      ],
      plates: [...plates],
    };
  }
  const left = (x - y) * of + p - q;
  const [whole, rest] = [Math.floor(left / of), left % of];
  const plates = ROW.slice(0, Math.max(1, Math.ceil(left / of)));
  // Where a whole one was cut, what is left of it lies there in slices.
  return {
    parts: [
      ...wholes("A", "red", plates.slice(0, whole)),
      ...(p < q
        ? slices("cut", "red", of, rest, plates[whole] ?? 0)
        : slices("a", "red", of, rest, plates[whole] ?? 0)),
    ],
    plates: [...plates],
  };
}
