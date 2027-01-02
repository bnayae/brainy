import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  DataTexture,
  Group,
  Mesh,
  type PerspectiveCamera,
  RepeatWrapping,
  type Scene,
  type ShaderMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from "three";
import { play, SONG } from "../fields/tune";
import { bytes, unpack } from "../street/load";
import type { Sound } from "../street/sound";
import { readPlace } from "../town/data";
import { finished } from "../town/finished";
import { PlaceScene } from "../town/scene";
import type { View } from "../yard/film";
import { type FloorPlan, inRow, type Plan, type Tile, toRight, type YardState } from "../yard/ground";
import { picture } from "../yard/picture";
import { padDrawing } from "../yard/signs";
import type { Now, Site, SiteOptions, Way } from "../yard/site";
import { Alive, WHEN } from "./alive";
import { Fox } from "./fox";
import { Lines } from "./lines";
import { foxFiles, type MosaicLook, mosaicLook } from "./look";
import { clamp, mix, soft } from "./motion";
import { Sparks } from "./sparks";
import { DEEP, type MosaicState, SIZE, WIDE } from "./state";
import { plain, Stones } from "./stones";

/** Where the mosaic lies in the square of the geometry, by its middle, and how high it is. */
const [CX, CZ] = [10.2, 12.6];
const TOP = 0.07;
/** From so many pixels for a metre one sees well what is asked about, also when all of the fox is in the picture. */
const LARGE = 40;
/** How much of the floor on each side of the fox is only its frame, in metres. */
const FRAME = -SIZE.x0 * SIZE.unit - 0.3;
/** What stands nearer than this would be between the camera and the mosaic. */
const NEAREST = 21;
/** The fox stands up in the middle of the mosaic. */
const MIDDLE: Tile = [12.5, 8.5];
/** How near one comes to the fox, in metres. */
const APART = 1.5;
const { x0, y0, unit } = SIZE;
/** From the drawing to the world. */
const inWorld = (x: number, y: number): [x: number, z: number] => [
  CX - WIDE / 2 + (x - x0) * unit,
  CZ + DEEP / 2 - (y - y0) * unit,
];
const near = CZ + DEEP / 2;
/** The last stones get their colour before the fox moves, in seconds. */
const WAIT = 3.4;
/** It is as long as the short tune of a part. */
const SHORT = 2.6;
const still: Way = { from: [CX, 9, 30], till: [CX, 9, 30], look: [CX, 0, CZ], end: [CX, 0, CZ], fov: 42 };

/**
 * A mosaic of a fox on the square of the geometry. Every part of it gets its colour from light, and when all of them have
 * it the fox stands up, runs a round and goes back into the floor.
 */
export class MosaicSite implements Site {
  readonly group = new Group();
  readonly weight = 3_020_000;
  readonly tilt = { up: 0.84, wide: 0.7 };
  readonly fov = { up: 42, wide: 42 };
  readonly top = TOP;
  readonly near = near;
  readonly from: Tile = [CX - 3, near + 4.4];
  readonly drop = { inside: "place", outside: "place" } as const;
  readonly drawings: Site["drawings"] = { aim: (line, fill) => padDrawing("aim", line, fill) };
  readonly #o: SiteOptions;
  readonly #look: MosaicLook;
  readonly #sparks: Sparks;
  readonly #lines: Lines;
  #place!: PlaceScene;
  #stones!: Stones;
  #slab!: Mesh<BufferGeometry, ShaderMaterial>;
  #maps: Texture[] = [];
  #state: MosaicState | null = null;
  #sun = new Vector3(0, 1, 0);
  #gl?: WebGLRenderer;
  /** What the living fox is got ready with. */
  #stage?: { scene: Scene; camera: PerspectiveCamera };
  readonly #bin = new AbortController();
  #alive: Alive | null = null;
  #coming = false;
  /** Seconds since the fox began to live. It goes on by its own clock, also when the camera has left it. */
  #lives: number | null = null;
  /** It lived already, since the last part got its colour. */
  #lived = false;
  #music?: () => void;
  #tune?: () => void;
  #who = { x: CX, z: near + 2 };
  /** Where the camera of the fox is, and when that was. */
  #view = { t: -1, eye: new Vector3(), look: new Vector3() };

  constructor(options: SiteOptions) {
    this.#o = options;
    this.#look = mosaicLook(options.look);
    const { line, height, spill, inked } = this.#look;
    this.#lines = new Lines({ line, height, spill, inked });
    this.#lines.mesh.position.set(CX, TOP + 0.012, CZ);
    this.#sparks = new Sparks(options.light, spill, inked);
    this.group.add(this.#lines.mesh, this.#sparks.mesh);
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

  leftOf = ({ w }: FloorPlan) => CX - w / 2;
  /**
   * What is asked about and the circle in front of the mosaic are seen together, as near as they fit. When a part has its
   * colour all of the fox is seen, and on a tablet always: there it is large enough also upright. `across`: how wide the
   * picture is, in pixels.
   */
  planOf({ w, h, part, far }: FloorPlan, upright: boolean, across = 0): Plan {
    const { x0, x1, y1 } = part ?? { x0: 0, x1: w, y1: h };
    const middle = clamp((x0 + x1) / 2 - w / 2, 2.4 - w / 2, w / 2 - 2.4);
    const y = -1.55;
    const room = upright ? 3.2 : 4.2;
    const ways = inRow(y, room);
    const aside = ([x, z]: Tile): Tile => [x + middle, z];
    const all = upright && across / w > LARGE;
    // On a tablet the fox itself fills the width, and the frame around it may go out at the sides.
    const side = all && !far ? w / 2 - FRAME : w / 2 + 0.2;
    const view =
      far || all
        ? { x0: -side, x1: side, y0: y - 1.2, y1: h + 0.1 }
        : {
            x0: Math.min(x0 - w / 2 - 1.1, middle - 1.4),
            x1: Math.max(x1 - w / 2 + 1.1, middle + 1.4),
            y0: y - 1.2,
            y1: y1 + 0.5,
          };
    return {
      pads: {
        aim: [middle, y],
        line: [middle - 2.4, y],
        ...toRight([middle + 2.4, y]),
        way0: aside(ways.way0),
        way1: aside(ways.way1),
        way2: aside(ways.way2),
      },
      dial: upright ? [middle, y - 1.8] : [middle + 3, y],
      beside: [middle + 2.2, y],
      start: [middle - 1.7, y - 0.35],
      view,
    };
  }
  holds = () => true;
  heightAt = (z: number, x = CX) =>
    Math.abs(z - CZ) < DEEP / 2 + 0.03 && Math.abs(x - CX) < WIDE / 2 + 0.03 ? TOP : 0;
  /** Nobody stands where the fox runs. */
  stand(_: Tile, [x, z]: Tile): [x: number, z: number] {
    const to = { x, z: Math.max(z, CZ - DEEP / 2 - 1.6) };
    const fox = this.#lives !== null && this.#alive?.at;
    if (fox) {
      const [dx, dz] = [to.x - fox.x, to.z - fox.z];
      const far = Math.hypot(dx, dz) || 1;
      if (far < APART) {
        to.x = fox.x + (dx / far) * APART;
        to.z = fox.z + (dz / far) * APART;
      }
    }
    this.#who = to;
    return [to.x, to.z];
  }
  wayTo = (_: Tile, to: Tile) => to;

  // ---- What it shows

  async load(count: (n: number) => void, signal: AbortSignal, max: number) {
    const { place, stones, order, inked } = this.#look;
    const all = Math.max(max, 2048);
    const bring = (url: string, most = all) => picture(url, most, count, signal);
    const [{ place: data, parts }, tex, colours, turns] = await Promise.all([
      // Nobody leaves through a gate here: the map leads away. So there are none.
      readPlace(place.file, count, signal, ["square", "roofs", "stage", "fields", "mosaic"]),
      Promise.all(Object.entries(place.pictures).map(async ([k, url]) => [k, await bring(url)] as const)),
      bring(stones),
      // What it says is about single stones, so it can't be made smaller.
      bring(order, Number.POSITIVE_INFINITY),
    ]);
    const pictures = Object.fromEntries(tex) as Record<string, Texture>;
    for (const [k, t] of Object.entries(pictures)) {
      t.anisotropy = 8;
      if (["paving", "bricks", "tower", "ring"].includes(k)) t.wrapS = t.wrapT = RepeatWrapping;
    }
    colours.anisotropy = 8;
    data.cards = data.cards.filter(([, , z]) => z < NEAREST);
    const seen = parts.flatMap((p) => {
      const spots = p.spots.filter(([, , z = 0]) => z < NEAREST);
      // One never leaves the mosaic here, so what is heavy stays far.
      return spots.length ? [{ ...p, spots, index: p.thin ?? p.index }] : [];
    });
    this.#place = new PlaceScene(data, seen, pictures, max < 4096, false, undefined, undefined, inked);
    if (data.mood.sun) this.#sun.fromArray(data.mood.sun.dir).normalize();
    const side = paper(inked ? "#ffffff" : "#5a5480");
    this.#maps = [...Object.values(pictures), colours, turns, side];
    this.#stones = new Stones(this.#place.painted(colours), colours, turns, inked);
    this.#stones.mesh.position.set(CX, TOP, CZ);
    const box = new BoxGeometry(WIDE + 0.06, TOP, DEEP + 0.06).translate(CX, TOP / 2 - 0.004, CZ);
    const { count: n } = box.getAttribute("position");
    box.setAttribute("shade", new BufferAttribute(new Float32Array(n).fill(1), 1));
    this.#slab = new Mesh(box, this.#place.painted(side));
    this.#place.scene.add(this.#slab, this.#stones.mesh);
    this.group.add(this.#place.scene);
    if (this.#state) this.#lay(this.#state, true);
  }
  /** The shadows of the day are worked out once, before the first picture. */
  ready(gl: WebGLRenderer) {
    this.#gl = gl;
    this.#place.ready(gl);
  }
  async settle(_: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    this.#stage = { scene, camera };
    if (this.#state?.soon) await this.#call();
  }
  /** The living fox comes when only a few parts are left. Without it the mosaic is whole all the same. */
  async #call() {
    if (this.#coming || !this.#stage || !this.#gl) return;
    this.#coming = true;
    const { signal } = this.#bin;
    const count = () => {};
    try {
      const [shape, coat, stone, eye] = await Promise.all([
        bytes(foxFiles.shape, count, signal).then(unpack),
        picture(foxFiles.coat, 1024, count, signal),
        picture(foxFiles.stone, 1024, count, signal),
        picture(foxFiles.eye, 512, count, signal),
      ]);
      if (signal.aborted) return;
      const { inked } = this.#look;
      const fox = new Fox(
        shape,
        { coat, stone, eye },
        { sun: this.#sun, bright: "#fff4e2", dim: "#9d86b4", rim: "#fff0cf", inked },
      );
      const alive = new Alive(fox, shape, {
        at: inWorld,
        middle: inWorld(...MIDDLE),
        top: TOP,
        unit,
        half: DEEP / 2,
      });
      const { scene, camera } = this.#stage;
      await this.#gl.compileAsync(alive.group, camera, scene);
      if (signal.aborted) return alive.dispose();
      alive.group.visible = false;
      this.#alive = alive;
      this.group.add(alive.group);
      if (this.#state?.whole) this.#wake(0);
    } catch (e) {
      this.#coming = false;
      if (!signal.aborted) console.warn("The fox can't come:", e);
    }
  }
  show({ mosaic }: YardState, fresh: boolean) {
    if (!mosaic) return;
    const old = this.#state;
    this.#state = mosaic;
    if (fresh && this.#lives !== null) this.#sleep();
    this.#lay(mosaic, fresh || !old);
  }
  #lay(s: MosaicState, fresh: boolean) {
    this.#lines.show(s, fresh);
    if (s.soon) void this.#call();
    const stones = this.#stones as Stones | undefined;
    if (!stones) return;
    if (!s.whole) this.#lived = false;
    else {
      finished("mosaic");
      this.#wake(WAIT);
    }
    for (const p of s.done) stones.set(p, 1);
    // What nobody asked about yet is bare, also when it had its colour in another round.
    const seen = new Set([...s.done, ...s.also, ...s.asked]);
    for (const p of stones.parts) if (!seen.has(p)) stones.set(p, 0);
    s.asked.forEach((p, i) => {
      stones.set(p, s.ghost ? 0 : (s.full?.[i] ?? 0));
    });
    // The others get theirs one after another.
    s.also.forEach((p, i) => {
      stones.set(p, 1, 0.5 + i * 0.28);
    });
    stones.ask(s.ghost || s.all || s.full ? [] : s.asked);
    if (fresh) stones.jump();
  }
  light([x, y]: Tile, inside: boolean) {
    this.#sparks.at(CX - WIDE / 2 + x + 0.5, TOP + 0.03, near - y - 0.5, inside);
  }
  spark(tile: Tile) {
    if (!this.#o.calm) this.light(tile, true);
  }
  wear(_: string, light: string) {
    this.#sparks.colour(light);
  }
  get moving() {
    return this.#lines.moving;
  }
  step(dt: number, { calm, camera }: Now) {
    this.#place.follow(camera);
    if (!calm) this.#place.time.value += dt;
    this.#sparks.step(dt);
    this.#lines.step(dt, calm);
    this.#stones.step(dt, calm);
    const dim = this.#state?.ghost ? 1 : 0;
    const { u } = this.#stones;
    u.dim.value += (dim - u.dim.value) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    if (this.#lives === null || !this.#alive) return;
    // With less motion it stands there for a while, and is a mosaic again.
    this.#lives += dt;
    if (this.#lives > (calm ? STANDS : this.#alive.end + 0.1)) return this.#sleep();
    if (this.#lives < 0) return;
    if (!this.#alive.group.visible) {
      this.#alive.lead(this.#who);
      this.#alive.group.visible = true;
    }
    const t = calm ? WHEN.shake : this.#lives;
    this.#alive.show(t, this.#gl);
    u.gone.value = this.#alive.empty(t);
  }
  /** The fox begins to live, once for every time that the mosaic is whole. `wait`: in so many seconds. */
  #wake(wait: number) {
    if (this.#lived || !this.#alive) return;
    this.#lived = true;
    this.#lives = -wait;
    this.#view.t = -1;
  }
  #sleep() {
    this.#lives = null;
    this.#stones.u.gone.value = 0;
    if (this.#alive) this.#alive.group.visible = false;
  }

  // ---- The shows

  /** A part has its colour: a short tune, and the camera stays. When all of them have it, the fox lives. */
  get party(): Site["party"] {
    const eye = { up: still, wide: still };
    if (this.#lives === null) return { seconds: SHORT, before: 0, eye, stays: true };
    const end = this.#o.calm ? STANDS : (this.#alive?.end ?? 0) + 1;
    return { seconds: end - this.#lives, before: 0, eye };
  }
  begin({ mixer }: Sound, id: number) {
    // Its tune comes with its first step out of the floor.
    this.#tune = () => {
      if (mixer) this.#music = play(mixer.context, mixer.out, id);
    };
    if (this.#lives === null) this.#sing();
  }
  during() {
    if ((this.#lives ?? 0) >= 0) this.#sing();
  }
  #sing() {
    this.#tune?.();
    this.#tune = undefined;
  }
  end(softly: boolean) {
    if (!softly) this.#music?.();
    this.#music = undefined;
    this.#tune = undefined;
  }
  /** Around the fox: near when it wakes, along with it while it runs, and all of the mosaic when it is back. */
  film(_: number, aspect: number): View | null {
    const alive = this.#alive;
    if (this.#lives === null || !alive) return null;
    const t = this.#o.calm ? 0 : Math.max(0, this.#lives);
    const upright = aspect < 1;
    const fov = upright ? 58 : 48;
    const at = alive.spot(t);
    const wakes = soft(0.6, 2.6, t) * (1 - soft(alive.back + 0.5, alive.back + 2.1, t));
    const runs = soft(4.7, 6, t) * (1 - soft(alive.back - 1.4, alive.back - 0.2, t));
    const [dx, dz] = [at.x - CX, at.z - CZ];
    const close = wakes * (1 - runs);
    const look = new Vector3(
      CX + dx * (upright ? 0.9 : 0.5 + 0.32 * runs) * wakes + 0.35 * close,
      0.9 + 0.35 * close - 0.1 * runs,
      CZ - 0.4 + dz * (0.3 + 0.28 * runs) * wakes,
    );
    let eye = new Vector3(
      CX + dx * 0.18 * wakes + 1.3 * close,
      5 - 2.7 * close - 0.2 * runs,
      near + 6.9 - 5.4 * close,
    );
    if (upright) {
      // The picture is narrow, so it is seen from as far as its width needs: all of the floor, the fox, or its way.
      const half = mix(mix(WIDE / 2 + 0.3, 3, wakes), 4.6, runs * wakes);
      const far = half / (Math.tan((fov * Math.PI) / 360) * aspect);
      const up = mix(mix(0.55, 0.26, wakes), 0.4, runs * wakes);
      eye = new Vector3(0, Math.sin(up), Math.cos(up)).multiplyScalar(far).add(look);
    }
    if (this.#o.calm) return { eye: eye.toArray(), look: look.toArray(), fov };
    const v = this.#view;
    const much = v.t < 0 ? 1 : 1 - Math.exp(-Math.max(0, t - v.t) * 3.2);
    v.t = t;
    v.look.lerp(look, much);
    v.eye.lerp(eye, much);
    return { eye: v.eye.toArray(), look: v.look.toArray(), fov };
  }
  dispose() {
    this.#bin.abort();
    this.#music?.();
    this.#alive?.dispose();
    this.#stones?.dispose();
    this.#place?.dispose();
    this.#lines.dispose();
    this.#sparks.dispose();
    for (const t of this.#maps) t.dispose();
  }
}
/** Seconds that it stands there for whoever asked for less motion. */
const STANDS = Math.max(SONG, 5);
/** One colour, as a picture. */
function paper(hex: string) {
  const t = new DataTexture(new Uint8Array([...plain(hex).map((v) => Math.round(v * 255)), 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}
export const mosaic = (o: SiteOptions): Site => new MosaicSite(o);
