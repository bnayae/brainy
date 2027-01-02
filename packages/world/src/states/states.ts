import * as T from "three";
import type { Doer, Doing } from "../characters/strike";
import { Moves } from "../physics/moves";
import { type Word, Words } from "../physics/words";
import type { Sound } from "../street/sound";
import type { Live, Stage } from "../town/live";
import { Gauge } from "./gauge";
import { Lens } from "./lens";
import { laid } from "./place";
import { Circles } from "./rings";
import { spray } from "./spray";
import { type Stands, stands } from "./stand";
import { began, CRACKS, type Now, type Valley, valley } from "./valley";
import { Voice } from "./voice";
import { type Turned, Turns, Wheel } from "./wheel";

/** What is seen when nothing moves. */
export interface Scene {
  /** How many marks of heat went into the snow, how many blocks of it there are, how much it holds, and how high the wall is. */
  heat: number;
  blocks: number;
  holds: number;
  top: number;
  /** What the wheel is turned to, and what is left in its lantern. */
  turned: number;
  left: number;
  /** Somebody holds the wheel. */
  held: boolean;
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** On which tower of the dam the glass with the marks is, along its crest. */
const GAUGE = -3.55;
/** How wide the circle is that the dam is a part of. */
const ROUND = 15.5;
/** How much of the sun's way one mark is. */
const DAY = 9;

/** The snow, the stream and the wall. It knows nothing about right and wrong: the game says what to show. */
export class States implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings = new Circles();
  /** Told at every picture, for whoever has to look where the player is. */
  every: (() => void) | null = null;
  readonly #o: Stage;
  readonly #now: Now = began();
  readonly #land: Valley;
  readonly #turned: Turned = { marks: 0, heat: 12, lit: 1, held: 0 };
  readonly #wheel: Wheel;
  readonly #stands: Stands;
  #turns?: Turns;
  readonly #spray: T.Group;
  readonly #lens: Lens;
  readonly #gauge: Gauge;
  readonly #words = new Words();
  readonly #moves = new Moves();
  /** Where the wheel goes to, and whether it is held. */
  #to = 0;
  #holds = false;
  #flood = false;
  #voice?: Voice;
  /** How much heat is in the snow. */
  heat = 0;

  constructor(o: Stage) {
    this.#o = o;
    this.#land = valley(o, this.#now);
    this.#stands = stands(this.#now);
    this.#wheel = new Wheel(this.#stands, this.#now, this.#turned);
    const { gap, lake, along } = this.#land;
    this.#spray = spray(gap, this.#now);
    this.#lens = new Lens(this.#now);
    this.#gauge = new Gauge(along(GAUGE, 1.62), -GAUGE / ROUND, lake(0) + 0.45, lake(1), this.#now);
    this.glows.push(
      this.#land.group,
      this.#stands.group,
      this.#gauge.group,
      this.#wheel.group,
      this.#spray,
      this.#lens.group,
      this.#words.group,
    );
    o.scene.scene.add(...this.glows);
  }
  /** What the player does with its body here. */
  readonly turns = (o: Doer): Doing => {
    this.#turns = new Turns(o, this.#turned);
    return this.#turns;
  };

  /** At once, without any motion. */
  set({ heat, blocks, holds, top, turned, left, held }: Scene) {
    this.halt();
    this.#sun(heat, { blocks, holds, top });
    this.#flood = heat - holds >= top;
    this.#now.broke.value = this.#flood ? 30 : -1;
    this.#now.night.value = 0;
    this.#to = turned;
    this.#turned.marks = turned;
    this.#turned.heat = left;
    this.#holds = held;
  }
  #sun(heat: number, { blocks, holds, top }: Pick<Scene, "blocks" | "holds" | "top">) {
    this.heat = heat;
    const { high, wet, melt, level, marks } = this.#now;
    marks.value = top;
    high.value = clamp(heat / DAY);
    wet.value = clamp(heat / holds);
    melt.value = clamp((heat - holds) / (blocks - holds)) * 1.05;
    level.value = clamp((heat - holds) / top);
  }
  /** Somebody takes the wheel, or lets it go. */
  hold(held: boolean) {
    this.#holds = held;
  }
  turn(marks: number) {
    this.#to = marks;
  }
  /** The snow from near, or not. */
  near(on: boolean) {
    this.#lens.on = on;
  }
  /** The water is heard with the sounds of the game. */
  hears(sound: Pick<Sound, "mixer">) {
    this.#voice = new Voice(sound);
  }
  halt() {
    this.#moves.halt();
  }
  /** The heat goes from the lantern into the sun, mark by mark, and what the snow doesn't hold runs down to the wall. */
  async warm(scene: Scene, each?: (what: "drinks" | "runs" | "breaks") => void) {
    const { heat, holds, top, left } = scene;
    const was = this.#turned.heat;
    const long = 0.55 * heat;
    let said = "";
    const say = (what: "drinks" | "runs" | "breaks") => {
      if (said === what) return;
      said = what;
      each?.(what);
    };
    await this.#moves.add(long, (k) => {
      const now = heat * k;
      this.#sun(now, scene);
      this.#turned.heat = mix(was, left, k);
      say(now > holds ? "runs" : "drinks");
      if (now - holds >= top && !this.#flood) {
        this.#flood = true;
        this.#now.broke.value = CRACKS;
      }
    });
    // First the cracks run, and then it breaks.
    const rest = this.#flood ? 3.9 : 1.2;
    await this.#moves.add(rest, (k) => {
      if (this.#flood && k * rest >= -CRACKS) say("breaks");
    });
  }
  /** Night comes, and all of it freezes again. */
  async freeze(to: Scene) {
    const { high, wet, melt, level, night } = this.#now;
    const was = { high: high.value, wet: wet.value, melt: melt.value, level: level.value, heat: this.#turned.heat }; // biome-ignore format: in a line
    await this.#moves.add(1.1, (k) => {
      night.value = ease(0, 1, k);
    });
    this.#flood = false;
    this.#now.broke.value = -1;
    await this.#moves.add(1.1, (k) => {
      const e = 1 - ease(0, 1, k);
      high.value = was.high * e;
      wet.value = was.wet * e;
      melt.value = was.melt * e;
      level.value = was.level * e;
      this.#turned.heat = mix(to.left, was.heat, e);
      this.#to = mix(to.turned, this.#to, e);
    });
    await this.#moves.add(1.1, (k) => {
      night.value = 1 - ease(0, 1, k);
    });
    this.set(to);
  }

  step(dt: number, _eye: T.Vector3, camera: T.PerspectiveCamera, [, h]: readonly [number, number, number]) {
    const { calm } = this.#o;
    const { time, broke, level, feet } = this.#now;
    if (!calm) time.value += dt;
    this.#moves.step(dt, calm);
    if (broke.value >= CRACKS) broke.value = calm ? 30 : broke.value + dt;
    this.#spray.visible = broke.value >= 0;
    this.#voice?.step(level.value, calm && broke.value >= 0 ? 30 : broke.value);
    this.#land.snowy.visible = this.#now.melt.value < 0.6;
    for (const m of this.#land.flying) m.visible = broke.value >= 0 && broke.value < 4;
    for (const m of this.#land.after) m.visible = broke.value >= 0;
    if (this.#turns) feet.value.set(this.#turns.feet.x, this.#turns.feet.z, 1);
    const t = this.#turned;
    t.marks += (this.#to - t.marks) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    t.held += clamp(Number(this.#holds) - t.held, -dt * 4, dt * 4);
    this.#wheel.step();
    this.#gauge.step();
    this.#lens.step(dt, calm);
    const { along, lake } = this.#land;
    const [gx, gz] = along(GAUGE, 1.62);
    const words: Word[] = [];
    const at = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
    const wall = Number(broke.value < 0);
    // Lying down the words of the exercise are over its top, so it stands beside it.
    const beside = along(GAUGE - 1.6, 1.62);
    words.push({
      key: "top",
      text: `${this.#now.marks.value} סימנים`,
      size: 15,
      at: laid.tall ? at(gx, lake(1) + 0.52, gz) : at(beside[0], lake(1) - 0.45, beside[1]),
      // And when it is told how it came out, there are more words.
      show: laid.tall ? 1 : wall,
    });
    words.push({
      key: "h2o",
      text: "H₂O",
      size: 16,
      colour: "#bfe9ff",
      at: camera.aspect < 1 ? at(2.6, 1.9, -30) : at(12.5, 1.3, -30),
      show: 1 - this.#lens.shown,
    });
    if (level.value > 0.02)
      words.push({ key: "low", text: "H₂O", size: 15, colour: "#bfe9ff", at: at(gx + 0.62, lake(level.value), gz), show: wall }); // biome-ignore format: in a line
    if (this.#lens.shown)
      words.push({ key: "near", text: "H₂O", size: 16, colour: "#bfe9ff", at: this.#lens.label, show: this.#lens.shown }); // biome-ignore format: in a line
    this.#words.step(words, camera, h);
    this.rings.write(camera, h);
    this.every?.();
  }
  dispose() {
    this.halt();
    this.#voice?.dispose();
    this.#land.dispose();
    this.#wheel.dispose();
    this.#stands.dispose();
    this.#lens.dispose();
    this.#gauge.dispose();
    this.#words.dispose();
    this.rings.dispose();
  }
}
