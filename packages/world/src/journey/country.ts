import * as T from "three";
import { Pictures } from "../street/place/place";
import { SIDE } from "../town/globe/eye";
import type { Lit, Room, Ways } from "./inside";
import { Solids } from "./solid";

export type Spot = readonly [x: number, y: number, z: number];
/** A painting that stands there: where the middle of its foot is, and how high it is. */
export interface Stands {
  at: Spot;
  high: number;
}
/** What every stop in a country is made of: where its files are. */
export interface Painted {
  tall: string;
  wide: string;
  floor: string;
  left: string;
  right: string;
  /** Whoever lives there. */
  who: string;
}
export interface Places {
  /** What one sees far away: its middle, and how wide it is. */
  far: Ways<{ at: Spot; wide: number }>;
  left: Ways<Stands>;
  right: Ways<Stands>;
  who: Ways<Stands>;
  /** What the ground is coloured with, and how often it lies there: to the side, and away from us. */
  ground: { color: string; times: readonly [number, number] };
}
export const picture = (name: string) =>
  new URL(`../../assets/town/journey/${name}.avif`, import.meta.url).href;
export const ease = (k: number) => {
  const a = Math.min(1, Math.max(0, k));
  return a * a * (3 - 2 * a);
};
/** What was drawn in a canvas, for the graphics chip. */
export function texture(el: HTMLCanvasElement): T.CanvasTexture {
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}
export type Sheet = T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;

// Who stands there breathes: from the hips up they go a little to the side and back, and their feet stay.
const whoVertex =
  "uniform float time;varying vec2 v;void main(){v=uv;vec3 p=position;float k=smoothstep(.32,1.,uv.y);p.x+=k*.012*sin(time*.9);p.y+=k*.007*sin(time*1.7);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}";
const whoFragment = `uniform sampler2D map;uniform vec3 dim;varying vec2 v;void main(){gl_FragColor=texture2D(map,v);if(gl_FragColor.a<.01)discard;gl_FragColor.rgb*=dim;
 #include <colorspace_fragment>
}`;

/**
 * A stop in a country: its painting far away, what stands at its two sides, somebody who lives there, and a ground to walk
 * on. What one does there stands in the middle, and is built by each stop itself.
 */
export abstract class Country<F extends Painted = Painted> implements Room {
  readonly group = new T.Group();
  abstract readonly behind: string;
  abstract readonly light: Lit;
  readonly shot = {
    tall: { from: [0, 3, 7.6], to: [0, 1.66, 0], fov: 46 },
    wide: { from: [0, 2.5, 7], to: [0, 1.6, 0], fov: 32 },
  } satisfies Room["shot"];
  readonly start: Room["start"] = { tall: [0.46, -0.14], wide: [1.98, 0.1] };
  readonly floor: Room["floor"] = { tall: [-1.7, 1.7, -1.1, 2], wide: [-4.2, 4.2, -1.1, 1.8] };
  protected readonly calm: boolean;
  protected readonly tex: Partial<Record<keyof F, T.Texture>> = {};
  /** For which picture it stands there now. Null: it isn't built yet. */
  protected tall: boolean | null = null;
  #lit: Solids | null = null;
  readonly #files: F;
  readonly #places: Places;
  readonly #pictures: Pictures;
  readonly #rest: { dispose(): void }[] = [];
  readonly #stand = new Map<"far" | "left" | "right" | "who" | "under", T.Mesh>();
  #who: T.ShaderMaterial | null = null;

  constructor(signal: AbortSignal, calm: boolean, files: F, places: Places) {
    this.#pictures = new Pictures(signal);
    this.calm = calm;
    this.#files = files;
    this.#places = places;
  }
  /** Solid things, in the light of this place. */
  protected get solids(): Solids {
    this.#lit ??= new Solids(
      new T.Vector3(...this.light.from).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), SIDE),
    );
    return this.#lit;
  }
  /** What one does there is made, once. */
  protected abstract furnish(): void;
  /** It goes to where it belongs in a tall picture, or in a wide one. */
  protected abstract settle(tall: boolean): void;
  protected abstract goes(dt: number, time: number): void;

  async bring(tall: boolean) {
    const names = (Object.keys(this.#files) as (keyof F & string)[]).filter(
      (k) => k !== (tall ? "wide" : "tall") && !this.tex[k],
    );
    await Promise.all(
      names.map(async (k) => {
        const map = await this.#pictures.get(this.#files[k] as string, 2200);
        map.minFilter = T.LinearMipmapLinearFilter;
        this.tex[k] = map;
      }),
    );
  }
  has(tall: boolean) {
    return (Object.keys(this.#files) as (keyof F)[]).every(
      (k) => k === (tall ? "wide" : "tall") || !!this.tex[k],
    );
  }
  /** It is let go of at the end. */
  protected own<D extends { dispose(): void }>(d: D): D {
    this.#rest.push(d);
    return d;
  }
  /** Something flat that is drawn by us, and its picture may change. */
  protected sheet(wide: number, high: number, order: number): Sheet {
    const m = new T.Mesh(
      this.own(new T.PlaneGeometry(wide, high)),
      this.own(new T.MeshBasicMaterial({ transparent: true, depthWrite: false })),
    );
    m.renderOrder = order;
    return m;
  }
  /** Puts another picture on it, and lets go of the one before. */
  protected paints(m: Sheet, el: HTMLCanvasElement) {
    m.material.map?.dispose();
    m.material.map = texture(el);
    m.material.needsUpdate = true;
  }
  readonly #dim = new T.Color(1, 1, 1);
  #ground: Sheet | null = null;
  /** It gets dark: from 0, the day, to 1. Whoever stands near something that shines stays brighter than what is far. */
  protected darkens(k: number) {
    const to = (c: T.Color, [r, g, b]: Spot) =>
      c.setRGB(1 + (r - 1) * k, 1 + (g - 1) * k, 1 + (b - 1) * k, T.LinearSRGBColorSpace);
    to(this.#dim, [0.62, 0.5, 0.58]);
    to(this.solids.dim, [0.4, 0.34, 0.5]);
    for (const [name, c] of [
      ["far", [0.13, 0.15, 0.36]],
      ["left", [0.16, 0.17, 0.36]],
      ["right", [0.5, 0.36, 0.42]],
    ] as const)
      to((this.#stand.get(name) as Sheet).material.color, c);
    const ground = this.#ground?.material.color;
    if (ground) ground.set(this.#places.ground.color).multiply(to(new T.Color(), [0.3, 0.25, 0.42]));
  }
  /** A soft shadow on the ground: where it lies, and how wide and deep it is. */
  protected shadow(x: number, z: number, wide: number, deep: number): T.Mesh {
    this.#dark ??= this.#shade();
    const m = new T.Mesh(this.#one, this.#dark);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(wide, deep, 1);
    m.position.set(x, 0.006, z);
    m.renderOrder = -5;
    this.group.add(m);
    return m;
  }
  #dark: T.Material | null = null;
  readonly #one = this.own(new T.PlaneGeometry(1, 1));
  #shade() {
    const el = document.createElement("canvas");
    el.width = el.height = 128;
    const c = el.getContext("2d") as CanvasRenderingContext2D;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(52,28,40,.62)");
    g.addColorStop(0.55, "rgba(52,28,40,.4)");
    g.addColorStop(1, "rgba(52,28,40,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return this.own(
      new T.MeshBasicMaterial({ map: this.own(texture(el)), transparent: true, depthWrite: false }),
    );
  }
  #paints() {
    const t = this.tex as Record<keyof Painted, T.Texture>;
    const { color, times } = this.#places.ground;
    t.floor.wrapS = t.floor.wrapT = T.RepeatWrapping;
    t.floor.anisotropy = 8;
    const ground = this.own(new T.PlaneGeometry(30, 16, 1, 48));
    const uv = ground.getAttribute("uv");
    // Far away the ground goes over into that of the painting, without an edge.
    const clear = new Float32Array(uv.count * 4).fill(1);
    for (let i = 0; i < uv.count; i++) {
      clear[i * 4 + 3] = ease((1 - uv.getY(i)) * 15);
      uv.setXY(i, uv.getX(i) * times[0], uv.getY(i) * times[1] + 0.3);
    }
    ground.setAttribute("color", new T.BufferAttribute(clear, 4));
    const earth = new T.Mesh(
      ground,
      this.own(new T.MeshBasicMaterial({ map: t.floor, color, vertexColors: true, transparent: true })),
    );
    this.#ground = earth;
    earth.rotation.x = -Math.PI / 2;
    earth.position.z = -0.4;
    earth.renderOrder = -8;
    // It is flat and all else stands on it or before it, so nothing of it hides a painting behind.
    earth.material.depthWrite = false;
    const far = new T.Mesh(this.#one, this.own(new T.MeshBasicMaterial({ depthWrite: false })));
    far.renderOrder = -9;
    this.#stand.set("far", far);
    for (const [name, order] of [
      ["left", -7],
      ["right", -6],
    ] as const) {
      const m = new T.Mesh(
        this.#one,
        this.own(new T.MeshBasicMaterial({ map: t[name], transparent: true, depthWrite: false })),
      );
      m.renderOrder = order;
      this.#stand.set(name, m);
    }
    this.#who = this.own(
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: t.who }, time: { value: 0 }, dim: { value: this.#dim } },
        vertexShader: whoVertex,
        fragmentShader: whoFragment,
      }),
    );
    const who = new T.Mesh(this.own(new T.PlaneGeometry(1, 1, 1, 24)), this.#who);
    // They stand before all that hangs or swims there, and aren't solid, so they come after it.
    who.renderOrder = 8;
    this.#stand.set("who", who);
    this.#stand.set("under", this.shadow(0, 0, 1.25, 0.62));
    this.group.add(earth, ...this.#stand.values());
  }
  #builds(tall: boolean) {
    if (!this.#who) {
      this.#paints();
      this.furnish();
    }
    const now = tall ? "tall" : "wide";
    this.tall = tall;
    const size = (t?: T.Texture) =>
      (t?.image ?? { width: 1, height: 1 }) as { width: number; height: number };
    const t = this.tex as Record<keyof Painted, T.Texture>;
    const { far, left, right, who } = this.#places;
    const sky = this.#stand.get("far") as Sheet;
    sky.material.map = t[now];
    sky.material.needsUpdate = true;
    sky.position.set(...far[now].at);
    sky.scale.set(far[now].wide, (far[now].wide * size(t[now]).height) / size(t[now]).width, 1);
    for (const [name, { at, high }] of [
      ["left", left[now]],
      ["right", right[now]],
      ["who", who[now]],
    ] as const) {
      const m = this.#stand.get(name) as T.Mesh;
      m.position.set(at[0], at[1] + high / 2, at[2]);
      m.scale.set((high * size(t[name]).width) / size(t[name]).height, high, 1);
    }
    this.#stand.get("under")?.position.set(who[now].at[0], 0.006, who[now].at[2] + 0.06);
    this.settle(tall);
  }
  step(dt: number, time: number, tall: boolean) {
    if (this.has(tall) && this.tall !== tall) this.#builds(tall);
    if (this.tall === null) return;
    if (this.#who) this.#who.uniforms.time = { value: this.calm ? 0 : time };
    this.goes(dt, time);
  }
  dispose() {
    this.#lit?.dispose();
    for (const d of this.#rest) d.dispose();
    this.#pictures.dispose();
  }
}
/** A beam of wood, with its grain along it. */
export function beam(x: number, y: number, z: number, long = Math.max(x, y, z)) {
  const g = new T.BoxGeometry(x, y, z);
  const [uv, p, n] = [g.getAttribute("uv"), g.getAttribute("position"), g.getAttribute("normal")];
  for (let i = 0; i < uv.count; i++) {
    const up = y === long;
    const a = up ? p.getY(i) : p.getX(i);
    const b = Math.abs(n.getZ(i)) > 0.5 ? (up ? p.getX(i) : p.getY(i)) : p.getZ(i);
    uv.setXY(i, b * 0.8 + 0.37, a * 0.45 + 0.2);
  }
  return g;
}
