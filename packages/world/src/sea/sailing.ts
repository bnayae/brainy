import * as T from "three";
import { build } from "../ahead";
import { characterById, summon } from "../characters";
import { pacer } from "../pace";
import { bytes } from "../street/load";
import { Meter, struggles } from "../street/meter";
import { Pictures } from "../street/place/place";
import { type Level, qualities, savedLevel, saveLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import { Balloon } from "./balloon";
import { Boat, LAMP, SEAT } from "./boat";
import { Crew } from "./crew";
import { Flow, type Turned } from "./flow";
import { Breeze, Never, Trace } from "./marks";
import { air, clamp, Halo, LIGHT, mix, NOISE, soft } from "./paint";
import { sea as place } from "./place";
import { skyOf } from "./sky";
import { buoy, lantern } from "./things";
import { swell, Water } from "./water";

const RAD = Math.PI / 180;
/** The fewest real pixels for each pixel of the page, on a device that is too slow for more. */
const FEWEST = 0.7;
/** How far aside one looks at a boat that tries something, in metres, for a picture as wide as it is high. */
const SIDE = 1.5;
/** This part of the sea is far from her and from the whirlpool: so far to the right of them, in metres. */
const FAR = 300;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** What the two ropes do to a sail: how far out it is, in degrees, and how much it only shakes, from 0 to 1. */
export interface Cloth {
  out: number;
  shakes: number;
  /** What it does to the wind that meets it. */
  wind: Turned;
}
/** How everything stands now. Places are in metres, ahead is less z, and angles are in degrees to the left. */
export interface Stand {
  x: number;
  z: number;
  turn: number;
  speed: number;
  /** From where the wind blows: 0 is from ahead. */
  wind: number;
  jib: Cloth;
  main: Cloth;
  /** How much it leans away from the wind, from 0 to 1. */
  leans: number;
  /** How much the wind pushes it on, from 0 to 1. */
  push: number;
}
export interface Spot {
  x: number;
  z: number;
}
/** `balloon`: a balloon is over the boat, and one looks at that. From behind the boat, and a little higher while one chooses under it, from right above it, or all of the way from high up. */
export type View = "behind" | "tries" | "above" | "over" | "balloon";
/** A way on the water. What can't be sailed is drawn broken, and not only in another colour. */
export interface Way {
  way: readonly Spot[];
  good: boolean;
}
export interface SailingOptions {
  character?: string | null;
  /** Less motion. */
  calm: boolean;
  sound: Sound;
  /** Lowers the detail by itself when the phone can't keep up. */
  adapt: boolean;
  onProgress?(share: number): void;
  /** Every moment: the game moves what it knows of, and says how all of it stands. */
  onTick?(dt: number): void;
  /** After each picture: whatever lies over it finds its place. */
  onDrawn?(): void;
  /** A finger touched the water here, or is drawn over it. */
  onWater?(at: Spot): void;
  onLost?(): void;
}

/** What this is made of: only the boat and the sky of the sea of monsters, and nobody who lives there. */
export const sailingFiles = () => [place.files.boat, place.pictures.boat, place.pictures.sky];

/**
 * Open water, a boat whose two sails follow their ropes, and the wind as lines. It knows nothing about what drives a boat:
 * the game says how everything stands.
 */
export class Sailing {
  readonly meter = new Meter();
  readonly #o: SailingOptions;
  readonly #canvas: HTMLCanvasElement;
  readonly #gl: T.WebGLRenderer;
  readonly #scene = new T.Scene();
  readonly #camera = new T.PerspectiveCamera(60, 1, 0.1, 900);
  readonly #bin = new AbortController();
  readonly #pictures = new Pictures(this.#bin.signal);
  readonly #air = air();
  #water!: Water;
  #boat!: Boat;
  #crew = new Crew(SEAT);
  readonly #halo = new Halo("#ffad4d", 1.25, 0.62);
  readonly #breeze = new Breeze();
  #flow!: Flow;
  #balloon!: Balloon;
  #traces: Trace[] = [];
  #never!: Never;
  #goal!: T.Group;
  #mark!: T.Group;
  readonly #shines = [new Halo("#ffbf59", 2.6, 0.9), new Halo("#9fe7ff", 2.2, 0.8)];
  #floats: T.Group[] = [];
  #hidden: T.Object3D[] = [];
  #level: Level = savedLevel();
  #pixels = 1;
  /** How all of it stands. The game writes into it. */
  readonly stand: Stand = {
    x: 0,
    z: 0,
    turn: 0,
    speed: 0,
    wind: 180,
    jib: { out: 20, shakes: 0, wind: { on: 0, aside: 0 } },
    main: { out: 20, shakes: 0, wind: { on: 0, aside: 0 } },
    leans: 0,
    push: 0,
  };
  look: View = "behind";
  /** What all of the way is, for the look from high up: from there to there. */
  frame: [Spot, Spot] = [
    { x: -10, z: 0 },
    { x: 10, z: -30 },
  ];
  /** Shows where no sail fills. */
  never = false;
  /** Everything on the water waits, while something is explained. One still looks at it. */
  still = false;
  /** And while it waits the wind goes on, for it is what is explained. */
  blows = false;
  /** One is asked what the sails do to it, so right at the boat it isn't shown yet. */
  asks = false;
  #turning = 0;
  #sides = { jib: 1, main: 1 };
  #outs = { jib: 20, main: 20 };
  #glad = 0;
  #eye = new T.Vector3();
  #to = new T.Vector3();
  #up = new T.Vector3(0, 1, 0);
  #fov = 60;
  #yaw = 0;
  #raf = 0;
  #last = 0;
  #rests = false;
  #dead = false;
  readonly #resize: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, o: SailingOptions) {
    this.#canvas = canvas;
    this.#o = o;
    this.#gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.#gl.outputColorSpace = T.LinearSRGBColorSpace;
    canvas.addEventListener("webglcontextlost", this.#lost);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }
  get drawn() {
    const { calls, triangles } = this.#gl.info.render;
    return { calls, triangles };
  }

  // ---- It is built

  /** Nothing else comes from the network while it is built (ahead.ts). */
  async load() {
    const built = build();
    try {
      await this.#load();
    } finally {
      built();
    }
  }
  async #load() {
    const all = 790_000;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const picture = async (url: string) => {
      const t = await this.#pictures.get(url, 2048, count, T.NoColorSpace);
      t.anisotropy = 4;
      return t;
    };
    const { id } = characterById(this.#o.character);
    const [hull, skin, sky, who] = await Promise.all([
      bytes(place.files.boat, count, this.#bin.signal),
      picture(place.pictures.boat),
      picture(place.pictures.sky),
      this.#summon(id, count),
    ]);
    if (this.#dead) return who.dispose();
    const { nz, lamp, time } = this.#air;
    this.#water = new Water(this.#air, []);
    this.#water.pull.value = 0;
    const { boat } = this.#water;
    this.#traces = [new Trace(this.#air, boat), new Trace(this.#air, boat)];
    this.#never = new Never(this.#air, boat, 42 * RAD);
    this.#boat = new Boat(hull, skin, { head: `${NOISE}${LIGHT}`, uniforms: { nz, lamp } }, time, true);
    this.#flow = new Flow(this.#boat);
    this.#balloon = new Balloon(this.#air);
    this.#breeze.leaves.value.set(3.1, 6.6);
    const light = lantern(this.#air).group;
    light.position.set(...LAMP);
    this.#halo.mesh.position.set(...LAMP);
    this.#boat.group.add(light, this.#halo.mesh, this.#crew.group);
    const float = (size: number) => {
      const g = buoy(this.#air).group;
      g.scale.setScalar(size);
      g.visible = false;
      this.#scene.add(g);
      return g;
    };
    this.#goal = float(1.7);
    this.#mark = float(1.1);
    this.#floats = Array.from({ length: 12 }, () => float(0.62));
    for (const [i, g] of [this.#goal, this.#mark].entries()) {
      const h = (this.#shines[i] as Halo).mesh;
      h.position.y = 1.6;
      g.add(h);
    }
    const marks = [this.#breeze, this.#flow.ribbons, this.#balloon.ribbons, ...this.#traces, this.#never].map(
      (m) => m.mesh,
    );
    this.#hidden = [...marks, ...this.#floats];
    this.#scene.add(skyOf(sky), this.#water.mesh, this.#boat.group, this.#balloon.group, ...marks);
    this.#crew.become(who);
    who.onSound = (name) => this.#o.sound.play(name);
    this.#pixels = Math.min(devicePixelRatio, qualities[this.#level].pixels);
    this.#fit();
    this.#cameraNow();
    // Every program of the graphics chip is built now, also of what is hidden: later each would stop the game.
    const seen = this.#scene.children.map((o) => o.visible);
    for (const o of this.#scene.children) o.visible = true;
    const built = this.#gl.compileAsync(this.#scene, this.#camera);
    this.#scene.children.forEach((o, i) => {
      o.visible = seen[i] ?? true;
    });
    await built;
    if (this.#dead) return;
    this.#o.onTick?.(0);
    this.#frame(0, true);
    this.#raf = requestAnimationFrame(this.#tick);
    const c = this.#canvas;
    c.addEventListener("pointerdown", this.#press);
    c.addEventListener("pointermove", this.#drag);
    // The tests read by it, on every screen.
    Object.assign(c, {
      boat: () => ({ ...this.stand }),
      spot: (x: number, z: number) => this.seen({ x, z }, 0),
    });
    this.#o.onProgress?.(1);
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
  }
  #summon(id: string | null | undefined, onBytes?: (n: number) => void) {
    const { from, ...colours } = place.people;
    const paint = { inked: false, light: new T.Vector3(...from), shadow: 0, ...colours };
    return summon(characterById(id), paint, () => this.#o.calm, this.#bin.signal, onBytes);
  }
  /** Somebody else is in the boat from now on. */
  async wear(id: string | null | undefined) {
    this.#o.character = id;
    const who = await this.#summon(id).catch(() => null);
    if (!who) return;
    if (this.#dead || this.#o.character !== id) return who.dispose();
    await this.#gl.compileAsync(who.group, this.#camera, this.#scene);
    if (this.#dead) return who.dispose();
    who.onSound = (name) => this.#o.sound.play(name);
    this.#crew.become(who);
  }

  // ---- What the game asks for

  /** Where one goes to. */
  goal(at: Spot) {
    this.#goal.position.set(at.x + FAR, 0, at.z);
    this.#goal.visible = true;
  }
  /** Where one means to turn. */
  mark(at: Spot | null) {
    this.#mark.visible = !!at;
    if (at) this.#mark.position.set(at.x + FAR, 0, at.z);
  }
  /** Where this water ends at both sides, from there to there: a row of floats at each. */
  banks([left, right]: readonly [number, number], from: number, to: number) {
    const each = this.#floats.length / 2;
    this.#floats.forEach((g, i) => {
      const row = Math.floor(i / 2);
      g.visible = true;
      g.position.set((i % 2 ? right : left) + FAR, 0, mix(from, to, row / (each - 1)));
    });
  }
  ways(all: readonly Way[]) {
    this.#traces.forEach((t, i) => {
      const w = all[i];
      t.show(
        w ? w.way.map(({ x, z }) => ({ x: x + FAR, z })) : null,
        w?.good ? "#c9ff9e" : "#ff8a6b",
        w && !w.good,
      );
    });
  }
  /** The balloon lets out its air, or is full again. */
  balloon(open: boolean) {
    if (open) this.#balloon.open(this.#o.calm);
    else this.#balloon.close();
  }
  /** Where the balloon is in the picture, and how far under it there is room. */
  get hangs() {
    const { at } = this.#balloon;
    return this.#balloon.group.visible ? this.seen({ x: at.x - FAR, z: at.z }, at.y - 0.55) : null;
  }
  /** Whoever plays is glad. */
  cheer() {
    this.#o.sound.play("right");
    this.#glad = 2.4;
  }
  /** At once: nothing is on its way any more, such as after the boat was put somewhere else. */
  now() {
    this.#outs = { jib: this.stand.jib.out, main: this.stand.main.out };
    const s = this.#leeward;
    this.#sides = { jib: s, main: s };
    this.#turning = 0;
    this.#flow.now(this.#wind);
    this.#cameraNow();
  }
  /** The side that the wind blows to, as one sits in the boat: 1 is right. */
  get #leeward() {
    return angle((this.stand.wind - this.stand.turn) * RAD) >= 0 ? 1 : -1;
  }

  get #wind() {
    const { wind, turn, jib, main, push } = this.stand;
    return {
      from: wind * RAD,
      turn: turn * RAD,
      lee: this.#leeward,
      jib: jib.wind,
      main: main.wind,
      push,
    };
  }

  // ---- Every moment

  /** Stands still and draws nothing, as long as something covers all of it, such as the map. */
  rest(on: boolean) {
    if (this.#rests === on) return;
    this.#rests = on;
    if (!this.#raf || this.#dead) return;
    cancelAnimationFrame(this.#raf);
    this.meter.rest();
    this.#last = 0;
    if (!on) this.#raf = requestAnimationFrame(this.#tick);
  }
  #steps = pacer();
  #tick = (now: number) => {
    if (this.#dead || this.#rests) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const gone = (now - (this.#last || now)) / 1000;
    this.#last = now;
    this.meter.frame(now);
    this.#steps(gone, (dt, drawn) => {
      if (!this.#dead && !this.#rests) this.#frame(dt, drawn);
    });
    if (this.#o.adapt && struggles(this.meter.times)) this.#lighten();
    else if (this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };
  #lighten() {
    this.meter.reset();
    if (this.#pixels > FEWEST) {
      this.#pixels = Math.max(FEWEST, this.#pixels * 0.82);
      this.#fit();
      return;
    }
    // The next place opens lighter.
    if (this.#level > 0) saveLevel((this.#level - 1) as Level);
    this.#o.adapt = false;
  }
  #frame(dt: number, drawn: boolean) {
    const { calm } = this.#o;
    if (!this.still) this.#live(dt, calm);
    else if (this.blows) {
      this.#trim(dt, calm);
      this.#blow(calm ? 0 : dt);
    }
    this.#follow(dt, calm);
    this.#balloon.wanted = this.look === "balloon";
    this.#balloon.place(this.#over(v), v2.set(Math.cos(this.#yaw), 0, -Math.sin(this.#yaw)));
    this.#balloon.step(dt, calm);
    // It comes also while the boat waits: then it is what is explained.
    const { much } = this.#never;
    much.value += (Number(this.never) - much.value) * (dt ? Math.min(1, dt * 2.5) : 1);
    if (!drawn) return;
    const t = this.#air.time.value;
    for (const trace of this.#traces) trace.step(t, this.#camera.position);
    const arrow = this.look === "above" || this.look === "over" ? 0 : 1;
    // It waits until one looks from behind again.
    this.#flow.arrow += (arrow - this.#flow.arrow) * (dt && arrow ? 1 - Math.exp(-dt * 1.6) : 1);
    this.#flow.ribbons.much.value +=
      (Number(!this.asks) - this.#flow.ribbons.much.value) * (dt ? Math.min(1, dt * 4) : 1);
    this.#flow.draw(this.#camera.position);
    this.#balloon.draw(this.#camera.position);
    const { x, z, wind } = this.stand;
    this.#never.step(wind * RAD, x + FAR, z, t);
    const { y } = this.#camera.position;
    this.#water.back.value = y * 2.5 * Math.max(0, -this.#camera.getWorldDirection(v).y - 0.6);
    this.#water.mirror(this.#gl, this.#scene, this.#camera, this.#hidden);
    this.#gl.render(this.#scene, this.#camera);
    this.#o.onDrawn?.();
  }
  #trim(dt: number, calm: boolean) {
    const s = this.stand;
    // The sails go over to the other side with a swing, and their ropes give slowly.
    const lee = this.#leeward;
    const go = dt && !calm ? 1 - Math.exp(-dt * 5) : 1;
    for (const k of ["jib", "main"] as const) {
      const a = this.#sides[k];
      this.#sides[k] = clamp(
        a + Math.sign(lee - a) * Math.min(Math.abs(lee - a), calm ? 2 : dt * 3.2),
        -1,
        1,
      );
      this.#outs[k] = mix(this.#outs[k], s[k].out, go);
    }
    this.#boat.ropes.value.set(
      this.#sides.jib,
      this.#outs.jib * RAD,
      this.#sides.main,
      this.#outs.main * RAD,
    );
    const flap = (k: number) => (calm ? 0.06 : 0.22) * soft(0.1, 0.9, k);
    this.#boat.flaps.value.set(flap(s.jib.shakes), flap(s.main.shakes));
  }
  #blow(dt: number) {
    const { x, z, wind } = this.stand;
    this.#breeze.step(wind * RAD, x + FAR, z, swell(x + FAR, z, this.#air.time.value), dt);
    this.#flow.step(this.#wind, dt);
  }
  #live(dt: number, calm: boolean) {
    const { time, lamp } = this.#air;
    if (!calm) time.value += dt;
    const s = this.stand;
    const was = s.turn;
    this.#o.onTick?.(dt);
    const t = time.value;
    const turn = s.turn * RAD;
    const [x, z] = [s.x + FAR, s.z];
    const spins = dt ? clamp((angle(turn - was * RAD) / dt) * 1.4, -1, 1) : 0;
    this.#turning = mix(this.#turning, spins, 1 - Math.exp(-dt * 4));

    this.#trim(dt, calm);
    const high = swell(x, z, t);
    const [fx, fz] = [-Math.sin(turn), -Math.cos(turn)];
    const bow = swell(x + fx * 2, z + fz * 2, t);
    const stern = swell(x - fx * 2, z - fz * 2, t);
    const right = swell(x - fz * 0.8, z + fx * 0.8, t);
    const left = swell(x + fz * 0.8, z - fx * 0.8, t);
    const g = this.#boat.group;
    const goal = (bow + stern + high) / 3 - 0.05;
    g.position.set(x, dt ? g.position.y + (goal - g.position.y) * Math.min(1, dt * 6) : goal, z);
    const roll =
      clamp((left - right) * 0.3, -0.1, 0.1) - this.#leeward * s.leans * 0.24 + this.#turning * 0.05;
    const pitch = clamp((bow - stern) * 0.2, -0.13, 0.13);
    const soften = calm || !dt ? 1 : 1 - Math.exp(-dt * 4);
    g.rotation.order = "YXZ";
    g.rotation.set(mix(g.rotation.x, pitch, soften), turn, mix(g.rotation.z, roll, soften));
    g.updateMatrixWorld(true);
    lamp.value.copy(g.localToWorld(v.set(...LAMP)));
    this.#halo.much = 0.55 + (calm ? 0 : 0.08 * Math.sin(t * 9) * Math.sin(t * 3.7));
    this.#boat.shake.value = 0.02;
    this.#water.boat.value.set(x, z, turn, clamp(s.speed / 3));
    const c = this.#crew;
    c.lean = clamp(-g.rotation.z * 5, -1, 1);
    c.helm = this.#turning;
    this.#glad = Math.max(0, this.#glad - dt);
    c.glad = soft(0, 0.5, this.#glad) * (1 - soft(2, 2.4, this.#glad));
    c.step(dt, this.#turning);
    c.lit(lamp.value, 0.5);

    this.#blow(calm ? 0 : dt);
    for (const [i, o] of [this.#goal, this.#mark, ...this.#floats].entries()) {
      if (!o.visible) continue;
      o.position.y = swell(o.position.x, o.position.z, t) - 0.02;
      o.rotation.set(
        calm ? 0 : 0.09 * Math.sin(t * 1.3 + i),
        0,
        calm ? 0.05 : 0.1 * Math.sin(t * 1.1 + i * 2),
      );
    }
  }

  // ---- Where one looks from

  #over(at: T.Vector3) {
    const b = 4.2;
    // Wide, the words are right over it.
    const high = this.#camera.aspect < 1 ? 4.1 : 3.72;
    return at.set(this.stand.x + FAR + b * Math.sin(this.#yaw), high, this.stand.z + b * Math.cos(this.#yaw));
  }
  #wants(eye: T.Vector3, to: T.Vector3, up: T.Vector3): number {
    const tall = this.#camera.aspect < 1;
    const x = this.stand.x + FAR;
    const { z, turn } = this.stand;
    up.set(0, 1, 0);
    if (this.look === "over") {
      const [a, b] = this.frame;
      const [mx, mz] = [(a.x + b.x) / 2 + FAR, (a.z + b.z) / 2];
      const [w, l] = [Math.abs(a.x - b.x) + 4, Math.abs(a.z - b.z) + 6];
      const fov = tall ? 80 : 56;
      const half = Math.tan((fov / 2) * RAD);
      // Everything has to be between the words at the top and the buttons at the bottom.
      const far = Math.max((l * 0.5) / (half * 0.56), (w * 0.5) / (half * this.#camera.aspect * 0.86));
      eye.set(mx, far * 0.94, mz + far * 0.36 + (tall ? 2 : 1));
      to.set(mx, 0, mz + (tall ? 2 : 1));
      return fov;
    }
    if (this.look === "above") {
      const [s, c] = [Math.sin(turn * RAD), Math.cos(turn * RAD)];
      const far = tall ? 10.4 : 8.2;
      // Upright the words are longer, so the boat is a little lower.
      const on = tall ? 0.55 : 0;
      eye.set(x - s * on, far, z - c * on);
      to.set(x - s * on, 0, z - c * on);
      up.set(-s, 0, -c);
      return tall ? 58 : 52;
    }
    const [s, c] = [Math.sin(this.#yaw), Math.cos(this.#yaw)];
    const from = (o: T.Vector3, h: number, b: number) => o.set(x + b * s, h, z + b * c);
    if (this.look === "balloon") {
      from(eye, 3.4, 9);
      from(to, 2.5, -5);
      return tall ? 62 : 46;
    }
    if (tall && this.look === "tries") {
      from(eye, 6.2, 10);
      from(to, -1.3, -5);
      return 62;
    }
    from(eye, tall ? 5 : 4.5, tall ? 9.6 : 9.4);
    from(to, tall ? 1.5 : 1.9, tall ? -4.2 : -5);
    // Wide, the choices are on the right, so the boat tries them on the left.
    if (this.look === "tries")
      for (const o of [eye, to]) o.addScaledVector(v4.set(c, 0, -s), SIDE * this.#camera.aspect);
    return tall ? 62 : 46;
  }
  #cameraNow() {
    this.#yaw = this.stand.turn * RAD * 0.8;
    this.#fov = this.#wants(this.#eye, this.#to, this.#up);
    this.#places();
  }
  #follow(dt: number, calm: boolean) {
    // It looks a little to where one goes and not only to where the bow points, so that a turn is seen as a turn.
    const goal = this.stand.turn * RAD * 0.8;
    this.#yaw += angle(goal - this.#yaw) * (1 - Math.exp(-dt * 1.1));
    const fov = this.#wants(v, v2, v3);
    const k = calm ? 1 : 1 - Math.exp(-dt * 2.6);
    this.#eye.lerp(v, k);
    this.#to.lerp(v2, k);
    this.#up.lerp(v3, k);
    if (this.#up.lengthSq() < 1e-4) this.#up.copy(v3);
    this.#fov += (fov - this.#fov) * k;
    this.#places();
  }
  #places() {
    this.#camera.position.copy(this.#eye);
    this.#camera.up.copy(this.#up).normalize();
    this.#camera.lookAt(this.#to);
    if (this.#camera.fov !== this.#fov) {
      this.#camera.fov = this.#fov;
      this.#camera.updateProjectionMatrix();
    }
    this.#camera.updateMatrixWorld(true);
  }

  // ---- Fingers, and what lies over the picture

  #ground(e: PointerEvent): Spot | null {
    const box = this.#canvas.getBoundingClientRect();
    ray.setFromCamera(
      p2.set(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2),
      this.#camera,
    );
    const { origin, direction } = ray.ray;
    const k = -origin.y / direction.y;
    return k > 0 ? { x: origin.x + direction.x * k - FAR, z: origin.z + direction.z * k } : null;
  }
  #press = (e: PointerEvent) => {
    this.#canvas.setPointerCapture?.(e.pointerId);
    const at = this.#ground(e);
    if (at) this.#o.onWater?.(at);
  };
  #drag = (e: PointerEvent) => {
    if (!this.#canvas.hasPointerCapture?.(e.pointerId)) return;
    const at = this.#ground(e);
    if (at) this.#o.onWater?.(at);
  };
  /** Where something at sea is in the picture, in pixels of the page. Null: behind the camera. */
  seen({ x, z }: Spot, high: number): { x: number; y: number } | null {
    v3.set(x + FAR, high, z).project(this.#camera);
    if (v3.z > 1) return null;
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    return { x: (v3.x * 0.5 + 0.5) * w, y: (0.5 - v3.y * 0.5) * h };
  }
  /** To which side one has to look for it: in radians, 0 is right ahead and it grows to the right. */
  toward({ x, z }: Spot): number {
    return angle(Math.atan2(x - this.stand.x, -(z - this.stand.z)) + this.#yaw);
  }

  #fit() {
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    if (!w || !h || this.#dead) return;
    const tall = this.#camera.aspect < 1;
    this.#gl.setPixelRatio(this.#pixels);
    this.#gl.setSize(w, h, false);
    this.#camera.aspect = w / h;
    this.#camera.updateProjectionMatrix();
    if (!this.#water) return;
    this.#water.fit(w * this.#pixels, h * this.#pixels);
    if (tall !== w < h) this.#cameraNow();
  }
  #hide = () => {
    this.meter.rest();
    this.#last = 0;
  };
  #lost = (e: Event) => {
    e.preventDefault();
    if (this.#dead) return;
    this.dispose();
    this.#o.onLost?.();
  };
  dispose() {
    if (this.#dead) return;
    this.#dead = true;
    cancelAnimationFrame(this.#raf);
    this.#bin.abort();
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    const c = this.#canvas;
    c.removeEventListener("webglcontextlost", this.#lost);
    c.removeEventListener("pointerdown", this.#press);
    c.removeEventListener("pointermove", this.#drag);
    this.#crew.dispose();
    this.#water?.dispose();
    this.#scene.traverse((o) => {
      if (!(o instanceof T.Mesh || o instanceof T.Points)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    this.#air.nz.value.dispose();
    this.#pictures.dispose();
    this.#gl.dispose();
    this.#gl.forceContextLoss();
  }
}
const [v, v2, v3, v4] = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
const p2 = new T.Vector2();
const ray = new T.Raycaster();
