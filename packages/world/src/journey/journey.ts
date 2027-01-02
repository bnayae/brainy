import * as T from "three";
import { Wave } from "../town/globe/wave";
import type { Live, Stage } from "../town/live";
import type { Walk } from "../town/walk";
import { Case, stands } from "./case";
import { JourneyGlobe, type Mark, type Sight, type Way } from "./globe";
import type { Box } from "./labels";
import { floor, towardsUs, view } from "./place";
import { Ride, type Rides } from "./ride";

/** How long it takes until one is on the deck, or back at the globe, in seconds. */
const OPENS = 1.1;
const clamp = T.MathUtils.clamp;

/** What the journey brings into the street of countries: its globe with the ways on it, and the paintings of the rides. */
export class Journey implements Live {
  readonly globe: JourneyGlobe;
  readonly glows: T.Object3D[];
  /** Every picture, before it is drawn. */
  every: ((dt: number) => void) | null = null;
  readonly #ride: Ride;
  readonly #case: Case;
  readonly #wave = new Wave();
  readonly #walk: Walk;
  readonly #own: Walk;
  readonly #calm: boolean;
  readonly #off = new AbortController();
  /** What one rides in now, and how far its picture has opened, from 0 to 1. */
  #rides: Rides | null = null;
  #on = false;
  #open = 0;
  #aspect = 1;
  #time = 0;
  #foot = new T.Vector3();

  constructor({ scene, data, tex, calm }: Stage, light: boolean) {
    this.#calm = calm;
    this.#walk = data.walk;
    // Nobody walks through the suitcase.
    data.walk.posts = [...data.walk.posts, [...stands, 0.55]];
    this.#own = { ...data.walk };
    const old = scene.apart.get("globe-ball");
    if (old) old.visible = false;
    const map = tex.earth as T.Texture;
    map.wrapS = T.RepeatWrapping;
    this.globe = new JourneyGlobe(map, light, calm);
    // One of each, so that the graphics chip is ready for them before one plays.
    for (const look of ["gold", "ship", "train", "car"] as const)
      this.globe.ready(
        [{ by: look === "gold" ? "ship" : look, from: "san-francisco", to: "halifax", look }],
        ["0"],
      );
    this.#ride = new Ride(this.#off.signal);
    this.#case = new Case(tex.case as T.Texture);
    this.glows = [this.globe.group, this.#case.group, ...this.globe.over];
    scene.scene.add(...this.glows);
    // One begins at the globe, and not where the street does.
    const { from, to } = view.wide;
    data.start = [...floor.start[light ? "tall" : "wide"], Math.atan2(from[0] - to[0], from[2] - to[2])];
  }
  /** Made before one sees them: these ways, and what is written there. */
  ready(ways: readonly Way[], words: readonly string[]) {
    this.globe.ready(ways, words);
  }
  /** `got`: the countries that were visited, in their order. Each of them leaves a sticker on the suitcase. */
  show(sight: Sight, got: readonly string[] = []) {
    this.globe.show(sight);
    this.#case.show(got);
  }
  /** Where the page has something over the picture. Nothing is written there. */
  shut(boxes: readonly Box[]) {
    this.globe.shut(boxes);
  }
  /** The painting of a ride comes quietly before it is needed. */
  async bring(by: string, tall = this.#aspect < 1): Promise<boolean> {
    if (by !== "ship" && by !== "train") return false;
    await this.#ride.bring(by, tall);
    return true;
  }
  /**
   * On board, from where somebody stands. False: there is no painting of it, or it isn't here yet, and the ride is seen on
   * the globe.
   */
  ride(by: string, at: { x: number; z: number }, weather?: Mark): boolean {
    if ((by !== "ship" && by !== "train") || !this.#ride.has(by, this.#aspect < 1)) return false;
    this.#rides = by;
    this.#on = true;
    this.#foot.set(at.x, 0.2, at.z);
    this.#ride.begin(by, at.x, at.z, weather);
    this.#fence();
    return true;
  }
  /** Off board. Gives where one went on board, and there one stands again. Null: one wasn't on any. */
  lands(): { x: number; z: number } | null {
    if (!this.#on) return null;
    Object.assign(this.#walk, this.#own);
    this.#on = false;
    return { x: this.#foot.x, z: this.#foot.z };
  }
  #fence() {
    Object.assign(this.#walk, { posts: [], solids: [], rounds: [], arches: [], raised: [], ends: [] });
    Object.assign(this.#walk, this.#ride.walls(this.#aspect));
  }
  /** The picture is higher than it is wide. */
  get tall(): boolean {
    return this.#aspect < 1;
  }
  /** One is on board, or on the way there or back. */
  get away(): boolean {
    return this.#open > 0;
  }
  get whole(): boolean {
    return this.#open >= 1;
  }
  step(dt: number, eye: T.Vector3, camera: T.PerspectiveCamera, page: readonly [number, number, number]) {
    this.every?.(dt);
    if (!this.#calm) this.#time += dt;
    const turned = this.#aspect < 1 !== camera.aspect < 1;
    this.#aspect = camera.aspect;
    if (turned && this.#rides && this.#on) {
      const by = this.#rides;
      void this.#ride.bring(by, this.#aspect < 1).catch(() => this.lands());
      this.#fence();
    }
    this.#open = clamp(this.#open + ((this.#on ? 1 : -1) * dt) / (this.#calm ? 0.01 : OPENS), 0, 1);
    if (!this.whole) this.#case.step(dt, eye, this.#calm);
    this.globe.step(dt, camera, towardsUs(camera.aspect < 1), page);
  }
  draw(gl: T.WebGLRenderer, camera: T.PerspectiveCamera, guests: readonly T.Object3D[]) {
    if (!this.#open || !this.#rides) return;
    if (!this.#ride.has(this.#rides, camera.aspect < 1)) return;
    const part = this.#open < 1;
    if (part) this.#wave.keep(gl);
    this.#ride.draw(gl, camera.aspect, this.#time, this.#calm, guests);
    if (part) this.#wave.draw(gl, this.#open * this.#open * (3 - 2 * this.#open), this.#foot, camera);
    else this.#wave.rest();
  }
  dispose() {
    this.#off.abort();
    this.globe.dispose();
    this.#case.dispose();
    this.#ride.dispose();
    this.#wave.dispose();
  }
}
