import type * as T from "three";
import { type Object3D, type PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { Host } from "../characters/host";
import { type Blow, HEAD, type Strike } from "../characters/strike";
import { pen } from "../electric/pen";
import type { Part } from "../town/data";
import { type Letters, NameSet } from "../town/lab/names";
import type { Live, Stage } from "../town/live";
import { Plate as Casting } from "./cast";
import { burst, daylight, fire, molten, smoke, sparks } from "./glow";
import { Heap, type Thing } from "./heap";
import { Ink } from "./ink";
import { ore } from "./ore";
import { Pair } from "./pair";
import {
  ANVIL,
  ahead,
  BARS,
  BENCH,
  BLOWS,
  CASTS,
  type Cast,
  ELBOW,
  GIANT,
  LETTERS,
  type Making,
  type Metal,
  ORES,
  onBench,
  PLATES,
  type Plate,
  POSTS,
  type Point,
  SMALL,
  STONES,
  STRIKES,
  WORK,
} from "./site";
import { type Lies, Stones } from "./stones";
import type { Hand, Says, Work } from "./things/work";

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (k: number) => k * k * (3 - 2 * k);
const between = (a: Point, b: Point, k: number, high = 0): Point => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k) + high * 4 * k * (1 - k),
  mix(a[2], b[2], k),
];
/** How much a bar of each metal weighs next to a bar of tin of the same size, in grams for each cubic centimetre. */
const weighs: Record<Metal, number> = {
  tin: 7.3,
  copper: 9,
  bronze: 8.8,
  gold: 19.3,
  silver: 10.5,
  electrum: 16,
  zinc: 4,
  brass: 8.6,
};
/** How big the hammer is in the hands, next to how it was made. */
export const HAMMER = 0.82;
/**
 * How much a plate still glows when it comes out of the mould. It is cold before it lies on the anvil: bronze breaks
 * when it is hammered hot, and only blows on cold bronze make it harder.
 */
const WARM = 0.5;
/** From how far fewer triangles are enough for the giant, in metres. From the bench he is further, and at his feet nearer. */
const AFAR = 13;
/** Where it lies while nobody holds it: on the anvil. */
const LIES: { at: Point; turn: number } = { at: [ANVIL.x + 0.04, ANVIL.y, ANVIL.z], turn: ANVIL.turn + 0.35 };
/** A thing that is made stands there, so the hammer lies on the floor before it. */
const BEFORE: typeof LIES = { at: [ANVIL.x + 0.2, 0.02, ANVIL.z + 0.66], turn: ANVIL.turn + 0.5 };
/** While one answers on the floor there are words over the anvil, so the letters stand on its foot. */
const FOOT: Point = [ANVIL.x + 0.1, 0.34, ANVIL.z + 0.42];
const SCALE: Point = [-1.72, 0, -0.32];
/** How far to the side a plate flies on its way to the giant: round whoever looks, never through the camera. */
const ROUND = 4.2;
/** How high letters stand at the bench, in points of the page: as in text of 16. And how near bars may be to each have some. */
const HIGH = 11.5;
const LARGE = 15;
const APART = 44;

/** The green stone beside the bars, an old jug of copper beside it, the stone that holds tin, and what was brought. */
const TELLS = {
  bench: [
    { what: "malachite", at: onBench(STONES.stone, 0.1), turn: 0.5, size: 0.84 },
    { what: "jug", at: onBench(STONES.jug, 0.0), turn: -0.5, size: 1.1 },
  ],
  tin: [
    { what: "tinstone", at: onBench(STONES.tin, 0.1), turn: 0.3, size: 0.95 },
    { what: "malachite", at: onBench(STONES.jug, 0.1), turn: 0.5, size: 0.8 },
  ],
  ore: ORES.map((o) => ({ what: "malachite", ...o })),
} satisfies Record<string, Lies[]> as Record<"bench" | "tin" | "ore", Lies[]>;
/** Each thing is loaded only when somebody makes it, or has made it. */
const BRINGS: Record<Making, () => Promise<{ make(): Promise<Work> }>> = {
  shield: () => import("./things/shield-work"),
  bell: () => import("./things/bell-work"),
  mirror: () => import("./things/mirror-work"),
  flower: () => import("./things/flower-work"),
};

/** One bar on the bench: on its way there it flies in from the shelf. */
interface Bar {
  metal: Metal;
  at: Point;
  size: number;
  turn: number;
  /** From 0, on the shelf, to 1, in its place. */
  here: number;
}
interface Move {
  long: number;
  gone: number;
  each(k: number): void;
  done(): void;
}

/**
 * The top of the bench from a hand's breadth: what a painter would put there, and no painting holds. Fine cracks with a light edge, as
 * ink, short strokes of a brush, and grains. From where one stands it isn't there.
 */
const SLATE = `{float by=smoothstep(1.9,1.0,distance(cameraPosition,vP))*step(${(BENCH.y - 0.05).toFixed(2)},vP.y)*step(vP.y,${(BENCH.y + 0.03).toFixed(2)})*(1.-step(.5,plain));
if(by>.01){float cold=smoothstep(.02,-.02,max(t.r,t.b)-min(t.r,min(t.g,t.b))-.11);vec2 u=vP.xz*6.,w=u+.55*(vec2(vn(u*1.7),vn(u*1.7+9.))-.5)+.16*(vec2(vn(u*7.),vn(u*7.+5.))-.5);
float aa=length(fwidth(u)),r=vn(w*.62+3.)-.5,line=aa*.9+.012,crack=(1.-smoothstep(line*.35,line,abs(r)*1.6))*smoothstep(.42,.60,vn(u*.8+21.)),lip=(1.-smoothstep(line*.5,line*1.3,abs(r*1.6+line*1.5)))*smoothstep(.42,.60,vn(u*.8+21.));
vec2 h=mat2(.94,.34,-.34,.94)*u+.5*vec2(vn(u*1.1+4.),vn(u*1.1+8.));float stroke=vn(vec2(h.x*1.1,h.y*2.3))*.6+vn(vec2(h.x*2.7+7.,h.y*6.1))*.4;
float grain=smoothstep(.83,.88,vn(u*17.))*smoothstep(.45,.7,vn(u*1.9+12.));
t.rgb*=mix(vec3(1.),(vec3(.91,.90,.94)+.10*vec3(1.,.96,1.04)*smoothstep(.42,.47,stroke)+.09*vec3(1.,.97,1.03)*smoothstep(.56,.60,stroke))*(1.-.24*grain)*(1.-.62*crack)*(1.+.20*lip),by*cold);}}`;
/**
 * What moves in the forge: the fire and the bellows, the bars on the bench and the scales, the molten metal, the plate
 * that is cast and tried with a hammer, and the giant. It knows nothing about right and wrong. The game says what to show.
 */
export class Forge implements Live {
  readonly glows;
  readonly #o: Stage;
  readonly #time = { value: 0 };
  readonly #heat = { value: 0.6 };
  readonly #much = { value: 0.16 };
  readonly #high = { value: 800 };
  readonly #metal: ReturnType<typeof molten>;
  readonly #casting: Casting;
  /** Two plates on the bench, for whoever finds out why they are hammered. */
  readonly #pair: Pair;
  /** What lies on the bench and around it, the bellows, what is ready of the giant, and the bars where it isn't. */
  readonly #shop: Heap;
  readonly #hearth: Heap;
  readonly #giant: Heap;
  readonly #frames: Heap;
  readonly #middle: Record<Plate, Point>;
  readonly #spots: Record<string, number[][]>;
  #bars: Bar[] = [];
  #pans: [Metal | null, Metal | null] = [null, null];
  /** The scales were answered, and what lies on them may be told. */
  #told = false;
  /** What is in the mould and on the anvil, in letters. */
  #alloy = LETTERS.bronze;
  readonly #names = new NameSet(6);
  /** One looks into the plate through a glass, and it has the letters. */
  inside = false;
  /** One answers on the floor now. */
  asks = false;
  #lean = 0;
  #ready: Plate[] = [];
  #flies: { plate: Plate; k: number } | null = null;
  /** What the hammer does. It is held by whoever plays (characters/strike.ts), and lies on the anvil until then. */
  readonly blow: Blow = { at: new Vector3(...STRIKES), there: 0, swing: 0, up: 0, flash: 0 };
  held: Strike | null = null;
  readonly #burst: ReturnType<typeof burst>;
  readonly #ink: Ink;
  #waves = 0;
  #blow = 0;
  /** How hot the furnace should be. */
  #goal = 0.6;
  #moves: Move[] = [];
  #stale = true;

  constructor(o: Stage) {
    this.#o = o;
    const { scene, parts, tex } = o;
    // One bends over the bench here, so near that its paintings would smear. Their edges are pulled together again, as ink.
    const drawn = (m: T.ShaderMaterial) => {
      m.fragmentShader = pen(m.fragmentShader).replace("vec3 n=normalize", `${SLATE}vec3 n=normalize`);
      return m;
    };
    const paint = (sheet: string, holes = false) =>
      drawn(scene.painted(tex[sheet], { holes, tint: holes ? "1.7" : "" }));
    for (const all of scene.houses.values()) for (const m of new Set(all.map((h) => h.material))) drawn(m);
    // In the light of a fire what is cold gets dark, and tin has to stay the bright one: whatever is bluish gets more light.
    const tint = "(1.+vec3(1.25,1.15,1.05)*smoothstep(.0,.05,t.b-t.r)*smoothstep(.35,.6,t.b))";
    const bar = parts.find((p) => p.name === BARS.tin);
    this.#shop = new Heap(bar ? [...parts, ore(bar)] : parts, drawn(scene.painted(tex.shop, { tint })));
    this.#hearth = new Heap(parts, paint("hearth"));
    this.#giant = new Heap(parts, paint("talos"));
    this.#frames = new Heap(parts, paint("frames", true));
    this.#casting = new Casting(scene, tex.talos);
    this.#pair = new Pair(scene, tex.talos);
    this.#metal = molten(this.#time);
    const part = (name: string) => parts.find((p) => p.name === name);
    this.#spots = Object.fromEntries(
      ["bellows", "wheeled-table"].map((n) => [n, part(n)?.spots ?? []] as const),
    );
    this.#middle = Object.fromEntries(
      PLATES.map((p) => [p, middleOf(part(`talos-plate-${p}`))] as const),
    ) as Record<Plate, Point>;
    this.#ink = new Ink(part("smith-hammer"), HEAD);
    this.#burst = burst(this.#time);
    this.glows = [
      this.#burst.mesh,
      fire(this.#time, this.#heat),
      sparks(this.#time, this.#much, this.#high),
      daylight(this.#time),
      smoke(this.#time, this.#heat),
      this.#names.group,
    ];
    scene.scene.add(
      this.#shop.mesh,
      this.#ink.mesh,
      this.#hearth.mesh,
      this.#giant.mesh,
      this.#frames.mesh,
      this.#casting.mesh,
      ...this.#pair.meshes,
      this.#metal.mesh,
      ...this.glows,
    );
    this.#idle = true;
    this.#metal.run.value = 1;
    this.#metal.full.value = 0.75;
    this.#lay();
  }

  /** The smith is here. He greets whoever comes in, and then goes ahead to where the work begins. */
  meet(host: Host) {
    this.#host = host;
    host.go(POSTS[this.#where], 1.5);
    if (this.#where === "leads") this.shows("circle");
  }
  #host: Host | null = null;
  #where: keyof typeof POSTS = "leads";
  /** How long ago he showed something, in seconds. */
  #shown = 0;
  #goes() {
    this.#host?.go(POSTS[this.#where]);
  }
  /** Sends the smith to guide there. */
  guides(where: keyof typeof POSTS) {
    if (where === this.#where) return;
    this.#where = where;
    this.#goes();
    if (where === "leads") this.shows("circle");
  }
  /** He shows something with an open hand: what lies on the bench, the furnace, the plate on the anvil, or the circle where the work begins. */
  shows(what: "bars" | "furnace" | "plate" | "circle") {
    this.#shown = 0;
    const at = {
      circle: [WORK[0], 0.1, WORK[1]] as Point,
      bars: onBench(0.3, 0.05),
      furnace: ahead(1.9, 1.2),
      plate: CASTS,
    }[what];
    this.#host?.show(at);
  }
  /** He nods: well done. */
  nods() {
    this.#host?.nod();
  }

  // ---- What the game asks for. Each of them is over when it was seen

  /** The parts of the giant that are ready. */
  build(plates: readonly Plate[]) {
    this.#ready = [...plates];
    this.#stale = true;
  }
  /** Lays bars on the bench. Those that lie there already stay, and new ones come from the shelf. */
  bars(all: readonly { metal: Metal; x: number; z: number; size?: number }[]) {
    const old = new Map<Metal, Bar[]>();
    for (const b of this.#bars) old.set(b.metal, [...(old.get(b.metal) ?? []), b]);
    this.#bars = all.map(({ metal, x, z, size = 1 }, i) => {
      const was = old.get(metal)?.shift();
      const at = onBench(x, z);
      const turn = 0.06 + ((i * 0.37) % 1) * 0.08 - 0.04;
      return was ? { ...was, at, size, turn } : { metal, at, size, turn, here: this.#o.calm ? 1 : 0 };
    });
    this.#stale = true;
  }
  /** Puts a bar on each pan of the scales. The heavier one goes down. What they are isn't told: that is the question. */
  weigh(left: Metal | null, right: Metal | null) {
    this.#told = false;
    this.#pans = [left, right];
    this.#stale = true;
  }
  /** Now it may be told which metals lie on the scales. */
  tells() {
    this.#told = true;
  }
  /** Two plates of the same bronze lie on the bench, or are gone. `loaded`: with the weight on them already. */
  pair(on: boolean, loaded = false) {
    const p = this.#pair;
    if (p.on === on && p.down >= 1 === loaded) return;
    p.on = on;
    p.down = loaded ? 1 : -1;
    p.bend = loaded ? 1 : 0;
    this.#stale = true;
  }
  /** The same weight comes down on both. `onLand`: it lies there, and now they bend as much as they do. */
  async load(onLand: () => void) {
    const p = this.#pair;
    await this.#move(1.5, (k) => {
      p.down = soft(k);
      this.#stale = true;
    });
    onLand();
    await this.#move(0.9, (k) => {
      p.bend = soft(k);
      this.#stale = true;
    });
    await this.#wait(0.9);
  }
  /** How hot the fire burns, from 0 to 1. The bellows work for it. */
  burn(heat: number) {
    this.#goal = heat;
  }
  /** While nobody casts, the metal runs all the time, as in the drawing. */
  idle(on: boolean) {
    if (on === this.#idle) return;
    this.#idle = on;
    const { run, full, heat } = this.#metal;
    const [a, b] = [run.value, full.value];
    if (on) heat.value = 1;
    this.burn(on ? 0.6 : 0.35);
    void this.#move(on ? 1.6 : 0.8, (k) => {
      run.value = mix(a, on ? 1 : 0, k);
      full.value = mix(b, on ? 0.75 : 0, k);
    });
  }
  #idle = false;
  // ---- What is made beside the giant
  readonly #works = new Map<Making, Promise<Work | null>>();
  /** What is made now, once it is here. Without it a plate comes out of the mould, as for the giant. */
  #work: Work | null = null;
  #dead = false;
  #bring(id: Making): Promise<Work | null> {
    const was = this.#works.get(id);
    if (was) return was;
    const comes = BRINGS[id]().then(async ({ make }) => {
      const work = await make();
      if (this.#dead) {
        work.dispose();
        return null;
      }
      await this.#o.compile?.(work.group);
      const { scene } = this.#o;
      scene.scene.add(work.group);
      if (work.paints) scene.paints.push((gl, eye) => work.paints?.(gl, scene.scene, eye) ?? false);
      return work;
    });
    const safe = comes.catch((e) => {
      console.warn("A thing of the forge can't come:", e);
      this.#works.delete(id);
      return null;
    });
    this.#works.set(id, safe);
    return safe;
  }
  /** Now this is made, or plates for the giant. It is brought at once, so that it is here when the metal is poured. */
  async makes(id: Making | null) {
    if (!id) {
      this.#work?.clear();
      this.#work = null;
      this.#stale = true;
      return;
    }
    const work = await this.#bring(id);
    if (this.#work !== work) this.#work?.clear();
    this.#work = work;
    this.#stale = true;
  }
  /** These were made already, and stand in the forge. */
  async keeps(all: readonly Making[]) {
    for (const [id, work] of this.#works) if (!all.includes(id)) void work.then((w) => w?.kept(false));
    await Promise.all(all.map(async (id) => (await this.#bring(id))?.kept(true)));
  }
  readonly #hand: Hand = {
    move: (long, each) => this.#move(long, each),
    strike: (at, each, onHit) => this.#strikes(at, 0.75, each, onHit),
  };
  /** What was made stands there, to be looked at. `soon`: it was already there. */
  async stands(soon = false) {
    await this.#work?.stands(this.#hand, soon);
  }
  /** Shows what comes of a try. `onHit`: a blow landed, and how that sounds. */
  async tries(id: string, onHit: (says: Says) => void) {
    await this.#work?.tries(id, this.#hand, onHit);
  }
  /** How that looks when it is over. */
  tried(id: string) {
    this.#work?.tried(id);
  }
  /** The thing goes to its place beside the giant. */
  async fits() {
    await this.#work?.fits(this.#hand);
    this.wave(1.6);
  }

  /**
   * The bars go into the furnace, and the metal runs down the channel into the mould. `onOut`: the plate comes out.
   * `of`: what it is made of, in letters. `much`: how far from right it is, from 0 to 1.
   */
  async pour(cast: Cast, full = 1, onOut?: () => void, of = LETTERS.bronze, much = 0) {
    this.#alloy = of;
    this.burn(1);
    this.#pours = true;
    const from = this.#bars.map((b) => b.at);
    const door = ahead(1.9, 1.1);
    const n = Math.max(1, from.length);
    await this.#move(1.5, (k) => {
      this.#bars.forEach((b, i) => {
        const mine = soft(Math.min(1, Math.max(0, k * 1.6 - (0.6 * i) / n)));
        b.at = between(from[i] ?? door, door, mine, 1.6);
      });
      this.#stale = true;
    });
    this.#bars = [];
    this.#pours = false;
    this.#stale = true;
    await this.#wait(0.5);
    this.#much.value = 0.7;
    await this.#move(1.6, (k) => {
      this.#metal.run.value = soft(k);
    });
    await this.#move(1.7, (k) => {
      this.#metal.full.value = k * full;
    });
    this.#much.value = 0.3;
    // It stops running, and grows dark in the mould.
    await this.#move(1.3, (k) => {
      this.#metal.heat.value = 1 - k * 0.92;
    });
    this.burn(0.45);
    onOut?.();
    const mould = ahead(7.15, 0.62);
    const there = CASTS;
    const { mesh } = this.#casting;
    const work = this.#work;
    if (work) work.fresh(cast, much);
    else {
      this.#casting.fresh(cast);
      mesh.visible = true;
    }
    this.#metal.full.value = 0;
    this.#metal.run.value = 0;
    await this.#move(1.1, (k) => {
      if (work) return work.comes(mould, k);
      mesh.position.set(...between(mould, there, soft(k), 1.3));
      mesh.rotation.y = mix(0.95, ANVIL.turn, soft(k));
      mesh.scale.setScalar(mix(1, SMALL, soft(k)));
      this.#casting.set("hot", mix(WARM, 0, soft(Math.min(1, k * 1.4))));
    });
    this.#metal.heat.value = 1;
  }
  /** The hammer goes into the hands of whoever plays, and back to the anvil. */
  async take(on: boolean) {
    const { blow } = this;
    const was = blow.there;
    if (was === Number(on) || (on && this.#work?.rubs)) return;
    await this.#move(0.55, (k) => {
      blow.there = mix(was, Number(on), soft(k));
      this.#stale = true;
    });
  }
  /**
   * The hammer tries it: it holds, it bends, or it rings like a bell and cracks. `much` is how far from right it is, from
   * 0 to 1: a little too much tin rings, and doesn't crack yet. `onHit` is called at every blow, just when it lands.
   */
  async test(cast: Cast, much: number, onHit: () => void) {
    const work = this.#work;
    if (work?.rubs) {
      for (const n of [0, 1, 2]) {
        onHit();
        await this.#move(1.25, (k) => work.struck(n, k));
      }
      return;
    }
    if (work) return this.#strikes(work.blows(), 0.75, (n, k) => work.struck(n, k), onHit);
    const [c, s] = [Math.cos(ANVIL.turn) * SMALL, Math.sin(ANVIL.turn) * SMALL];
    const lands = BLOWS.map(
      ([x, z]) => new Vector3(STRIKES[0] + x * c + z * s, STRIKES[1], STRIKES[2] - x * s + z * c),
    );
    await this.#strikes(
      lands,
      cast === "brittle" ? 0.95 : 0.75,
      (at, k) => {
        const n = at + 1;
        const before = at / 3;
        const shake = Math.sin(k * 80) * (1 - k) ** 2;
        this.#casting.set("ring", shake * (cast === "brittle" ? 1 : cast === "good" ? 0.35 : 0.12));
        this.#casting.dent(at, 0.5 + 0.5 * Math.exp(-k * 5));
        this.#casting.set("flat_", mix(before, n / 3, Math.min(1, k * 12)));
        if (cast === "soft") this.#casting.set("bend", much * mix(before, n / 3, Math.min(1, k * 9)));
        if (cast === "brittle" && n === 3 && much > 0.5) this.#casting.set("crack", Math.min(1, k * 7));
        if (k >= 1) this.#casting.set("ring", 0);
      },
      onHit,
    );
  }
  /** The hammer goes up, and lands at each of these points. `each`: what its blow does, while `k` goes from 0 to 1. */
  async #strikes(
    points: readonly Vector3[],
    long: number,
    each: (n: number, k: number) => void,
    onHit: () => void,
  ) {
    const { blow } = this;
    await this.#move(0.7, (k) => {
      blow.swing = soft(k);
      blow.up = soft(k);
    });
    for (const [n, land] of points.entries()) {
      const from = blow.at.clone();
      await this.#move(0.2, (k) => {
        blow.up = 1 - k ** 2.2;
        blow.at.lerpVectors(from, land, k);
      });
      onHit();
      this.#burst.at.value.copy(blow.at);
      if (!this.#o.calm) this.#burst.born.value = this.#time.value;
      await this.#move(long, (k) => {
        // It stays on the metal for a moment, and is heavy on its way up.
        blow.up = n < points.length - 1 ? soft(Math.min(1, Math.max(0, (k - 0.12) / 0.8))) : 0;
        each(n, k);
      });
    }
    await this.#move(0.6, (k) => {
      blow.swing = 1 - soft(k);
    });
  }
  /** The plate flies to the giant, and becomes a part of him. */
  async fit(plate: Plate) {
    if (this.#ready.includes(plate)) return this.clear();
    const { mesh } = this.#casting;
    const from: Point = [mesh.position.x, mesh.position.y, mesh.position.z];
    this.#flies = { plate, k: 0 };
    mesh.visible = false;
    this.#from = mesh.position.y > 0.5 ? from : CASTS;
    this.#much.value = 0.6;
    await this.#move(2.1, (k) => {
      if (this.#flies) this.#flies.k = soft(k);
      this.#stale = true;
    });
    this.#flies = null;
    this.#ready.push(plate);
    this.#much.value = 0.2;
    this.#stale = true;
    this.wave(1.6);
  }
  #from: Point = [0, 0, 0];
  /** What didn't work goes back into the fire. */
  clear() {
    this.#casting.mesh.visible = false;
    this.#work?.clear();
    this.#bars = [];
    this.#pans = [null, null];
    this.#stale = true;
  }
  /** Whatever was being shown is over at once, for whoever walks away in the middle of it. */
  halt() {
    this.#moves = [];
    this.#pours = false;
    this.#flies = null;
    this.#burst.born.value = -9;
    const { blow } = this;
    blow.there = blow.swing = blow.up = 0;
    this.pair(false);
    this.#metal.heat.value = 1;
    this.#metal.run.value = this.#metal.full.value = 0;
    this.#much.value = 0.2;
    this.burn(0.45);
    this.clear();
  }
  /** What tells where metal comes from. It comes only once somebody is about to be asked. `adds`: into the place. */
  async finds(adds: (o: Object3D) => Promise<void>) {
    if (this.#asked || this.#dead) return;
    this.#asked = true;
    const stones = await Stones.load().catch((e) => {
      // Without a net it may be asked for again.
      this.#asked = false;
      throw e;
    });
    if (this.#dead) return stones.dispose();
    // All of them once, so that whatever they are painted with is ready.
    stones.lay(TELLS.ore);
    await adds(stones.group);
    this.#stones = stones;
    this.#tells();
  }
  #asked = false;
  #stones: Stones | null = null;
  /** What lies there: beside the bars on the bench, before the fire, or nothing. */
  lies(what: keyof typeof TELLS | null) {
    if (what === this.#lies) return;
    this.#lies = what;
    this.#tells();
  }
  #lies: keyof typeof TELLS | null = null;
  #tells() {
    this.#stones?.lay(this.#lies ? TELLS[this.#lies] : []);
  }
  /** What was brought goes into the fire, and out of it comes a bar of copper onto the bench. `onIn`: it is in there. */
  async smelt(onIn: () => void) {
    this.burn(1);
    const all = TELLS.ore;
    const door = ahead(1.7, 1.0);
    await this.#move(1.7, (k) => {
      this.#stones?.lay(
        all.flatMap((o, i) => {
          const mine = soft(Math.min(1, Math.max(0, k * 1.75 - 0.25 * i)));
          if (mine >= 1) return [];
          const turn = (o.turn ?? 0) + mine * 2.4;
          return [
            {
              ...o,
              at: between(o.at, door, mine, 0.9),
              turn,
              size: (o.size ?? 1) * (1 - 0.35 * mine),
              flies: mine > 0,
            },
          ];
        }),
      );
    });
    this.#lies = null;
    onIn();
    this.#much.value = 0.9;
    await this.#wait(1.1);
    // Once it is out of the fire it is a bar, as all those on the bench.
    const from = ahead(1.9, 1.05);
    const to = onBench(STONES.copper, 0.05);
    this.#bars = [{ metal: "copper", at: from, size: 1.25, turn: 0.06, here: 1 }];
    await this.#move(1.6, (k) => {
      const [bar] = this.#bars;
      if (bar) bar.at = between(from, to, soft(k), 1.1);
      this.#stale = true;
    });
    this.#much.value = 0.2;
    this.burn(0.45);
  }
  /** He waves, for so many seconds. */
  wave(long: number) {
    this.#waves = long;
  }

  // ---- Every moment

  step(dt: number, eye?: Vector3, camera?: PerspectiveCamera, page?: readonly [number, number, number]) {
    const { calm } = this.#o;
    if (!calm) this.#time.value += dt;
    if (eye) this.#giant.seen(eye, AFAR);
    // Until one comes he shows the way again, now and then.
    this.#shown += dt;
    if (this.#where === "leads" && this.#shown > 9) this.shows("circle");
    for (const m of [...this.#moves]) {
      m.gone += dt;
      const k = calm ? 1 : Math.min(1, m.gone / m.long);
      m.each(k);
      // Less motion: one sees how it ends, and has time to look.
      if (m.gone < (calm ? Math.min(0.5, m.long) : m.long)) continue;
      this.#moves.splice(this.#moves.indexOf(m), 1);
      m.done();
    }
    // The sparks light up whoever strikes, for a moment.
    this.blow.flash = calm ? 0 : Math.exp(-(this.#time.value - this.#burst.born.value) * 11);
    const heat = this.#heat.value;
    this.#heat.value = calm ? this.#goal : heat + (this.#goal - heat) * (1 - Math.exp(-dt * 1.6));
    this.#blow += dt * (0.5 + 1.5 * this.#heat.value);
    for (const b of this.#bars)
      if (b.here < 1) {
        b.here = Math.min(1, b.here + dt * 2.6);
        this.#stale = true;
      }
    const [a, b] = this.#pans.map((m) => (m ? weighs[m] : 0)) as [number, number];
    const lean = Math.max(-0.24, Math.min(0.24, (a - b) * 0.045));
    if (Math.abs(lean - this.#lean) > 0.001) {
      this.#lean += (lean - this.#lean) * (calm ? 1 : 1 - Math.exp(-dt * 3.4));
      this.#stale = true;
    }
    this.#waves = Math.max(0, this.#waves - dt);
    if (!calm) this.#blowing();
    if (this.#stale || this.blow.there > 0) this.#lay();
    if (this.#waves > 0 || this.#arm) this.#body();
    this.#stale = false;
    if (camera && page) this.#names.step(dt, this.#letters(camera, page[1]), camera, page[1], calm);
  }
  /** The letters of each material that the work is about now, once for each. */
  #letters(camera: PerspectiveCamera, tall: number): Letters[] {
    const all: Letters[] = [];
    if (this.#idle) return all;
    const tell = (key: string, name: string, [x, y, z]: Point, over: number, high?: number) =>
      all.push({ key, name, at: new Vector3(x, y, z), over, high });
    // While they fly to the furnace there is nothing to read.
    const lie = this.#pours ? [] : this.#bars.filter((b) => b.here >= 1);
    const kinds = new Map<Metal, Bar[]>();
    for (const b of lie) kinds.set(b.metal, [...(kinds.get(b.metal) ?? []), b]);
    const first = lie[0];
    const second = lie[1];
    // Four kinds beside each other: each has its letters, or none has, when they would touch.
    let fits = true;
    if (kinds.size > 2 && first && second) {
      const far = camera.position.distanceTo(new Vector3(...first.at));
      const metre = tall / (2 * far * Math.tan((camera.fov * Math.PI) / 360));
      fits = metre * Math.abs(first.at[0] - second.at[0]) >= APART;
    }
    if (fits)
      for (const [metal, bars] of kinds) {
        const mid = bars.reduce((s, b) => s + b.at[0], 0) / bars.length;
        const back = bars.reduce((a, b) => (b.at[2] < a.at[2] ? b : a));
        tell(metal, LETTERS[metal], [mid, back.at[1], back.at[2]], 0.34 * back.size, HIGH);
      }
    if (this.#told)
      this.#pans.forEach((metal, i) => {
        const [x, y, z] = this.#pan(i ? 1 : -1);
        if (metal) tell(`pan ${i}`, LETTERS[metal], [x, y - 0.7, z], 0.34, HIGH);
      });
    if (this.#pair.on && !this.inside) {
      // First what the plates are made of, and then what presses on them.
      if (this.#pair.down < 0)
        for (const i of [0, 1] as const) tell(`pair ${i}`, LETTERS.bronze, this.#pair.at(i), 0.3, HIGH);
      if (this.#pair.down >= 1)
        for (const i of [0, 1] as const) tell(`weight ${i}`, LETTERS.copper, this.#pair.at(i), 0.3, HIGH);
    }
    const { full } = this.#metal;
    const { mesh } = this.#casting;
    if (full.value > 0.25) tell("mould", this.#alloy, ahead(7.15, 0.62), 0.55, LARGE);
    if (mesh.visible && !this.inside && this.blow.swing < 0.3)
      tell("plate", this.#alloy, [mesh.position.x, mesh.position.y, mesh.position.z], 0.34, LARGE);
    if (this.#work && !this.inside && this.blow.swing < 0.3)
      for (const { key, name, at, over } of this.#work.letters()) {
        tell(key, name, this.asks ? FOOT : at, this.asks ? 0 : over, LARGE);
        if (this.asks) break;
      }
    // Beside the giant, when he gets a part and waves.
    if (this.#flies || this.#waves > 0)
      tell("giant", LETTERS.bronze, [GIANT[0] - 4.3, 9.4, GIANT[2]], 0, LARGE);
    return all;
  }
  /** Where a pan of the scales hangs: -1 is the left one. */
  #pan(s: -1 | 1): Point {
    const [sx, sy, sz] = SCALE;
    const x = s * 0.77 * Math.cos(this.#lean);
    return onBench(sx + x, sz, sy + 1.13 + s * 0.77 * Math.sin(this.#lean));
  }
  #pours = false;
  #arm = 0;
  #move(long: number, each: (k: number) => void): Promise<void> {
    return new Promise((done) => {
      this.#moves.push({ long, gone: 0, each, done });
    });
  }
  #wait(long: number) {
    return this.#move(long, () => {});
  }

  /** Two bellows breathe out while two breathe in. */
  #blowing() {
    const all = (this.#spots.bellows ?? []).map(([x = 0, y = 0, z = 0, turn = 0], i): Thing => {
      const much = 0.1 + 0.3 * this.#heat.value;
      return {
        part: "bellows",
        at: [x, y, z],
        turn,
        tall: 1 - much * (0.5 + 0.5 * Math.sin(this.#blow * 2.2 + (i % 4) * 1.6)),
      };
    });
    this.#hearth.lay(all);
  }
  #lay() {
    const things: Thing[] = [];
    // The scales.
    const [sx, sy, sz] = SCALE;
    const foot = onBench(sx, sz, sy);
    const turn = 0.06;
    things.push({ part: "scale-post", at: foot, turn });
    things.push({ part: "scale-beam", at: [foot[0], foot[1] + 1.16, foot[2]], turn, tilt: this.#lean });
    ([-1, 1] as const).forEach((s, i) => {
      const at = this.#pan(s);
      things.push({ part: "scale-pan", at, turn });
      const metal = this.#pans[i];
      if (metal) things.push({ part: BARS[metal], at: [at[0], at[1] - 0.7, at[2]], turn: 0.5, size: 0.86 });
    });
    for (const b of this.#bars) {
      const k = soft(b.here);
      const [x, y, z] = b.at;
      things.push({
        part: BARS[b.metal],
        at: [
          mix(x + 1.6, x, k),
          y + 1.1 * (1 - k) * (1 - k) + Math.sin(k * Math.PI) * 0.2,
          mix(z - 0.8, z, k),
        ],
        turn: b.turn + (1 - k) * 1.2,
        size: b.size * (0.4 + 0.6 * k),
      });
    }
    things.push(...this.#pair.lay());
    things.push(this.#hammer());
    things.push({ part: "smith-tongs", at: onBench(1.72, 0.3), turn: 1.1 });
    for (const [x = 0, y = 0, z = 0, t = 0] of this.#spots["wheeled-table"] ?? [])
      things.push({ part: "wheeled-table", at: [x, y, z], turn: t });
    this.#shop.lay(things);
    if (this.#o.calm) this.#blowing();
    this.#frames.lay(
      PLATES.filter((p) => !this.#ready.includes(p)).map((p) => ({ part: `talos-frame-${p}`, at: GIANT })),
    );
    this.#body();
  }
  /** On the anvil, in the hands, or on the way from one to the other. */
  #hammer(): Thing {
    const lies = this.#work ? BEFORE : LIES;
    const [x, y, z] = lies.at;
    const free = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), lies.turn);
    const head = new Vector3(...HEAD).applyQuaternion(free).add(new Vector3(x, y, z));
    const k = this.held ? this.blow.there : 0;
    if (this.held) {
      head.lerp(this.held.head, k);
      free.slerp(this.held.turn, k);
    }
    const size = mix(1, HAMMER, k);
    this.#ink.put(head, free, size);
    return {
      part: "smith-hammer",
      at: [head.x - HEAD[0], head.y - HEAD[1], head.z - HEAD[2]],
      pivot: [...HEAD],
      free,
      size,
    };
  }
  #body() {
    this.#arm = this.#waves > 0 && !this.#o.calm ? Math.min(1, this.#waves) : 0;
    const flies = this.#flies;
    const plates = this.#ready.map((p): Thing => ({ part: `talos-plate-${p}`, at: GIANT }));
    if (flies) {
      const pivot = this.#middle[flies.plate];
      const end: Point = [GIANT[0], GIANT[1], GIANT[2]];
      const start: Point = [this.#from[0] - pivot[0], this.#from[1] - pivot[1], this.#from[2] - pivot[2]];
      const [x, y, z] = between(start, end, flies.k, 0.9);
      plates.push({
        part: `talos-plate-${flies.plate}`,
        at: [x + ROUND * 4 * flies.k * (1 - flies.k), y, z],
        pivot,
        size: mix(0.34, 1, flies.k),
        turn: (1 - flies.k) * 4.2,
      });
    }
    this.#giant.lay([
      ...plates,
      {
        part: "talos-arm",
        at: GIANT,
        pivot: ELBOW,
        tilt: this.#arm * 0.42 * Math.sin(this.#time.value * 5.2),
      },
    ]);
  }

  dispose() {
    this.#dead = true;
    this.#stones?.dispose();
    for (const work of this.#works.values()) void work.then((w) => w?.dispose());
    for (const h of [this.#shop, this.#hearth, this.#giant, this.#frames]) h.dispose();
    this.#casting.dispose();
    this.#pair.dispose();
    this.#ink.dispose();
    this.#names.dispose();
    this.#moves = [];
  }
}

function middleOf(part?: Part): Point {
  const lo = [9e9, 9e9, 9e9];
  const hi = [-9e9, -9e9, -9e9];
  part?.xyz.forEach((v, i) => {
    lo[i % 3] = Math.min(lo[i % 3] ?? v, v);
    hi[i % 3] = Math.max(hi[i % 3] ?? v, v);
  });
  return part ? ([0, 1, 2].map((k) => ((lo[k] ?? 0) + (hi[k] ?? 0)) / 2) as Point) : [0, 0, 0];
}
