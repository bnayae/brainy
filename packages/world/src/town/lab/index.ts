import { language, languages } from "@brainy/language";
import * as T from "three";
import type { Doer, Doing } from "../../characters/strike";
import type { Wall } from "../../moves";
import { Names } from "../plays/named";
import type { Cloud, LabData, LabUniforms, Made, Task, Three, Told } from "./data";
import { glassware } from "./glassware";
import { Joins } from "./joins";
import { neon } from "./neon";
import { neonIn } from "./neon-in";
import { climbOf, table, tilesOf } from "./table";
import { trail } from "./trail";
import { wakes } from "./wakes";

export type { Cloud, LabData, Made, Task, Told } from "./data";

export interface LabOptions extends LabUniforms {
  data: LabData;
  scene: T.Scene;
  /** The houses, by the painting they wear. */
  houses: ReadonlyMap<string, T.Mesh<T.BufferGeometry, T.ShaderMaterial>[]>;
  /** The colour of the far air. */
  mist: Three;
  /** For a phone: fewer sides on what is round. */
  light: boolean;
  /** Somebody came to where one joins things oneself, and what is asked there. Null when they have left. */
  onTask(task: Task | null): void;
  onSound(name: "tap" | "right" | "place" | "throw"): void;
  /** What the player does with the whole body, such as pointing. Null: nothing. */
  over?(make: ((o: Doer) => Doing) | null): void;
  /** Builds the programs of what comes later, before it is seen. */
  compile?(o: T.Object3D): Promise<unknown>;
}

/** How much darker the wall is for whoever climbs it, from 0 to 1. */
const DIMS = 0.4;
/** Rust begins in spots, joins, and leaves a paler orange where it is newest. */
const RUST = `uniform vec4 rust;vec3 rusted(vec3 c,vec3 p){float d=length(p-rust.xyz);if(rust.w<.01||d>rust.w+.8)return c;
 float n=vn(p.zy*7.+3.)*.55+vn(p.zy*17.)*.3+vn(p.zy*41.)*.15,far=rust.w-d+(n-.5)*1.1,k=smoothstep(0.,.34,far),l=dot(c,vec3(.3,.59,.11));
 vec3 old=vec3(.36,.185,.105),fresh=vec3(.66,.34,.15);vec3 r=mix(fresh,old,smoothstep(.0,.42,far+(n-.5)*.8))*(mix(.42,.8,smoothstep(1.5,2.4,rust.w))+1.75*l);return mix(c,r,k*.94);}`;

/**
 * What the street of chemistry has and no other place: glass and what is in it, a sign of light, a line of light in the
 * ground, the wall of the elements, and what wakes when somebody comes near. Its code comes only with that street.
 */
/** What is said to somebody who comes from another place. It stays until its words go away by themselves. */
const GREETS = "greets";
export class Lab {
  readonly joins: Joins;
  /** What one does at each place of it, over that place. */
  readonly names: Names;
  /** Where the pool is: x, height, z, and how wide it is from its middle. */
  readonly pool: readonly [x: number, y: number, z: number, r: number];
  #climbs = false;
  #dims = 0;
  /** What can be climbed here. */
  readonly climbs: readonly Wall[];
  readonly #wakes: ReturnType<typeof wakes>;
  readonly #wall: ReturnType<typeof table> | null;
  /** What may stand before the wall. */
  readonly #rest: T.Mesh[];
  /** The picture without the glass, because one sees through the glass what is behind it. */
  readonly #behind = new T.FramebufferTexture(8, 8);
  readonly #size = new T.Vector2();
  #awake = false;
  /** How dark the houses are, so that what hangs before them leads. */
  readonly #dusk = { value: 0 };

  constructor({ data, scene, houses, mist, light, onTask, onSound, over, compile, ...own }: LabOptions) {
    const { time, low } = own;
    this.pool = [...data.wakes.pool.at, data.wakes.pool.r ?? 1];
    this.#behind.minFilter = this.#behind.magFilter = T.LinearFilter;
    const { inside, clear } = glassware({ list: data.glass, time, low, mist, round: light ? 20 : 32 });
    if (inside) scene.add(inside);
    const sign = language === languages[0].id ? data.neon : neonIn(data.neon, "כימיה");
    scene.add(clear, ...neon({ ...sign, time, low }), trail({ ...data.trail, low }));
    const rust = { value: new T.Vector4() };
    this.#wakes = wakes({ ...own, spots: data.wakes, behind: this.#behind, rust });
    this.joins = new Joins({
      behind: this.#behind,
      light,
      tiles: tilesOf(data.wall),
      onTask,
      onSound,
      over,
      compile,
    });
    this.names = new Names(this.joins.places.map(({ name, hangs }) => ({ title: name, at: hangs })));
    scene.add(this.#wakes.under, this.joins.ground);
    this.#wakes.over.add(this.joins.over);
    // The gate and the stalls share a painting, and only what is near the spot turns brown.
    for (const m of new Set(houses.get("bench")?.map((o) => o.material))) {
      m.uniforms.rust = rust;
      m.fragmentShader = m.fragmentShader
        .replace("void main(){", `${RUST}void main(){`)
        .replace("vec4 t=texture2D(map,vU);", "vec4 t=texture2D(map,vU);t.rgb=rusted(t.rgb,vP);");
    }
    for (const m of new Set([...houses.values()].flat().map((o) => o.material))) {
      m.uniforms.dusk = this.#dusk;
      m.fragmentShader = m.fragmentShader
        .replace("void main(){", "uniform float dusk;void main(){")
        .replace(
          "vec4 t=texture2D(map,vU);",
          "vec4 t=texture2D(map,vU);t.rgb*=mix(vec3(1.),vec3(.44,.40,.54),dusk*step(.02,vP.y));",
        );
    }
    const [mesh] = houses.get("elements") ?? [];
    this.#rest = [...houses.values()].flat().filter((m) => m !== mesh);
    this.#wall = mesh ? table({ ...data.wall, mesh, time }) : null;
    if (this.#wall) scene.add(this.#wall.group);
    this.climbs = this.#wall ? [climbOf(data.wall)] : [];
  }
  /** Who climbs the wall has an element before them, and it is a little brighter. Null: nobody climbs. */
  climbed(at: { u: number; v: number } | null) {
    this.#climbs = !!at;
    return this.#wall?.here(at?.u ?? 0, at?.v ?? 0, !!at) ?? null;
  }
  /** The element before whoever climbs is chosen, which is always up to them. */
  picks(z: number): Told | null {
    return this.#wall?.choose(z) ?? null;
  }
  /** What shows the mirror of the place, and so isn't drawn into it. */
  get shows(): T.Object3D[] {
    return [this.#wakes.pond];
  }
  /** What is drawn over the picture. Its programs are built with those of the place. */
  get over(): T.Scene {
    return this.#wakes.over;
  }
  /** One picture on: `w` and `h` are the pixels of the page, and `ratio` how many real ones each of those has. `calm`: nothing moves. */
  step(
    dt: number,
    at: T.Vector3,
    cam: T.PerspectiveCamera,
    [w, h, ratio]: [w: number, h: number, ratio: number],
    calm: boolean,
    /** How much something else is said there now, from 0 to 1. */
    hint = 0,
  ) {
    const { joins } = this;
    // The street as it is, before a stage takes the picture.
    const named = (i: number) => !joins.on && !this.#climbs && joins.opens(joins.places[i]?.id ?? "");
    this.names.step(dt, [at.x, at.z], cam, (1 - joins.look) * (1 - hint), calm, named);
    const more = joins.step(dt, at, cam, calm);
    // Behind whoever climbs the wall is a little darker, so that the element before them stands out.
    this.#dims += ((this.#climbs ? DIMS : 0) - this.#dims) * (1 - Math.exp(-dt * 4));
    this.#wall?.step(dt, Math.max(this.joins.quiet.wall, this.#dims), this.joins.lit);
    this.#dusk.value = this.joins.quiet.street;
    this.#awake =
      this.#wakes.step(dt, at, cam, [w, h, ratio], calm, more, this.joins.on, this.joins.gate) ||
      this.joins.look > 0;
  }
  /** Draws what is awake over the finished picture. */
  draw(gl: T.WebGLRenderer, cam: T.PerspectiveCamera) {
    if (!this.#awake) return;
    const { x, y } = gl.getDrawingBufferSize(this.#size);
    const { image } = this.#behind;
    if (image.width !== x || image.height !== y) {
      this.#behind.dispose();
      Object.assign(image, { width: x, height: y });
      this.#behind.needsUpdate = true;
    }
    gl.copyFramebufferToTexture(this.#behind);
    const { autoClear } = gl;
    gl.autoClear = false;
    gl.render(this.#wakes.over, cam);
    gl.autoClear = autoClear;
  }
  /** What a finger points at (from 0 to 1, from the left and from the top): something awake, or an element. Nothing puts the light of the wall out. */
  tap(x: number, y: number, cam: T.PerspectiveCamera): Told | null {
    const told = this.#wakes.tap(x, y, cam);
    if (told) this.#wall?.choose(null);
    return told ?? this.#wall?.tap(x, y, cam, this.#rest) ?? null;
  }
  /** Lights some of the elements for as long as one is here, and says why. */
  greets({ lights, name, text }: { lights: readonly string[]; name: string; text: string }): Told | null {
    if (!this.#wall) return null;
    this.#wall.shine(lights);
    return { key: GREETS, name, text };
  }
  hush() {
    this.#wall?.choose(null);
  }
  /** What was told about is still awake, or lit. */
  near(key: string): boolean {
    return key === GREETS || this.#wakes.near(key) || !!this.#wall?.near(key);
  }
  /** How much the eye should still rise, so that a chosen element stands under its words. */
  rise(cam: T.PerspectiveCamera): number {
    return this.#wall?.rise(cam) ?? 0;
  }
  /** What has just come about, the clearest first, for whoever wants to say more about it. */
  made(): readonly Made[] {
    // What is said about the water and the gas is about the pool, so the ones that somebody built aren't offered it.
    const built = this.joins.made().filter((m) => m.name === "ice" || m.name === "proteins");
    return [...built, ...this.#wakes.made()];
  }
  /** The cloud over the pool, as long as it is there. */
  get cloud(): Cloud | null {
    return this.#wakes.cloud();
  }
  /** What is in the scene of the place is let go of with it. */
  dispose() {
    this.#behind.dispose();
    this.joins.dispose();
    this.names.dispose();
    this.#wakes.dispose();
    this.#wakes.over.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
