import * as T from "three";
import type { Doer, Doing } from "../characters/strike";
import type { Lifted, Live, Stage, View } from "../town/live";
import { AT, cleared } from "./basin";
import { Cart, AT as RAILS, type Rails } from "./cart";
import { Earth, MIDDLE } from "./earth";
import { ground, moon, sky } from "./ground";
import { type Hour, hour, type Orchard } from "./light";
import { fallen, step } from "./motion";
import { Moves } from "./moves";
import { Ouch, type Wonder } from "./ouch";
import { Circles } from "./rings";
import type { Leaps, Ruler } from "./ruler";
import { AT as BOARD, Slope, type Tilt } from "./slope";
import { Bodies, type Body, built, Dashes, Line } from "./things";
import { hanging, trees } from "./trees";
import { type Dense, type Idea, Water, type Wets } from "./water";
import { type Word, Words } from "./words";

/** What hangs on the long branch: an apple beside a ball of iron, two apples on a string beside one, or an apple alone. */
export type Hangs = "iron" | "twins" | "apple";
/** What hangs there this time. */
export interface Drop {
  /** How many times as heavy as the apple the ball of iron is. */
  times?: number;
  /** How many are tied together. */
  tied?: number;
  /** The single apple is to the right. */
  swapped?: boolean;
  /** How much every line between two moments stands for. */
  unit?: number;
}
/** What is seen when nothing moves, for whoever comes back to the middle of it. */
export interface Scene {
  hour: "noon" | "dusk" | "night";
  /** What the board further up shows. */
  tilt?: Tilt | null;
  /** The cart across from it. */
  rails?: Rails | null;
  hangs: Hangs | null;
  drop?: Drop;
  /** How many moments of the fall stay in the air, from 0 to 4. */
  fell: number;
  /** What is tried in the water, whether it fell in already, and the point that is open. */
  water?: Wets | null;
  wet?: boolean;
  idea?: Idea | null;
  /** How much somebody guessed for the next moment. */
  guess?: number | null;
  /** The ruler that one jumps beside, and the world it stands in. */
  leaps?: Leaps | null;
  /** The ways around the earth that were tried. */
  speeds?: readonly number[];
}

/** From where things fall, and how far the smallest step of a fall is: sixteen of them are the whole way down. */
const FROM = 3.95;
const UNIT = 0.2375;
const Z = -3.7;
/** The apple is to the left, and what falls beside it to the right. */
const SIDES = { a: -0.95, b: 0.3 };
const SIZE = { apple: 0.125, small: 0.072 };
/** A ball of iron as big as the apple is so many times as heavy. */
const IRON = 7.87 / 0.84;
/** How long the whole fall takes here, in seconds. It is hardly slower than the real one, which is 0.9. */
const FALL = 1.25;
const BRANCH = 4.55;
/** Those that are drawn before anybody throws, so that nothing stops when the first one flies. */
const SPEEDS = [5, 8, 12];
/** How long one time around the small earth takes, in seconds. */
const ROUND = 5.2;
/** Where somebody stands to be hit on the head, which is so high, and looks at us. */
const UNDER = { x: -0.1, z: -1.1, head: 1.66 };

const basin = {
  wide: { from: [AT.x + 7, 2.2, AT.z], to: [AT.x, 1.24, AT.z], fov: 45 },
  // Far enough for the points at both sides to be beside it.
  tall: { from: [AT.x + 7.9, 2.6, AT.z], to: [AT.x, 1.4, AT.z], fov: 65 },
} satisfies View;

const board = {
  wide: { from: [BOARD.x - 7, 2.2, BOARD.z], to: [BOARD.x, 1.24, BOARD.z], fov: 45 },
  tall: { from: [BOARD.x - 7.9, 2.5, BOARD.z], to: [BOARD.x, 1.2, BOARD.z], fov: 57 },
} satisfies View;

/** The cart is seen from the board, which isn't drawn meanwhile. `aside`: to the left, where it goes. */
const cart = (aside: number, fov: { wide: number; tall: number }) => {
  const z = RAILS.z + aside;
  return {
    wide: { from: [RAILS.x + 6.8, 2.3, z], to: [RAILS.x, 1.02, z], fov: fov.wide },
    tall: { from: [RAILS.x + 7.15, 2.4, z], to: [RAILS.x, 1.78, z], fov: fov.tall },
  } satisfies View;
};
/**
 * The same from the other side, for a cart that goes to the right. `z`: what it is mirrored around. `tall`: how much further to
 * the left a tall picture is, and `stand`: how much nearer to the cart one stands, because of the points at that side.
 */
const other = (v: View, z: number, { tall: more = 0, stand: near = 0 } = {}): View => {
  const shot = ({ from, to, fov }: View["wide"], left = 0): View["wide"] => ({
    from: [from[0], from[1], 2 * z - from[2] + left],
    to: [to[0], to[1], 2 * z - to[2] + left],
    fov,
  });
  type At = [x: number, z: number, turn: number];
  const turned = ([x, at, turn]: At, left = 0): At => [x, 2 * BOARD.z - at + left, -Math.PI - turn];
  const { wide, tall, stand } = v;
  return { ...v, wide: shot(wide), tall: shot(tall, more), stand: stand && { wide: turned(stand.wide, -near), tall: turned(stand.tall, more) } }; // biome-ignore format: in a line
};
/** So close to one of the two across from one another the camera would stand in it. */
const CLEAR = { x: 1.75, z: 2.4 };

/** What the camera looks at. In a tall picture the words are over the upper fifth. */
export const views = {
  /** All of the way, from the orchard up to the moon. It is in front of the gate that one came through, and not over it. */
  way: {
    wide: { from: [0, 2.2, 11.2], to: [0, 2.9, -14], fov: 60 },
    tall: { from: [0, 2.3, 12.4], to: [0, 3.7, -14], fov: 66 },
  },
  legend: {
    wide: { from: [1.5, 1.6, 3.9], to: [0.55, 1.12, -1.1], fov: 36 },
    tall: { from: [0.25, 1.6, 3.9], to: [-0.02, 1.52, -1.1], fov: 46 },
    stand: { wide: [UNDER.x, UNDER.z, 0], tall: [UNDER.x, UNDER.z, 0] },
  },
  fall: {
    wide: { from: [0.1, 2.55, 2.1], to: [0.1, 2.45, Z], fov: 54 },
    tall: { from: [0.1, 2.5, 3.3], to: [0.12, 2.42, Z], fov: 58 },
    stand: { wide: [2.0, -3.5, Math.PI - 0.5], tall: [1.32, -3.2, Math.PI - 0.6] },
  },
  earth: {
    wide: { from: [0, 2.9, -5.2], to: [0, 2.65, MIDDLE.z], fov: 54 },
    tall: { from: [0, 2.9, -5.8], to: [0, 2.3, MIDDLE.z], fov: 60 },
    stand: { wide: [1.95, -11.7, Math.PI - 0.5], tall: [1.1, -11.9, Math.PI - 0.35] },
  },
  /** The water, and the circles before it. One sees it in the same way while things fall in. */
  water: {
    ...basin,
    free: true,
    circles: true,
  },
  /** The board, seen in the same way from the other side. */
  slope: { ...board, free: true, circles: true },
  /** While one chooses, from a little higher. Whoever plays comes to stand beside the circles, and walks from there. */
  cart: {
    wide: { from: [RAILS.x + 7.3, 3.0, BOARD.z], to: [RAILS.x, 0.56, BOARD.z], fov: 36 },
    tall: { from: [RAILS.x + 7.9, 3.4, BOARD.z - 0.17], to: [RAILS.x, 1.12, BOARD.z - 0.17], fov: 61 },
    stand: {
      wide: [-1.75, BOARD.z - 1.85, -0.5 - Math.PI / 2],
      tall: [-1.75, BOARD.z - 1.46, -0.35 - Math.PI / 2],
    },
    free: true,
    circles: true,
  },
  /** Whoever plays stands at the side, whole, and in a narrow picture out of it. */
  rolls: {
    wide: cart(0.2, { wide: 33, tall: 60 }).wide,
    tall: cart(0.04, { wide: 33, tall: 60 }).tall,
    stand: {
      wide: [-1.75, BOARD.z - 1.8, -0.5 - Math.PI / 2],
      tall: [-1.75, BOARD.z - 1.9, -0.55 - Math.PI / 2],
    },
  },
  apart: {
    ...cart(0.04, { wide: 33, tall: 60 }),
    stand: {
      wide: [-1.75, BOARD.z - 1.9, -0.5 - Math.PI / 2],
      tall: [-1.75, BOARD.z - 1.9, -0.55 - Math.PI / 2],
    },
  },
  slides: {
    wide: { from: [BOARD.x - 5.7, 2.8, BOARD.z], to: [BOARD.x, 1.85, BOARD.z], fov: 40 },
    tall: { from: [BOARD.x - 6.3, 2.9, BOARD.z - 0.12], to: [BOARD.x, 1.95, BOARD.z - 0.12], fov: 66 },
    // Whoever plays goes aside so far that nothing of it is hidden.
    stand: { wide: [1.7, BOARD.z + 2.7, 0.5 + Math.PI / 2], tall: [1.9, BOARD.z + 2.6, 0.35 + Math.PI / 2] },
  },
  /** On the way from the water up to the board, and to the small earth: where one goes next. */
  ahead: {
    wide: { from: [-0.9, 2.5, -3.4], to: [1.7, 1.2, -10.3], fov: 54 },
    tall: { from: [-1.3, 2.7, -2.4], to: [2.5, 1.2, -10.3], fov: 62 },
    free: true,
  },
  /** Whoever chose steps aside, so that nothing of it is hidden. */
  drop: {
    ...basin,
    stand: { wide: [-1.5, AT.z - 1.95, 0.5 - Math.PI / 2], tall: [-2.1, AT.z - 1.27, 0.35 - Math.PI / 2] },
  },
  /** While one chooses: what it is about, and all of the circles over the controls. */
  tree: {
    wide: { from: [0.1, 2.6, 2.6], to: [0.1, 2.0, Z], fov: 62 },
    tall: { from: [0.05, 3.0, 5.2], to: [0.05, 1.6, Z], fov: 58 },
    free: true,
    circles: true,
  },
  /** Before the ruler, and the worlds that one may go to. */
  leap: {
    wide: { from: [-2.75, 2.5, -2.05], to: [3.9, 1.5, -2.05], fov: 54 },
    tall: { from: [-2.75, 3.0, -2.05], to: [3.9, 1.75, -2.05], fov: 73 },
    // At the side, so that nobody hides what there is to choose.
    stand: { wide: [1.6, -4.3, Math.PI / 2], tall: [1.9, -3.5, Math.PI / 2] },
    free: true,
    circles: true,
  },
  hill: {
    wide: { from: [0, 3.0, -5.0], to: [0, 2.35, MIDDLE.z], fov: 60 },
    tall: { from: [0, 3.3, -2.6], to: [0, 1.7, MIDDLE.z], fov: 60 },
    free: true,
    circles: true,
  },
} satisfies Record<string, View>;
/** The same of the cart while its mouth points to the left, and it goes to the right. */
export const mirrored = {
  cart: other(views.cart, BOARD.z, { tall: 0.14 }),
  rolls: other(views.rolls, RAILS.z, { stand: 0.28 }),
  apart: other(views.apart, RAILS.z),
} satisfies Partial<Record<keyof typeof views, View>>;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const down = (units: number) => FROM - units * UNIT;

/** What happens in the orchard. It knows nothing about right and wrong: the game says what to show. */
export class Physics implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings = new Circles();
  /** Told at every picture, for whoever has to look where the player is. */
  every: (() => void) | null = null;
  readonly now: Hour;
  readonly #o: Stage;
  readonly #sky: T.Mesh;
  readonly #moon: T.Mesh;
  readonly #halo: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #apples: Bodies;
  readonly #iron: Bodies;
  readonly #strings = [0, 1, 2].map(() => new Line("#efe3c4", 0.008));
  readonly #levels = [0, 1, 2, 3, 4].map(() => new Line("#fff3cf", 0.006, true));
  readonly #dashes = new Dashes("#ffd76a", 0.014, 16);
  readonly #mark = new Line("#8fd0ff", 0.018, true);
  readonly #words = new Words();
  readonly earth: Earth;
  readonly water: Water;
  readonly slope: Slope;
  readonly cart: Cart;
  readonly ruler: Ruler;
  /** Told in the dark, between two worlds. */
  cuts: (() => void) | null = null;
  #world: string | null = null;
  #lifted: Lifted | null = null;
  /** All of the orchard. In another world it isn't there. */
  readonly #home = new T.Group();
  /** What is far along the way is drawn more simply. */
  readonly #far: (z: number) => void;
  readonly #moves = new Moves();

  // What is there now.
  #hangs: Hangs | null = null;
  #drop: Drop = {};
  /** How long it has been falling, in moments. */
  #t = 0;
  #shown = 0;
  #guess: number | null = null;
  #speeds: readonly number[] = [];
  /** What is thrown now, and how far along its way it is. */
  #flies: { speed: number; k: number } | null = null;
  #hit: { at: T.Vector3; turn: number } | null = null;
  #wonder: Wonder = { much: 0 };
  /** Around and around at this speed, as long as nothing else is asked. */
  #keeps: number | null = null;
  /** One that fell down to the earth lies there, until the next one is thrown. */
  #lies: number | null = null;

  /** `Made`: the ruler and its worlds, which are a file of their own. */
  constructor(o: Stage, dense: Dense, Made: typeof Ruler) {
    this.#o = o;
    const { scene, tex, data, parts } = o;
    const orchard = cleared((data as unknown as { orchard: Orchard }).orchard);
    const now = hour(orchard);
    this.now = now;
    this.#sky = sky(tex, now);
    this.#moon = moon(now);
    const land = parts.find((p) => p.name === "land");
    if (!land) throw new Error("the orchard has no ground");
    const { stones, lamps } = built(parts, orchard, tex, now);
    const grown = trees(parts, orchard, tex, now);
    this.#far = (z) => {
      stones.seen(z);
      grown.seen(z);
    };
    this.#halo = lamps.halo;
    this.#apples = new Bodies("apple", 24, now);
    this.#iron = new Bodies("iron", 12, now);
    // Those in the trees never move, and nobody comes close to them.
    const far = new Bodies("apple", 400, now, false);
    far.set(hanging(orchard).map((at, i) => ({ at, size: 0.07, lean: Math.sin(i * 3.1) * 0.2, turn: i })));
    this.earth = new Earth(tex.globe, now, SPEEDS);
    this.water = new Water(now, dense, o.calm);
    this.slope = new Slope(now, o.calm);
    this.cart = new Cart(now, o.calm);
    this.ruler = new Made(now, tex, tex.beyond);
    if (data.gates.some((g) => g.to === "fractions")) this.ruler.leads = "אל רחוב השברים";
    this.#home.add(
      this.#sky,
      this.#moon,
      ...ground(land, tex, now, orchard),
      ...grown.meshes,
      ...stones.meshes,
      lamps.mesh,
      lamps.halo,
      far.mesh,
      this.#apples.mesh,
      this.#iron.mesh,
      ...[...this.#strings, ...this.#levels, this.#dashes, this.#mark].map((l) => l.mesh),
      this.earth.group,
      this.water.group,
      this.slope.group,
      this.cart.group,
    );
    this.glows.push(this.#home, this.ruler.group, this.#words.group);
    scene.scene.add(...this.glows);
    this.#words.ready([1, 3, 5, 7].map((n) => ({ key: "gap", text: `${n}`, gold: true })));
  }

  // ---- What the game asks for. Each of them is over when it was seen

  /** At once, without any motion. */
  set({
    hour,
    tilt = null,
    rails = null,
    hangs,
    drop = {},
    fell,
    water = null,
    wet = false,
    idea = null,
    guess = null,
    speeds = [],
    leaps = null,
  }: Scene) {
    this.halt();
    const night = hour === "night";
    this.now.night.value = night ? 1 : 0;
    this.now.dusk.value = hour === "dusk" ? 1 : 0;
    this.slope.set(tilt);
    this.cart.set(rails);
    this.ruler.set(leaps);
    this.#world = leaps?.world ?? null;
    this.#home.visible = !this.#world;
    this.#lifted = null;
    this.ruler.up = this.ruler.press = this.ruler.dark = 0;
    this.#hangs = hangs;
    this.#drop = drop;
    this.#t = fell;
    this.#shown = 1;
    this.#guess = guess;
    this.#speeds = speeds;
    this.#flies = null;
    this.#hit = null;
    this.#wonder.much = 0;
    this.earth.grown = night ? 1 : 0;
    this.earth.clear();
    for (const s of speeds) this.earth.draw(s, 1);
    this.#keeps = speeds.find((v) => this.earth.ends(v) === "round") ?? null;
    this.#lies = null;
    this.water.set(water, wet, idea);
  }
  /** From what is seen now to another beginning, without a cut. */
  async to(next: Scene) {
    this.halt();
    const { night, dusk } = this.now;
    const was = { night: night.value, dusk: dusk.value, shown: this.#shown, grown: this.earth.grown };
    const dark = next.hour === "night" ? 1 : 0;
    const late = next.hour === "dusk" ? 1 : 0;
    // To another world it goes dark, and there one is somewhere else.
    if ((next.leaps?.world ?? null) !== this.#world) {
      await this.#move(0.45, (k) => {
        this.ruler.dark = k;
      });
      this.set(next);
      this.cuts?.();
      void this.#move(0.7, (k) => {
        this.ruler.dark = 1 - k;
      }).then(() => {
        this.ruler.dark = 0;
      });
      return;
    }
    const back = this.cart.go(next.rails ?? { far: 0, full: 1 });
    await this.#move(dark === was.night && late === was.dusk ? 0.5 : 2.2, (k) => {
      night.value = mix(was.night, dark, ease(0, 1, k));
      dusk.value = mix(was.dusk, late, ease(0, 1, k));
      this.#shown = was.shown * (1 - ease(0, 0.45, k));
      this.earth.grown = mix(was.grown, dark, ease(dark ? 0.35 : 0, 1, k));
    });
    await back;
    const { much } = this.#wonder;
    this.set(next);
    this.#wonder.much = much;
    void this.#move(0.5, (k) => {
      this.#shown = ease(0, 1, k);
      this.#wonder.much = much * (1 - k);
    });
  }
  /** Whatever was being shown is over at once, for whoever walks away in the middle of it. */
  halt() {
    this.#moves.halt();
    this.#lifted = null;
  }
  /** As the story is told: an apple on the head. Nobody is hurt, and somebody begins to wonder. */
  async legend() {
    const { x, z, head } = UNDER;
    const [top, low] = [5.2, head + 0.15];
    const hit = { at: new T.Vector3(x, top, z), turn: 0 };
    this.#hit = hit;
    await this.#move(0.85, (k) => {
      hit.at.y = mix(top, low, k * k);
    });
    void this.#move(0.5, (k) => {
      this.#wonder.much = ease(0, 1, k);
    });
    // It jumps to the side, falls, and rolls out.
    await this.#move(1.05, (k) => {
      const t = k * 1.05;
      hit.at.set(x + 0.3 * t + 0.04, Math.max(0.1, low + 1.9 * t - 4.6 * t * t), z + 0.34 * t);
      hit.turn = -t * 7;
    });
    const from = hit.at.clone();
    await this.#move(0.7, (k) => {
      const e = ease(0, 1, k) * (2 - k) * 0.5 + k * 0.25;
      hit.at.set(from.x + 0.06 * e, 0.1 + 0.07 * Math.abs(Math.sin(k * Math.PI)) * (1 - k), from.z + 0.1 * e);
      hit.turn = -7.3 - e * 2.6;
    });
  }
  /** What the player does with its body here. */
  readonly wonders = (o: Doer): Doing => new Ouch(o, this.#wonder);
  /** Everything that hangs there falls, from where it is now to the end of so many moments. */
  async fall(to = 4) {
    const from = this.#t;
    await this.#move((FALL * (to - from)) / 4, (k) => {
      this.#t = mix(from, to, k);
    });
  }
  /** What was guessed lies there as a line of light, to be compared with. */
  async guess(units: number) {
    this.#guess = units;
    await this.#move(0.9, () => {});
  }
  /** The spring is pressed down and throws whoever stands on it so high. They are in the air for so many seconds. */
  async leap(high: number, lasts: number) {
    const { ruler } = this;
    await this.#move(0.42, (k) => {
      this.#lifted = { high: 0, way: null };
      ruler.press = -Math.sin(Math.min(1, k * 1.15) * Math.PI * 0.5);
    });
    await this.#move(lasts, (k) => {
      // What is thrown up loses as much speed in every moment, so that this is exactly how high it is.
      const up = 4 * high * k * (1 - k);
      this.#lifted = { high: up, way: k };
      ruler.up = up;
      const t = k * lasts;
      ruler.press = t < 0.9 ? 1.4 * Math.exp(-5 * t) * Math.cos(24 * t) : 0;
    });
    this.#lifted = null;
    ruler.up = ruler.press = 0;
  }
  lifts = () => this.#lifted;
  get elsewhere() {
    return !!this.#world;
  }
  /** Somebody throws an apple from the mountain. */
  async throwAt(speed: number) {
    const fly = { speed, k: 0 };
    this.#flies = fly;
    this.#keeps = null;
    this.#lies = null;
    this.#speeds = this.#speeds.filter((s) => s !== speed);
    this.earth.draw(speed, 0);
    await this.#move(Math.max(0.6, ROUND * this.earth.long(speed)), (k) => {
      fly.k = k;
      this.earth.draw(speed, k);
    });
    this.#speeds = [...this.#speeds, speed];
    this.#flies = null;
    const ends = this.earth.ends(speed);
    if (ends === "round") this.#keeps = speed;
    if (ends === "lands") this.#lies = speed;
  }

  // ---- Every moment

  step(
    dt: number,
    eye: T.Vector3,
    camera: T.PerspectiveCamera,
    [, h, pixels]: readonly [number, number, number],
  ) {
    const { calm } = this.#o;
    const { time } = this.now;
    if (!calm) time.value += dt;
    this.#moves.step(dt, calm);
    this.#sky.position.copy(eye);
    // At night it is beside the words of a wide picture, and not behind them.
    const aside = camera.aspect < 1 ? 0 : this.now.night.value * 44;
    this.#moon.position.set(-18 - aside, 41, -119).add(eye);
    this.#moon.scale.setScalar(8.5);
    this.#moon.lookAt(eye);
    (this.#halo.material.uniforms.high as T.IUniform<number>).value = h * pixels;
    this.#halo.visible = this.now.night.value + this.now.dusk.value > 0.01;
    const words: Word[] = [];
    this.#falls(words);
    this.water.size(h * pixels);
    this.water.step(dt, this.#shown, words, camera.aspect < 1 ? 1 : 0.86);
    const away = ({ x, z }: { x: number; z: number }) =>
      Math.abs(camera.position.x - x) > CLEAR.x || Math.abs(camera.position.z - z) > CLEAR.z;
    this.slope.group.visible = away(BOARD);
    this.cart.group.visible = away(RAILS);
    this.#far(camera.position.z);
    this.cart.lines.seen(camera.position, RAILS);
    this.slope.lines.seen(camera.position, BOARD);
    this.water.lines.seen(camera.position, AT);
    for (const [it, on] of [
      [this.slope, this.slope.group.visible],
      [this.cart, this.cart.group.visible],
    ] as const)
      it.step(dt, on ? this.#shown : 0, words, camera.aspect < 1 ? 1 : 0.86);
    this.earth.step(dt, h * pixels, calm);
    this.ruler.step(dt, camera, this.#shown, words, calm);
    this.#words.step(words, camera, h);
    this.rings.write(camera, h);
    this.every?.();
  }
  /** Everything that hangs, falls or flies, and what it leaves behind in the air. */
  #falls(words: Word[]) {
    const apples: Body[] = [];
    const iron: Body[] = [];
    const show = this.#shown;
    const t = this.#t;
    const time = this.now.time.value;
    for (const l of [...this.#strings, ...this.#levels, this.#dashes, this.#mark]) l.hide();
    if (this.#hangs) {
      const pair = this.#hangs !== "apple";
      const { times = 20, tied = 2, swapped = false, unit = 1 } = this.#drop;
      /** The single apple, and what falls beside it. */
      const [one, other] = pair && swapped ? [SIDES.b, SIDES.a] : [SIDES.a, SIDES.b];
      const ball = SIZE.apple * Math.cbrt(times / IRON);
      // Three of them stand a little further from the numbers.
      const apart = (tied > 2 ? [-0.26, 0, 0.26] : [-0.17, 0.17]).map(
        (d) => d + (tied > 2 && !swapped ? 0.07 : 0),
      );
      /** From its middle to its side. */
      const half = this.#hangs === "twins" ? 0.17 - (apart[0] ?? 0) : ball + 0.06;
      const put = (y: number, much: number, i: number) => {
        const lean = 0.5 * Math.sin(i * 1.7) * (i ? 1 : 0);
        apples.push({ at: new T.Vector3(one, y, Z), size: SIZE.apple, lean, turn: i * 1.3, show: much });
        if (this.#hangs === "iron") iron.push({ at: new T.Vector3(other, y, Z), size: ball, show: much });
        if (this.#hangs === "twins")
          for (const s of apart)
            apples.push({ at: new T.Vector3(other + s, y, Z), size: SIZE.apple, lean: s * 0.9, turn: i + s * 6, show: much }); // biome-ignore format: in a line
      };
      const whole = Math.floor(t + 1e-6);
      for (let i = 0; i <= whole; i++)
        if (i || t > 0) put(down(i * i), i === whole && t === whole ? show : show * 0.66, i);
      if (t > whole || t === 0) put(down(16 * fallen(t / 4)), show, t);
      if (t === 0) {
        const swing = this.#o.calm ? 0 : 0.01 * Math.sin(time * 1.3);
        const a = new T.Vector3(SIDES.a, FROM + 0.1, Z);
        this.#strings[0]?.put(a, new T.Vector3(SIDES.a + swing, BRANCH, Z), show);
        if (pair)
          this.#strings[1]?.put(a.clone().setX(SIDES.b), new T.Vector3(SIDES.b + swing, BRANCH, Z), show);
        if (this.#hangs === "iron")
          words.push({
            key: "iron",
            text: "Fe",
            colour: "#ffb08a",
            size: 17,
            at: new T.Vector3(other + (swapped ? -1 : 1) * (ball + 0.3), FROM - 0.02, Z),
            show,
          });
      }
      if (this.#hangs === "twins")
        this.#strings[2]?.put(new T.Vector3(other + (apart[0] ?? 0) + 0.07, down(16 * fallen(t / 4)) + 0.02, Z + 0.11), new T.Vector3(other + (apart.at(-1) ?? 0) - 0.07, down(16 * fallen(t / 4)) + 0.02, Z + 0.11), show); // biome-ignore format: in a line
      // In every moment they are at the same height, and the way between two moments is counted in equal steps.
      const gap = pair ? (SIDES.a + SIDES.b) / 2 : SIDES.a + 0.34;
      if (pair)
        for (let i = 1; i <= whole; i++) {
          const y = down(i * i);
          const [left, right] = swapped ? [half, 0.18] : [0.18, half];
          this.#levels[i]?.put(
            new T.Vector3(SIDES.a + left, y, Z),
            new T.Vector3(SIDES.b - right, y, Z),
            show * 0.9,
          );
        }
      for (let i = 1; i <= whole; i++) {
        for (let n = 0; n < step(i); n++) {
          const y = down((i - 1) ** 2 + n);
          this.#dashes.put(new T.Vector3(gap, y - UNIT / 2, Z + 0.02), UNIT * 0.72, show);
        }
        const at = new T.Vector3(gap + 0.24, down((i - 1) ** 2 + step(i) / 2), Z + 0.02);
        words.push({
          key: "gap",
          text: `${step(i) * (pair ? 1 : unit)}`,
          gold: true,
          size: i < 2 ? 17 : 21,
          at,
          show,
        });
      }
      if (this.#guess !== null) {
        const y = down(9 + this.#guess);
        this.#mark.put(new T.Vector3(SIDES.a - 0.3, y, Z), new T.Vector3(SIDES.a + 0.3, y, Z), show);
        words.push({ key: "guess", text: "סימנת כאן", colour: "#a8dcff", size: 16, at: new T.Vector3(SIDES.a - 0.02, y + 0.17, Z), show }); // biome-ignore format: in a line
      }
    }
    if (this.#hit) apples.push({ at: this.#hit.at, size: SIZE.small, lean: this.#hit.turn, show });
    const flies = this.#flies ?? (this.#keeps && !this.#o.calm ? { speed: this.#keeps, k: (time / (ROUND * this.earth.long(this.#keeps))) % 1 } : null); // biome-ignore format: in a line
    if (this.earth.grown > 0.9) {
      const at = new T.Vector3();
      if (flies)
        apples.push({ at: this.earth.at(flies.speed, flies.k, at), size: 0.085, turn: time * 2, lean: time });
      else if (this.#lies) apples.push({ at: this.earth.at(this.#lies, 1, at), size: 0.085, lean: 1 });
      else apples.push({ at: this.earth.at(8, 0, at).setY(at.y + 0.04), size: 0.085 });
    }
    this.#apples.set(apples);
    this.#iron.set(iron);
  }
  #move(long: number, each: (k: number) => void): Promise<void> {
    return this.#moves.add(long, each);
  }

  dispose() {
    this.#words.dispose();
    this.rings.dispose();
    for (const o of this.glows)
      o.traverse((m) => {
        if (!(m instanceof T.Mesh || m instanceof T.Points)) return;
        m.geometry.dispose();
        for (const a of [m.material].flat()) a.dispose();
      });
  }
}
