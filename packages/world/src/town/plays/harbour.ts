import * as T from "three";
import type { Shot, Stage } from "../live";
import type { Hue } from "./paint";
import { sign } from "./paint";
import type { Takes } from "./play";
import { drawn, flat, Many, type Stand } from "./things";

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
/** A little out of line, as if somebody had put them there. */
const off = (i: number) => (((i * 37) % 7) - 3) * 0.012;

/** The boat in the middle and its barrels move, and two bollards make room for the carts. */
export const harbourTakes: Takes = {
  barge: ([x = 0]) => Math.abs(x) < 3,
  barrel: ([x = 0, , z = 0]) => Math.abs(x) < 3 && z > 3,
  bollard: ([x = 0]) => Math.abs(x) < 4,
};

/** The quay where carts are loaded, the same on each. */
export class Quay {
  readonly group = new T.Group();
  readonly glows = new T.Group();
  readonly #ones: Many;
  readonly #tens: Many;
  readonly #tags: Many;
  readonly #carts: Many;
  readonly #boat: Many;
  readonly #ghosts: Many;
  readonly #all: Many[];
  readonly #map: T.Texture[];
  /** How many single ones and how many big ones there are now. */
  #have = { ones: 0, tens: 0 };
  #now: Freight | null = null;

  constructor(stage: Stage) {
    const { data, scene } = stage;
    this.#ones = Many.of(stage, "crate", MOST.ones);
    this.#tens = Many.of(stage, "crate", MOST.tens);
    this.#carts = Many.of(stage, "hand-cart", 4, (low) => low.y < 0.5 || low.x < -1.2);
    this.#boat = Many.of(stage, "barge", 1);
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
    this.#tags = new Many(
      stage,
      flat(0.54, 0.4).translate(0, 0.39, 0.425),
      scene.painted(ten, { holes: true }),
      MOST.tens,
    );
    const ghost = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: edges } },
      vertexShader:
        "varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: "varying vec2 vU;uniform sampler2D map;void main(){gl_FragColor=texture2D(map,vU);}",
    });
    this.#ghosts = new Many(stage, flat(0.86, 0.86).translate(0, 0.39, 0.4), ghost, MOST.ghosts);
    this.#ghosts.mesh.renderOrder = 6;
    this.glows.add(this.#ghosts.mesh);
    this.#all = [this.#ones, this.#tens, this.#tags, this.#carts, this.#boat, this.#ghosts];
    this.group.add(...this.#all.filter((m) => m !== this.#ghosts).map((m) => m.mesh));
    // Nobody walks through the carts, nor through what stands before them.
    data.walk.boxes.push([0, 12.3, 0, 3.5, 1.1], [0, 14, 0, 2.7, 0.6]);
    this.#boat.put(0, BOAT);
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
      this.#boat.send(0, BOAT, { long: 2.4 });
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
  /** What was added up to too much: one more would have to be on every cart. */
  lacks(many: number) {
    const f = this.#now;
    if (!f) return;
    for (let i = 0; i < Math.min(many, f.carts); i++)
      this.#ghosts.send(i, this.#pile(f, "ones", i, f.each.ones), { after: 0.3, long: 0.3 });
  }
  /** Everything is counted, and the boat sets out. */
  sail() {
    this.#boat.send(0, { ...BOAT, z: BOAT.z - 5.6 }, { long: 4.5, after: 0.5 });
  }
  /** Where the light of the player goes to. */
  get aim(): [x: number, y: number, z: number] {
    return [0, 0.6, 14.4];
  }
  step(dt: number) {
    for (const m of this.#all) m.step(dt);
  }
  shot(x: number, upright: boolean): Shot {
    return upright
      ? { from: [x * 0.06, 6.7, 24.9], to: [x * 0.04, 0.9, 11], fov: 64 }
      : { from: [x * 0.2, 5.4, 23.4], to: [x * 0.1, 1.5, 11], fov: 47 };
  }
  dispose() {
    for (const m of this.#all) m.dispose();
    for (const t of this.#map) t.dispose();
  }
}
const BOAT = { x: 0.2, y: -0.78, z: 4.4, turn: 1.57 };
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
