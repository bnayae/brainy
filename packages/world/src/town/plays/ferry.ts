import * as T from "three";
import type { Shot, Stage } from "../live";
import { Mark } from "./choices";
import { Craft } from "./craft";
import type { Hue } from "./paint";
import type { Takes } from "./play";
import { bright, drawn, flat, Many, type Stand } from "./things";

/** The quay before the canal in the west. The water begins just behind its middle, and z comes nearer. */
const GROUND = [-13, 11.3, 0] as const;
/** The circle that calls one in, the circles to choose from, and how far apart these are. */
const CALLS = 5.6;
const PADS = 3.75;
const NEXT = 1.68;
/** The edge of the quay, and where the bow of a boat stops before it. */
const BOW = -0.72;
/** Boats come from behind the bridge, and go back there. */
const AWAY = -21;
const COMES = 1.5;
/** The whole canal, and the most that a boat is made smaller for. */
const WATER = 6.9;
const LARGE = 0.66;
const WIDE = 2.6;
/** Out of a boat as it was made: its bow, its deck, where the first barrel stands on it, and how far they are apart. */
const HULL = { bow: 3.76, deck: 0.56, first: 2.45, next: 1, aside: 0.5, sinks: -1.12 } as const;
const MOST = { boats: 6, barrels: 40, rings: 40 } as const;
/** The most that the rope and the barrels on the quay take. */
const ROOM = 5.5;
const GAP = 0.16;
const WRONG = "#ff6a4d";
/** The colours of the pieces of the rope, one after the other, and of what is left of it. */
const PIECES: readonly Hue[] = [
  [1, 0.72, 0.25],
  [0.25, 0.85, 0.75],
  [0.65, 0.45, 1],
];
const REST: Hue = [1, 0.35, 0.22];

/** In the west nothing stands on the quay or swims before it but what belongs to the play. */
export const ferryTakes: Takes = {
  barge: ([x = 0]) => x < -10,
  barrel: ([x = 0, , z = 0]) => x < -10 && x > -16 && z > -4,
  bollard: ([x = 0]) => x < -10,
};

export interface FerryLook {
  /** Another name is another task, and everything comes anew. */
  name: string;
  /** So many barrels there are, and so many go into a boat. */
  things: number;
  each: number;
  /** What is in each boat. All the others stand on the quay. */
  boats: readonly number[];
  /** Places without a barrel where somebody said that there is one: in the last boat, or on the quay. */
  lacks: { boat: number; quay: number };
  /** What is left on the quay is what is wrong, or a boat with nothing in it. */
  left: boolean;
  empty: boolean;
  /** How long each piece of the rope is, when it is about a rope. And whether the last of them is what is left. */
  rope: readonly number[] | null;
  rest: boolean;
  /** Each boat, or each piece, says how many it has. */
  says: boolean;
  /** So many barrels were counted, and give light. */
  counted: number;
}

/** A quay with barrels or a rope, and boats that come for them. */
export class Ferry {
  readonly craft: Craft;
  readonly #calm: boolean;
  readonly #boats: Many;
  readonly #barrels: Many;
  readonly #rings: Many;
  readonly #rope: Many;
  readonly #marks: Mark[];
  readonly #says: boolean[] = [];
  #look: FerryLook | null = null;
  #time = 0;
  #there = 0;
  /** When everything lies where it belongs, and one can read what it says. */
  #ready = 0;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    this.#boats = Many.of(stage, "barge", MOST.boats);
    this.#barrels = Many.of(stage, "barrel", MOST.barrels);
    const broken = craft.own(
      drawn(160, 160, (c, w) => {
        c.strokeStyle = WRONG;
        c.shadowColor = WRONG;
        c.shadowBlur = 10;
        c.lineWidth = 12;
        c.setLineDash([27, 17]);
        c.beginPath();
        c.arc(w / 2, w / 2, w * 0.4, 0, Math.PI * 2);
        c.stroke();
      }),
    );
    this.#rings = new Many(stage, flat(1, 1).rotateX(-Math.PI / 2), bright(broken), MOST.rings);
    this.#rings.mesh.renderOrder = 6;
    // One metre of it, so that a longer piece is so many of them, and one can count.
    const twisted = craft.own(
      drawn(128, 96, (c, w, h) => {
        c.fillStyle = "#e9d2a0";
        c.fillRect(0, 0, w, h);
        c.strokeStyle = "#8a6438";
        c.lineWidth = 7;
        for (let i = -4; i < 9; i++) {
          c.beginPath();
          c.moveTo(i * 21.33, h);
          c.bezierCurveTo(i * 21.33 + 18, h * 0.6, i * 21.33 + 24, h * 0.4, i * 21.33 + 42, 0);
          c.stroke();
        }
        c.fillStyle = "#4a2f1a";
        c.fillRect(0, 0, 5, h);
      }),
    );
    const metre = craft.mesh(new T.CylinderGeometry(0.3, 0.3, 1, 12, 1), new T.Material()).geometry;
    const uv = metre.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
    metre.rotateZ(-Math.PI / 2);
    this.#rope = new Many(stage, metre, stage.scene.painted(twisted), MOST.barrels);
    const { scene, glows } = stage.scene;
    for (const m of [this.#boats, this.#barrels, this.#rope, this.#rings]) scene.add(m.mesh);
    glows.push(this.#rings.mesh);
    this.#marks = Array.from({ length: MOST.boats + 1 }, () => new Mark("", [0, 0, 0], 0.7));
    for (const { mesh } of this.#marks) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      scene.add(mesh);
      glows.push(mesh);
    }
    craft.solid(0, 1.1, 6, 1.9);
  }
  #at(x: number, y: number, z: number, more: Partial<Stand> = {}): Stand {
    const [X, Y, Z] = this.craft.out([x, y, z]);
    return { x: X, y: Y, z: Z, ...more };
  }
  #size(many: number) {
    return Math.min(LARGE, WATER / (many * WIDE));
  }
  #boat(i: number, many: number): Stand {
    const size = this.#size(many);
    return this.#at((i - (many - 1) / 2) * WIDE * size, water(size), BOW - HULL.bow * size, {
      turn: -Math.PI / 2,
      size,
    });
  }
  /** A place on the deck, two beside each other and the first two at the bow. */
  #deck(boat: number, many: number, i: number): Stand {
    const size = this.#size(many);
    const b = this.#boat(boat, many);
    const row = HULL.first - Math.floor(i / 2) * HULL.next;
    return {
      x: b.x + ((i % 2) - 0.5) * 2 * HULL.aside * size,
      y: b.y + HULL.deck * size,
      z: b.z + row * size,
      turn: i,
      size,
    };
  }
  /** A place on the quay, when so many stand there. */
  #quay(i: number, many: number, all: number): Stand {
    const row = all > 21 ? 9 : 7;
    const step = ROOM / row;
    const size = Math.min(0.8, step / 0.9);
    const line = Math.floor(i / row);
    const here = Math.min(row, many - line * row);
    const lines = Math.ceil(many / row);
    return this.#at(
      (i % row) * step - ((here - 1) / 2) * step,
      0,
      1.1 + ((lines - 1) / 2 - line) * step * 0.96,
      { turn: i * 1.3, size },
    );
  }
  show(look: FerryLook) {
    const before = this.#look;
    const begins = before?.name !== look.name;
    this.#look = look;
    this.#time = 0;
    const many = look.boats.length;
    const was = begins ? 0 : (before?.boats.length ?? 0);
    for (let i = 0; i < MOST.boats; i++) {
      if (i < many) {
        const to = this.#boat(i, many);
        if (i >= was) this.#boats.put(i, { ...to, z: GROUND[1] + AWAY });
        this.#boats.send(i, to, i < was ? { long: 0.6 } : { after: i * 0.1, long: COMES });
      } else this.#boats.send(i, null, { long: 0.4 });
    }
    const comes = many > was ? COMES + (many - was) * 0.1 : was !== many ? 0.6 : 0.1;
    this.#load(look, begins, comes, many, was);
    this.#tie(look, begins);
    this.#ring(look, comes);
    this.#write(look);
    this.#ready = look.rope ? 0.7 : comes + 0.9;
  }
  #load(
    { things, boats, rope, counted }: FerryLook,
    begins: boolean,
    comes: number,
    many: number,
    was: number,
  ) {
    const on: [boat: number, place: number][] = boats.flatMap((n, boat) =>
      Array.from({ length: n }, (_, i): [number, number] => [boat, i]),
    );
    for (let i = 0; i < MOST.barrels; i++) {
      if (rope || i >= things) {
        if (begins) this.#barrels.put(i, null);
        continue;
      }
      const place = on[i];
      const to = place
        ? this.#deck(place[0], many, place[1])
        : this.#quay(i - on.length, things - on.length, things);
      if (begins) this.#barrels.put(i, { ...to, size: 0 });
      // What is in the boats already when a task begins comes with them.
      if (begins && place)
        this.#barrels.put(i, { ...to, z: to.z + GROUND[1] + AWAY - this.#boat(0, many).z });
      const way = begins
        ? place
          ? { after: place[0] * 0.1, long: COMES }
          : { after: 0.15 + i * 0.02, long: 0.35 }
        : place && place[0] < was && was === many
          ? { after: i * 0.03, long: 0.45, high: 0.7 }
          : { after: place ? comes + i * 0.035 : comes * 0.6, long: 0.5, high: place ? 0.8 : 0.2 };
      this.#barrels.send(i, to, way);
      this.#barrels.glow(i, i < counted ? [1, 0.82, 0.35] : null, 0.55);
    }
  }
  /** The rope lies along the quay, and where it was cut there is a gap. */
  #tie({ rope, rest }: FerryLook, begins: boolean) {
    const all = rope?.reduce((a, b) => a + b, 0) ?? 0;
    const gaps = (rope?.length ?? 1) - 1;
    const long = (ROOM - gaps * GAP) / Math.max(1, all);
    let [n, x] = [0, -ROOM / 2];
    rope?.forEach((piece, p) => {
      const last = p === gaps;
      const hue = gaps || rest ? (last && rest ? REST : (PIECES[p % PIECES.length] ?? null)) : null;
      for (let i = 0; i < piece; i++, n++, x += long) {
        const to = this.#at(x + long / 2, 0.3 * long, 0.95, { size: long });
        if (begins) this.#rope.put(n, { ...to, size: 0 });
        this.#rope.send(n, to, { long: 0.4, after: begins ? n * 0.02 : 0 });
        this.#rope.glow(n, hue, 0.8);
      }
      x += GAP;
    });
    for (; n < MOST.barrels; n++) this.#rope.put(n, null);
  }
  #ring(look: FerryLook, comes: number) {
    const { boats, things, lacks } = look;
    const many = boats.length;
    const on = boats.reduce((a, b) => a + b, 0);
    const rings: Stand[] = [];
    const ring = (to: Stand, wide: number) =>
      rings.push({ ...to, y: to.y + 0.03, turn: 0, size: (to.size ?? 1) * wide });
    const left = look.rope ? 0 : things - on;
    if (look.left) for (let i = 0; i < left; i++) ring(this.#quay(i, left, things), 1.25);
    for (let i = 0; i < lacks.quay; i++) ring(this.#quay(left + i, left + lacks.quay, things), 1.1);
    for (let i = 0; i < lacks.boat; i++) ring(this.#deck(many - 1, many, (boats[many - 1] ?? 0) + i), 1);
    if (look.empty)
      boats.forEach((n, i) => {
        if (n) return;
        const [a, b] = [this.#deck(i, many, 2), this.#deck(i, many, 5)];
        ring({ ...a, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, 1.9);
      });
    for (let i = 0; i < MOST.rings; i++) {
      this.#rings.put(i, null);
      const to = rings[i];
      if (to) this.#rings.send(i, to, { after: comes + 0.5, long: 0.3 });
    }
  }
  #write({ boats, rope, says }: FerryLook) {
    const many = boats.length;
    let x = -ROOM / 2;
    const all = rope?.reduce((a, b) => a + b, 0) ?? 0;
    const long = (ROOM - ((rope?.length ?? 1) - 1) * GAP) / Math.max(1, all);
    this.#marks.forEach((m, i) => {
      const n = rope ? rope[i] : boats[i];
      this.#says[i] = n !== undefined && (says || !!rope);
      if (n === undefined) return;
      m.write(`${n}`);
      if (rope) {
        m.move(this.craft.out([x + (n * long) / 2, 0.62, 0.95]));
        x += n * long + GAP;
      } else {
        const b = this.#boat(i, many);
        // Over the roof of its cabin.
        m.move([b.x, b.y + 2.5 * (b.size ?? 1) + 0.5, b.z - 2.3 * (b.size ?? 1)]);
      }
    });
  }
  step(dt: number, cam: T.PerspectiveCamera, on: boolean) {
    this.craft.step(dt, cam, on);
    for (const m of [this.#boats, this.#barrels, this.#rope, this.#rings]) m.step(dt);
    this.#time += dt;
    this.#there += ((on ? 1 : 0) - this.#there) * (this.#calm ? 1 : 1 - Math.exp(-dt * (on ? 3 : 8)));
    const ready = this.#calm ? 1 : Math.min(1, Math.max(0, (this.#time - this.#ready) * 3));
    this.#marks.forEach((m, i) => void m.step(this.#says[i] ? ready * this.#there : 0, cam));
  }
  /** The three circles on the quay, from left to right. */
  get pads() {
    return [-NEXT, 0, NEXT].map((x) => this.craft.spot(x, PADS));
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 8.9, 11.4], [0, 0, 1.45], 57)
      : this.craft.shot([0, 6.1, 10.5], [0, 0, 1.05], 41);
  }
  dispose() {
    for (const m of [this.#boats, this.#barrels, this.#rope, this.#rings]) m.dispose();
    for (const m of this.#marks) m.dispose();
    this.craft.dispose();
  }
}
/** So deep a boat of this size lies, so that the water comes as high on it as on the others. */
const water = (size: number) => -0.84 + (HULL.sinks + 1.18) * size;
/** Where the quay is, and the circle that calls one in. */
export const FERRY_QUAY = { ground: GROUND, line: CALLS, pads: PADS } as const;
