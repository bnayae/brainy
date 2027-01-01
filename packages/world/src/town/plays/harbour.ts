import * as T from "three";
import type { Shot, Stage } from "../live";
import type { Hue } from "./paint";
import { sign } from "./paint";
import type { Takes } from "./play";
import { bright, drawn, flat, Many, type Stand } from "./things";

/** What the carts hold and what stands apart: how many big crates of ten, and how many single ones. */
export interface Load {
  tens: number;
  ones: number;
}
export interface Freight {
  carts: number;
  each: Load;
  left: Load;
  /** What the carts got when it wasn't for all of them, and how much was given. */
  short: { by: "tens" | "ones"; gave: number; carts: readonly number[] } | null;
}
/** Where the carts stand, and where the circles are that one chooses from. */
const CARTS = 12.15;
export const ROUNDS = [-2.15, 0, 2.15].map((x) => [x, 16.3] as const);
const WIDE = 1.76;
const cartAt = (i: number, carts: number) => (i - (carts - 1) / 2) * WIDE;
/** A crate is so high, a big one is so much larger, and the bed of a cart is there. */
const HIGH = 0.785;
const BIG = 1.34;
const BED = 0.57;
const MOST = { ones: 40, tens: 10, ghosts: 12 };
const SPRAY = 14;
/** A little out of line, as if somebody had put them there. */
const off = (i: number) => (((i * 37) % 7) - 3) * 0.012;

/** The boat in the middle and its barrels move, and two bollards make room for the carts. */
export const harbourTakes: Takes = {
  barge: ([x = 0]) => Math.abs(x) < 3,
  barrel: ([x = 0, , z = 0]) => Math.abs(x) < 3 && z > 3,
  bollard: ([x = 0]) => Math.abs(x) < 4,
  // The middle bridge rises when the boat comes.
  "bridge-iron": ([x = 0]) => Math.abs(x) < 3,
  "deck-iron": ([x = 0]) => Math.abs(x) < 3,
};

/** What the boat does. In seconds: when the first crate goes, and how long each of them, the bridge and the boat take. */
type Trip = "home" | "loads" | "sails" | "back";
const LOAD = { after: 0.9, each: 0.055, most: 1.5, long: 0.55 };
const RISES = 1.1;
const SAILS = 4.4;
const AWAY = 1.2;
/** Behind the water of the fall, and where its bow meets it. */
const BEHIND = -29.5;
const FALL = -24.4;
/** The open deck of the boat: how high, where it begins, and how many crates lie side by side. */
const DECK = 0.6;
const LAID = {
  tens: { size: 1, step: 0.84, wide: 2, long: 4 },
  ones: { size: 0.8, step: 0.66, wide: 3, long: 5 },
} as const;

/**
 * The boat that takes what is on the carts. The crates go over to it, the bridge rises, and it goes into the fall and is
 * gone. Then it comes back empty. It goes its way by itself, so that the next task can begin at any time.
 */
class Boat {
  readonly group = new T.Group();
  readonly glows = new T.Group();
  readonly #hull: Many;
  readonly #cabin: Many;
  readonly #ones: Many;
  readonly #tens: Many;
  readonly #tags: Many;
  readonly #bridge: readonly Many[];
  readonly #spray: Many;
  readonly #map: T.Texture;
  readonly #all: Many[];
  #trip: Trip = "home";
  #time = 0;
  #loads = 0;
  #wet = 0;

  constructor(stage: Stage, tags: () => Many) {
    this.#hull = Many.of(stage, "barge", 1, (low, high) => !inCabin(low, high));
    this.#cabin = Many.of(stage, "barge", 1, inCabin);
    this.#ones = Many.of(stage, "crate", MOST.ones);
    this.#tens = Many.of(stage, "crate", MOST.tens);
    this.#tags = tags();
    this.#bridge = [Many.of(stage, "bridge-iron", 1), Many.of(stage, "deck-iron", 1)];
    this.#map = drawn(128, 128, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(0.45, "rgba(232,246,255,.5)");
      g.addColorStop(1, "rgba(210,236,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
    this.#spray = new Many(stage, flat(2.4, 2.4), bright(this.#map), SPRAY);
    this.#spray.mesh.renderOrder = 6;
    this.#all = [this.#hull, this.#cabin, this.#ones, this.#tens, this.#tags, ...this.#bridge, this.#spray];
    this.group.add(...this.#all.filter((m) => m !== this.#spray).map((m) => m.mesh));
    this.glows.add(this.#spray.mesh);
    this.#hull.put(0, BOAT);
    this.#cabin.put(0, { ...BOAT, z: BOAT.z - FRONT });
    for (const m of this.#bridge) m.put(0, BRIDGE);
  }
  /** It is on its way with what it was given, and one sees it go. */
  get going() {
    return this.#trip === "loads" || this.#trip === "sails";
  }
  /** It lies at the quay, empty. */
  get free() {
    return this.#trip === "home";
  }
  /** What stood on the carts goes over to it, from there. */
  take(cargo: Cargo) {
    this.#trip = "loads";
    this.#time = 0;
    const all = cargo.tens.length + cargo.ones.length;
    const each = Math.min(LOAD.each, LOAD.most / Math.max(1, all));
    this.#loads = LOAD.after + each * all + LOAD.long + 0.15;
    const layers = Math.ceil(cargo.tens.length / (LAID.tens.wide * LAID.tens.long));
    const lay = (by: "tens" | "ones", from: readonly Stand[], under: number, first: number) =>
      from.forEach((at, i) => {
        const { size, step, wide, long } = LAID[by];
        const row = Math.floor(i / wide) % long;
        const to = {
          x: BOAT.x + ((i % wide) - (wide - 1) / 2) * step,
          y: BOAT.y + DECK + under + Math.floor(i / wide / long) * HIGH * size,
          z: BOAT.z + 2.95 - (row + 0.5) * step,
          turn: off(i),
          size,
        };
        const way = { after: LOAD.after + (first + i) * each, long: LOAD.long, high: 1.3 };
        for (const m of by === "tens" ? [this.#tens, this.#tags] : [this.#ones]) {
          m.put(i, at);
          m.send(i, to, way);
        }
      });
    lay("tens", cargo.tens, 0, 0);
    lay("ones", cargo.ones, layers * HIGH, cargo.tens.length);
  }
  #sails() {
    this.#trip = "sails";
    this.#time = 0;
    for (const m of this.#bridge) m.send(0, { ...BRIDGE, y: 3.1 }, { long: RISES });
    const way = { after: RISES * 0.5, long: SAILS };
    const far = BEHIND - BOAT.z;
    this.#hull.send(0, { ...BOAT, z: BEHIND }, way);
    this.#cabin.send(0, { ...BOAT, z: BEHIND - FRONT }, way);
    for (const [m, most] of [
      [this.#ones, MOST.ones],
      [this.#tens, MOST.tens],
      [this.#tags, MOST.tens],
    ] as const)
      for (let i = 0; i < most; i++) {
        const at = m.goal(i);
        if (at.size) m.send(i, { ...at, z: at.z + far }, way);
      }
    this.#wet = 0;
  }
  #back() {
    this.#trip = "back";
    this.#time = 0;
    for (const [m, most] of [
      [this.#ones, MOST.ones],
      [this.#tens, MOST.tens],
      [this.#tags, MOST.tens],
    ] as const)
      for (let i = 0; i < most; i++) m.put(i, null);
    const way = { after: AWAY, long: SAILS * 0.9 };
    this.#hull.send(0, BOAT, way);
    this.#cabin.send(0, { ...BOAT, z: BOAT.z - FRONT }, way);
  }
  step(dt: number) {
    this.#time += dt;
    const t = this.#time;
    if (this.#trip === "loads" && t > this.#loads) this.#sails();
    else if (this.#trip === "sails") {
      // Water splashes where it goes through the fall.
      const k = Math.min(1, Math.max(0, (t - RISES * 0.5) / SAILS));
      const bow = BOAT.z + (BEHIND - BOAT.z) * k * k * (3 - 2 * k) - 3.7;
      if (bow < FALL && k < 0.97) this.#splash(dt);
      else this.#dry();
      if (k >= 1) this.#back();
    } else if (this.#trip === "back") {
      const k = (t - AWAY) / (SAILS * 0.9);
      if (k > 0 && k < 0.45) this.#splash(dt);
      else this.#dry();
      if (k > 0.86) for (const m of this.#bridge) m.send(0, BRIDGE, { long: RISES });
      if (k > 1) this.#trip = "home";
    }
    for (const m of this.#all) m.step(dt);
  }
  #dry() {
    if (this.#wet) for (let i = 0; i < SPRAY; i++) this.#spray.send(i, null, { long: 0.5 });
    this.#wet = 0;
  }
  #splash(dt: number) {
    const was = Math.floor(this.#wet / 0.11);
    this.#wet += dt;
    const now = Math.floor(this.#wet / 0.11);
    if (now === was) return;
    const i = now % SPRAY;
    const x = BOAT.x + (((now * 29) % 11) / 5 - 1) * 1.7;
    const up = 0.6 + ((now * 17) % 7) * 0.3;
    this.#spray.put(i, { x, y: -0.5, z: FALL + 0.5, size: 0.45 });
    this.#spray.send(i, { x: x * 1.25, y: up, z: FALL + 1, size: 1.7 }, { long: 0.55 });
    // The one that came before it is gone by now.
    this.#spray.send((i + SPRAY - 5) % SPRAY, null, { long: 0.4 });
  }
  dispose() {
    for (const m of this.#all) m.dispose();
    this.#map.dispose();
  }
}
/** What goes to the boat, and from where. */
interface Cargo {
  tens: readonly Stand[];
  ones: readonly Stand[];
}

/** The quay where carts are loaded, the same on each. */
export class Quay {
  readonly group = new T.Group();
  readonly glows = new T.Group();
  readonly #ones: Many;
  readonly #tens: Many;
  readonly #tags: Many;
  readonly #carts: Many;
  readonly #boat: Boat;
  readonly #ghosts: Many;
  readonly #all: Many[];
  readonly #map: T.Texture[];
  /** How many single ones and how many big ones there are now. */
  #have = { ones: 0, tens: 0 };
  #now: Freight | null = null;
  /** What is on the carts waits for the boat to come back, or has gone with it. */
  #goes: "waits" | "gone" | null = null;
  #far = 0;
  readonly #calm: boolean;

  constructor(stage: Stage) {
    const { data, scene } = stage;
    this.#calm = stage.calm;
    this.#ones = Many.of(stage, "crate", MOST.ones);
    this.#tens = Many.of(stage, "crate", MOST.tens);
    this.#carts = Many.of(stage, "hand-cart", 4, (low) => low.y < 0.5 || low.x < -1.2);
    const ten = drawn(300, 220, (c, w, h) => {
      c.fillStyle = "#f4ead0";
      c.strokeStyle = "#3a2a1c";
      c.lineWidth = 9;
      c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 26);
      c.fill();
      c.stroke();
      c.fillStyle = "#2c5f6b";
      c.font = `800 168px ${sign.font}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("10", w / 2, h * 0.54);
    });
    const edges = drawn(240, 240, (c, w) => {
      c.strokeStyle = "#ff8a6a";
      c.shadowColor = "#ff5a3c";
      c.shadowBlur = 16;
      c.lineWidth = 11;
      c.setLineDash([30, 20]);
      c.strokeRect(20, 20, w - 40, w - 40);
      c.setLineDash([]);
      c.fillStyle = "rgba(255,110,80,.16)";
      c.fillRect(20, 20, w - 40, w - 40);
    });
    this.#map = [ten, edges];
    // On the front of a big crate, which is as large as a small one before it grows.
    const tags = () =>
      new Many(
        stage,
        flat(0.54, 0.4).translate(0, 0.39, 0.425),
        scene.painted(ten, { holes: true }),
        MOST.tens,
      );
    this.#tags = tags();
    this.#boat = new Boat(stage, tags);
    this.#ghosts = new Many(stage, flat(0.86, 0.86).translate(0, 0.39, 0.4), bright(edges), MOST.ghosts);
    this.#ghosts.mesh.renderOrder = 6;
    this.glows.add(this.#ghosts.mesh, this.#boat.glows);
    this.#all = [this.#ones, this.#tens, this.#tags, this.#carts, this.#ghosts];
    this.group.add(...this.#all.filter((m) => m !== this.#ghosts).map((m) => m.mesh), this.#boat.group);
    // Nobody walks through the carts, nor through what stands before them.
    data.walk.boxes.push([0, 12.3, 0, 3.5, 1.1], [0, 14, 0, 2.7, 0.6]);
  }
  /** Everything goes where it belongs now. `new_`: another task, with other crates and carts. */
  show(f: Freight, begins: boolean) {
    const was = this.#now;
    this.#now = f;
    const given = (by: "tens" | "ones") => f.each[by] * f.carts;
    const loose = (by: "tens" | "ones") =>
      f.short?.by === by ? f.short.carts.reduce((a, b) => a + b, 0) : 0;
    const have = { tens: given("tens") + f.left.tens, ones: given("ones") + f.left.ones };
    if (begins) {
      for (let i = 0; i < 4; i++) {
        const x = cartAt(i, f.carts);
        const side = x < 0 ? -1 : 1;
        // The last ones roll away to the sides, and the next ones come from there.
        if (i < f.carts) this.#carts.put(i, { x: x + side * 9, y: 0, z: CARTS, turn: -Math.PI / 2 });
        this.#carts.send(i, i < f.carts ? { x, y: 0, z: CARTS, turn: -Math.PI / 2 } : null, {
          long: 1.1,
          after: 0.1,
        });
      }
      for (let i = 0; i < MOST.ones; i++) this.#ones.put(i, null);
      for (let i = 0; i < MOST.tens; i++) for (const m of [this.#tens, this.#tags]) m.put(i, null);
      this.#goes = null;
    } else if (was && have.ones > this.#have.ones) {
      // Big ones were opened: ten come out of each.
      for (let i = this.#have.ones; i < have.ones; i++) {
        const box = this.#tens.goal(Math.floor((i - this.#have.ones) / 10));
        this.#ones.put(i, { ...box, y: box.y + 0.2, size: 0.3 });
      }
    }
    for (const by of ["tens", "ones"] as const) {
      const many = by === "tens" ? this.#tens : this.#ones;
      const total = have[by];
      const [onCarts, tries] = [given(by), loose(by)];
      const most = by === "tens" ? MOST.tens : MOST.ones;
      const before = was ? was.each[by] * was.carts + (was.short?.by === by ? sum(was.short.carts) : 0) : 0;
      for (let id = 0; id < most; id++) {
        // The last one of what stands apart goes first.
        const o = total - 1 - id;
        let to: Stand | null = null;
        let after = 0;
        if (o >= 0 && o < onCarts) {
          to = this.#pile(f, by, o % f.carts, Math.floor(o / f.carts));
          after = Math.max(0, o - before) * 0.055;
        } else if (o >= 0 && o < onCarts + tries && f.short) {
          let [cart, high] = [0, o - onCarts];
          while (high >= (f.short.carts[cart] ?? 99)) high -= f.short.carts[cart++] ?? 0;
          to = this.#pile(f, by, cart, f.each[by] + high);
          after = (o - onCarts) * 0.07;
        } else if (o >= 0) to = apart(id, by, f.left[by] - tries, f.left.tens);
        const way = { after, long: 0.5, high: to && after + 1 && to.y > 0.5 ? 1.1 : 0.35 };
        many.send(id, to, way);
        if (by === "tens") this.#tags.send(id, to, way);
      }
    }
    this.#have = have;
    let g = 0;
    f.short?.carts.forEach((got, cart) => {
      for (let h = got; h < (f.short?.gave ?? 0) && g < MOST.ghosts; h++)
        this.#ghosts.send(
          g++,
          this.#pile(f, f.short?.by ?? "ones", cart, f.each[f.short?.by ?? "ones"] + h),
          {
            after: 0.7,
            long: 0.3,
          },
        );
    });
    for (; g < MOST.ghosts; g++) this.#ghosts.send(g, null, { long: 0.15 });
  }
  #pile({ carts, each }: Freight, by: "tens" | "ones", cart: number, high: number): Stand {
    const x = cartAt(cart, carts);
    return by === "tens"
      ? { x, y: BED + high * HIGH * BIG, z: CARTS + 0.32, turn: off(cart + high), size: BIG }
      : {
          x: x + off(high + cart) * 2,
          y: BED + each.tens * HIGH * BIG + high * HIGH,
          z: CARTS + 0.5,
          turn: off(cart * 3 + high),
        };
  }
  /** So many of the crates give light, those on the carts first, as if somebody counted them. Null: none does. */
  count(many: number | null, hue: Hue) {
    const { ones, tens } = this.#have;
    let left = many ?? 0;
    // The last ones are on the carts.
    for (let id = tens - 1; id >= 0; id--) {
      const on = left >= 10;
      if (on) left -= 10;
      for (const m of [this.#tens, this.#tags]) m.glow(id, on ? hue : null, m === this.#tags ? 0.2 : 0.75);
    }
    for (let id = ones - 1; id >= 0; id--) this.#ones.glow(id, left-- > 0 ? hue : null, 0.75);
  }
  /** What was added up to too much: one more would have to be on every cart. Nothing of it stays for the next answer. */
  lacks(many: number) {
    const f = this.#now;
    if (!f) return;
    for (let i = 0; i < MOST.ghosts; i++)
      if (i < Math.min(many, f.carts))
        this.#ghosts.send(i, this.#pile(f, "ones", i, f.each.ones), { after: 0.3, long: 0.3 });
      else this.#ghosts.send(i, null, { long: 0.15 });
  }
  /** Everything is counted, and what is on the carts goes to the boat. What was left over stays. */
  sail() {
    this.#goes ??= "waits";
  }
  #load() {
    const f = this.#now;
    if (!f || this.#goes !== "waits" || !this.#boat.free) return;
    this.#goes = "gone";
    const on = (by: "tens" | "ones") => {
      const last = this.#have[by] - 1;
      const many = f.each[by] * f.carts;
      // From the top of every pile down, so that nothing is pulled out from under another.
      return Array.from({ length: many }, (_, k) => last - (many - 1 - k));
    };
    const [tens, ones] = [on("tens"), on("ones")];
    this.#boat.take({
      tens: tens.map((id) => this.#tens.goal(id)),
      ones: ones.map((id) => this.#ones.goal(id)),
    });
    for (const id of tens) for (const m of [this.#tens, this.#tags]) m.put(id, null);
    for (const id of ones) this.#ones.put(id, null);
  }
  /** Where the light of the player goes to. */
  get aim(): [x: number, y: number, z: number] {
    return [0, 0.6, 14.4];
  }
  step(dt: number) {
    this.#load();
    for (const m of this.#all) m.step(dt);
    this.#boat.step(dt);
    // As long as the boat goes to the fall one looks after it. Whoever goes on is back at the carts.
    const to = this.#goes === "gone" && this.#boat.going ? 1 : 0;
    this.#far += (to - this.#far) * (this.#calm ? 1 : 1 - Math.exp(-dt * 2.2));
  }
  shot(x: number, upright: boolean): Shot {
    const mix = (a: number, b: number) => a + (b - a) * this.#far;
    return upright
      ? { from: [x * 0.06, mix(6.7, 7.6), 24.9], to: [x * 0.04, 0.9, mix(11, 1.5)], fov: mix(67, 60) }
      : { from: [x * 0.2, mix(5.4, 6.6), 23.4], to: [x * 0.1, mix(1.5, 1), mix(11, 5)], fov: mix(47, 50) };
  }
  dispose() {
    for (const m of this.#all) m.dispose();
    this.#boat.dispose();
    for (const t of this.#map) t.dispose();
  }
}
const BOAT = { x: 0.2, y: -0.78, z: 5.5, turn: 1.57 };
/** Its cabin stands so far further to the front than it was made, so that one sees the open deck from the quay. */
const FRONT = 4.2;
const inCabin = (low: T.Vector3, high: T.Vector3) => low.y > 0.54 && high.x < -1.5;
const BRIDGE = { x: 0, y: 0, z: -7 };
const sum = (a: readonly number[]) => a.reduce((s, v) => s + v, 0);
/** What isn't on a cart stands in rows before them. `many`: how many of them there are, so that they stand in the middle. */
function apart(i: number, by: "tens" | "ones", many: number, tens: number): Stand {
  if (by === "tens") {
    const row = Math.min(5, many);
    return {
      x: ((i % 5) - (row - 1) / 2) * 1.14,
      y: Math.floor(i / 5) * HIGH * BIG,
      z: 13.75,
      turn: off(i),
      size: BIG,
    };
  }
  const row = Math.min(6, many);
  // Before the big ones there is room for one row only.
  const deep = tens ? 1 : 2;
  return {
    x: ((i % 6) - (row - 1) / 2) * 0.88,
    y: Math.floor(i / 6 / deep) * HIGH,
    z: 14.5 - (Math.floor(i / 6) % deep) * 0.86,
    turn: off(i + 2) * 2,
  };
}
