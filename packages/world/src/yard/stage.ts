import { Group, MathUtils, type PerspectiveCamera, type Scene, type WebGLRenderer } from "three";
import type { Band, Member, Spots } from "../band";
import type { Lacquer } from "../instruments";
import type { Jukebox, Playing } from "../music";
import type { Sound } from "../street/sound";
import type { Film, View } from "./film";
import { type FloorPlan, leftOf, NEAR, onStage, planOf, STAGE, type Tile, type YardState } from "./ground";
import { type YardLook, yardLook } from "./look";
import type * as Players from "./players";
import { play } from "./riff";
import { StageSet } from "./set";
import { BEFORE, own, SHOW } from "./shine";
import { padDrawing } from "./signs";
import type { Now, Site, SiteOptions } from "./site";
import { Tiles } from "./tiles";

/** The way of the camera in the show: it comes from behind the people, over their heads, and up to the band. */
const EYE = {
  up: { from: [-1.6, 3, 14.6], till: [0.9, 2.7, 1.2], look: [0, 4.4, -9], end: [0, 3.0, -10], fov: 54 },
  wide: { from: [-2.4, 2.9, 14.4], till: [1.3, 2.5, 0.4], look: [0, 3.5, -9], end: [0, 2.7, -10], fov: 34 },
} as const;
/** Where the band stands: three on the squares, and the keyboard and the drums behind them. */
const BAND: Spots = {
  decoder: { x: 0, y: STAGE.top, z: -9.3, facing: 0 },
  runner: { x: -2.7, y: STAGE.top, z: -10.1, facing: 0.22 },
  surfer: { x: 2.7, y: STAGE.top, z: -10.1, facing: -0.22 },
  android: { x: -5.1, y: STAGE.top, z: -12.4, facing: 0.42 },
  builder: { x: 0, y: STAGE.top + 0.44, z: -13.5, facing: 0 },
};
/** Seconds after the stage is there, so that nothing stops while the first thing is read. */
const BAND_AFTER = 2.5;
/** Pictures a second in a show. With fewer, only two of the band play from then on. */
const SMOOTH = 26;
/** Seconds from one shower of paper to the next. */
const PAPER = 7;
const clamp = MathUtils.clamp;

/** The rock stage in the city: a floor of tiles that can be full of light, a band and people. */
export class StageSite implements Site {
  readonly group = new Group();
  readonly weight = 2_370_000;
  readonly tilt = { up: 0.62, wide: 0.5 };
  readonly fov = { up: 34, wide: 34 };
  readonly top = STAGE.top;
  readonly near = NEAR;
  readonly drop = { inside: "tap", outside: "place" } as const;
  readonly drawings = {
    aim: (line: string, fill: string) => padDrawing("aim", line, fill),
    line: (line: string, fill: string) => padDrawing("line", line, fill),
    split: (line: string, fill: string) => padDrawing("split", line, fill),
    twin: (line: string, fill: string) => padDrawing("twin", line, fill),
    shift: (line: string, fill: string) => padDrawing("shift", line, fill),
  };
  #o: SiteOptions;
  #look: YardLook;
  #set: StageSet;
  #tiles: Tiles;
  /** The code of the band and of the music, once it has come. */
  #players: typeof Players | null = null;
  #lacquer: Lacquer | null = null;
  #band: Band | null = null;
  #call?: (members?: Member[]) => Promise<void>;
  #music?: () => void;
  /** Other music each time. Without any there is our own short song. */
  #jukebox: Jukebox | null = null;
  /** Everything that is seen has come, and there is time for what is only heard. */
  #settled = false;
  #clip: Playing | null = null;
  /** When the paper was thrown. */
  #paper = Number.NEGATIVE_INFINITY;
  #paid = -1;
  /** The way of the camera, another one each time. */
  #film: Film | null = null;
  #order = "";
  /** How many pictures the last show had, and for how long it was. */
  #seen = { frames: 0, seconds: 0 };
  #full = 0;
  #lit = false;
  #away = 0;
  #signal?: AbortSignal;
  #who: string;

  constructor(options: SiteOptions) {
    this.#o = options;
    this.#who = options.who;
    this.#look = yardLook(options.look);
    this.#set = new StageSet(this.#look);
    this.#tiles = new Tiles(this.#look.tiles, options.light);
    this.group.add(this.#set.group, this.#tiles.mesh);
  }
  get party() {
    return { seconds: this.#clip ? this.#clip.clip.seconds : SHOW, before: BEFORE, eye: EYE };
  }
  get haze() {
    return this.#look.haze;
  }
  get people() {
    return this.#look.people;
  }
  get street() {
    return this.#look.street;
  }
  get pad() {
    return this.#look.pad;
  }

  // ---- Where things are

  leftOf = leftOf;
  planOf = planOf;
  holds = (floor: FloorPlan, tile: Tile) => onStage(floor, tile);
  /** On the ground, on the steps or on the stage. */
  heightAt = (z: number) => STAGE.top * clamp(1 - z / STAGE.steps.out, 0, 1);
  /** One goes up only by the steps, and doesn't fall off the edge. */
  stand([fx, fz]: Tile, [x, z]: Tile): [x: number, z: number] {
    const { half, deep, steps } = STAGE;
    const back = -deep + 0.2;
    const middle = Math.abs(x) < steps.half - 0.2;
    // Next to the steps: the side of them stops who is on them, and who comes from the ground.
    if (fz > -0.15 && fz < steps.out + 0.25 && Math.abs(fx) < steps.half - 0.2)
      return [clamp(x, -steps.half + 0.21, steps.half - 0.21), Math.max(back, z)];
    if (fz >= 0) return [x, middle ? z : Math.max(steps.out + 0.25, z)];
    return [clamp(x, -half + 0.3, half - 0.3), clamp(z, back, middle ? 99 : -0.15)];
  }
  /** Between the ground and the stage the way goes over the steps. */
  wayTo([x, z]: Tile, to: Tile): Tile {
    const { half, out } = STAGE.steps;
    const [up, goal] = [z < out + 0.25, to[1] < out + 0.25];
    if (up === goal) return to;
    const at = clamp(to[0], -half + 0.5, half - 0.5);
    if (Math.abs(x) > half - 0.45) return [at, up ? -0.5 : out + 0.4];
    return [clamp(x, -half + 0.4, half - 0.4), up ? out + 0.5 : -0.4];
  }

  // ---- What it shows

  async load(count: (n: number) => void, signal: AbortSignal, max: number) {
    this.#signal = signal;
    await this.#set.load(count, signal, max);
  }
  /** Brings the band. Until it comes, and without it, the show is of light only. */
  async settle(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    const signal = this.#signal;
    await new Promise((done) => setTimeout(done, BAND_AFTER * 1000));
    if (signal?.aborted) return;
    try {
      this.#players = await import("./players");
    } catch (e) {
      // Then there is the show of light, and our own short song.
      return console.warn("The music can't come:", e);
    }
    if (signal?.aborted) return;
    const { Jukebox, Lacquer, loadBand, tracks } = this.#players;
    const lacquer = new Lacquer(this.#look.people);
    const jukebox = new Jukebox(this.#o.tracks ?? tracks);
    this.#lacquer = lacquer;
    this.#jukebox = jukebox;
    this.#call = async (members) => {
      if (signal?.aborted) return;
      try {
        const band = await loadBand(this.#look.people, lacquer, () => this.#o.calm, {
          spots: BAND,
          members,
          signal: signal as AbortSignal,
        });
        if (signal?.aborted) return band.dispose();
        this.#band?.group.removeFromParent();
        this.#band?.dispose();
        this.group.add(band.group);
        // What it looks like is got ready now, and not when the show begins.
        await gl.compileAsync(scene, camera);
        band.group.visible = false;
        this.#band = band;
      } catch (e) {
        if (!signal?.aborted) console.warn("The band can't come:", e);
      }
    };
    // A phone that couldn't draw the street well has the show without the players.
    if (this.#o.level !== 0) await this.#call();
    // The music comes last: nothing that is seen waits for it.
    if (signal?.aborted) return;
    this.#settled = true;
    await jukebox.prepare();
  }
  show(s: YardState, fresh: boolean) {
    this.#tiles.show(s, fresh);
    this.#lit = s.lit.length > 0;
    if (!fresh) return;
    this.#tiles.party(false);
    this.#tiles.place(s.floor);
  }
  light(tile: Tile, inside: boolean) {
    this.#tiles.light(tile, inside);
  }
  wear(who: string, light: string) {
    this.#who = who;
    this.#tiles.paint(light);
  }
  spark(tile: Tile) {
    this.#tiles.spark(tile);
  }
  get moving() {
    return this.#tiles.moving;
  }
  step(dt: number, { camera, show, away, floor, calm }: Now) {
    this.#tiles.step(dt, calm);
    this.#away = away;
    this.#gather(dt, show !== null);
    this.#full += ((this.#lit ? 1 : 0) - this.#full) * (1 - Math.exp(-dt * 2));
    const felt = show === null ? null : this.#clip ? this.#clip.felt : own(show);
    this.#set.step(dt, { eye: camera.position, felt, floor, full: this.#full, calm });
    this.#tiles.mirror(this.#set.tubes, this.#set.bright);
  }

  // ---- The show: music, lamps and people

  /** Whoever plays the game, and the drums. */
  get #two(): Member[] {
    return this.#who === "builder" ? ["decoder", "builder"] : [this.#who as Member, "builder"];
  }
  /** Whoever plays the game is in the band too, so in the show they are never in two places. */
  get replaced() {
    return !!this.#band && this.#away > 0.42;
  }
  #gather(dt: number, on: boolean) {
    const band = this.#band;
    if (!band) return;
    const there = this.replaced;
    band.group.visible = there;
    this.#set.kit(!there);
    if (on || there) band.move(dt);
    if (on && dt > 0) {
      this.#seen.frames++;
      this.#seen.seconds += dt;
    }
  }
  begin({ mixer }: Sound, id: number) {
    this.#tiles.party(true);
    this.#paper = Number.NEGATIVE_INFINITY;
    this.#paid = -1;
    this.#seen = { frames: 0, seconds: 0 };
    this.#clip = this.#jukebox?.play(mixer, BEFORE) ?? null;
    const members = this.#band?.members ?? [];
    this.#film =
      this.#clip && this.#players
        ? new this.#players.Film(this.#clip.clip, this.#band?.at ?? BAND, members, this.#order)
        : null;
    this.#order = this.#film?.order ?? this.#order;
    void this.#band?.start(this.#clip);
    this.#music?.();
    this.#music = undefined;
    if (mixer && !this.#clip) this.#music = play(mixer.context, mixer.out, id);
  }
  film(t: number, aspect: number): View | null {
    if (this.#o.calm) return (this.#clip && this.#players?.still(aspect)) ?? null;
    return this.#film?.at(Math.max(0, t), aspect) ?? null;
  }
  /** Paper on the first beat, and later on the strong hits. */
  during(t: number) {
    const { last, beat } = this.#clip?.felt ?? own(t);
    const first = this.#paper === Number.NEGATIVE_INFINITY && beat >= 0;
    if (!first && (last === this.#paid || (this.#clip && t - this.#paper < PAPER))) return;
    this.#paid = last;
    if (beat < 0) return;
    this.#paper = t;
    this.#set.fire();
  }
  /** Softly, the last chord rings on. When one goes on before, nothing is heard any more. */
  end(softly: boolean) {
    // A clip that was held, as when the app was in the background, doesn't come back after its show.
    this.#clip?.stop();
    if (!softly) {
      this.#music?.();
      this.#music = undefined;
      this.#set.quiet();
    }
    // Two of them instead of five, where five are too many.
    const { frames, seconds } = this.#seen;
    this.#seen = { frames: 0, seconds: 0 };
    if (softly && this.#band && seconds > 2 && frames / seconds < SMOOTH) void this.#call?.(this.#two);
    // Another clip for the next show, while one thinks about the next floor.
    if (this.#settled) void this.#jukebox?.prepare();
  }
  dispose() {
    this.#music?.();
    this.#jukebox?.dispose();
    this.#tiles.dispose();
    this.#set.dispose();
    this.#band?.dispose();
    this.#lacquer?.dispose();
  }
}
export const stage = (o: SiteOptions): Site => new StageSite(o);
