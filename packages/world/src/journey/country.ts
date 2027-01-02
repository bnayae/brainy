import * as T from "three";
import { Carry, type Load, newLoad } from "../characters/carry";
import type { Doer, Doing } from "../characters/strike";
import { type Around, Life } from "../people/life";
import { Person } from "../people/person";
import type { Who } from "../people/rigs";
import { Pictures } from "../street/place/place";
import { SIDE } from "../town/globe/eye";
import type { Lit, Room, Ways } from "./inside";
import { type Look, Solids } from "./solid";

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
/** A spot of the floor: to the right, and towards us. */
export type Flat = readonly [x: number, z: number];
/** Where one stands to do something, and what one looks at from there. */
export interface Stand {
  at: Flat;
  to: Flat;
}
/** One has come near enough to reach it, in metres. */
const NEAR = 0.3;
/** How high a picture that lies over the place is, when it is 1 wide. */
export const GLIMPSE = { wide: 1180, high: 720 } as const;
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
  readonly #stand = new Map<"far" | "left" | "right" | "under", T.Mesh>();
  /** Who lives there, and what they do now. */
  protected abstract readonly who: Who;
  #life: Life | null = null;
  /** What their work does to what stands before them. */
  protected get work(): Life["work"] {
    return this.#life?.work ?? { since: 99, round: 0 };
  }

  constructor(signal: AbortSignal, calm: boolean, files: F, places: Places) {
    this.#pictures = new Pictures(signal);
    this.calm = calm;
    this.#files = files;
    this.#places = places;
  }
  /** Solid things, in the light of this place. */
  protected get solids(): Solids {
    this.#lit ??= new Solids(this.sun);
    return this.#lit;
  }
  /** Where the light comes from, in the street. */
  protected get sun(): T.Vector3 {
    return new T.Vector3(...this.light.from).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), SIDE);
  }
  /** What whoever lives there does now: their own work, or they look on. */
  protected abstract around(): Omit<Around, "child">;
  /** Where the child is, from whoever lives there. */
  #child(): Around["child"] {
    const { at } = this.#places.who[this.tall ? "tall" : "wide"];
    if (!this.carry) return [1.2, 1.6];
    const me = this.group.worldToLocal(this.carry.out([0, 0, 0]));
    return [me.x - at[0], me.z - at[2]];
  }
  // ---- The hands of whoever plays do the work, and not a tool that hangs in the air

  protected readonly load: Load = newLoad();
  protected carry: Carry | null = null;
  readonly does = (o: Doer): Doing => {
    this.carry = new Carry(o, this.load);
    return this.carry;
  };
  /** Where one goes to now, and what one looks at there. Null: wherever one likes. */
  stand(_tall: boolean): Stand | null {
    return null;
  }
  /** Whoever plays came to where the work is. */
  protected get there(): boolean {
    const to = this.stand(this.tall ?? true);
    if (!this.carry || !to) return true;
    const me = this.group.worldToLocal(this.carry.out([0, 0, 0]));
    return Math.hypot(me.x - to.at[0], me.z - to.at[1]) < NEAR;
  }
  /**
   * A hand has the handle of a tool: where on it, which way the handle goes there, and where the palm looks, as the body
   * sees it. All but the palm in the measure of the tool.
   */
  protected holds(
    side: "Left" | "Right",
    tool: T.Object3D,
    much: number,
    grip: { at: Spot; way: Spot; palm: Spot; round: number },
  ) {
    const c = this.carry;
    if (!c) return;
    tool.updateWorldMatrix(true, false);
    const g = this.load.hands[side];
    tool.localToWorld(g.at.set(...grip.at));
    g.rod = c.way(new T.Vector3(...grip.way).transformDirection(tool.matrixWorld));
    const size = tool.getWorldScale(new T.Vector3()).x;
    Object.assign(g, { much, palm: grip.palm, round: grip.round * size });
    this.load.eyes = much > 0.5 ? tool.getWorldPosition(this.load.eyes ?? new T.Vector3()) : null;
  }
  /** Nothing is held any more, and the arms hang again. */
  protected lets(dt: number) {
    const k = Math.exp(-dt * 9);
    for (const g of Object.values(this.load.hands)) g.much = g.much < 0.01 ? 0 : g.much * k;
    this.load.eyes = null;
  }

  // ---- A picture that lies over the place for a while: something from near

  #glimpse: Sheet | null = null;
  #glimpsed = "";
  #closer = 0;
  /** `key`: which one it is. Null: none, and it goes away. */
  protected glimpse(dt: number, key: string | null, draw: () => HTMLCanvasElement) {
    if (!this.#glimpse) {
      if (!key) return;
      this.#glimpse = this.sheet(1, GLIMPSE.high / GLIMPSE.wide, 9);
      this.group.add(this.#glimpse);
    }
    const m = this.#glimpse;
    if (key && key !== this.#glimpsed) {
      this.#glimpsed = key;
      this.paints(m, draw());
    }
    const k = this.calm ? 1 : dt / 0.45;
    this.#closer += Math.max(-k, Math.min(k, (key ? 1 : 0) - this.#closer));
    const c = ease(this.#closer);
    m.visible = c > 0.01;
    this.nearly(m, c);
    m.material.opacity = c;
  }
  /**
   * Where a picture from near lies: in a tall picture over the heads of all who stand there, and in a wide one between them.
   * `seen`: how much of it is there already, from 0 to 1.
   */
  protected nearly(m: T.Object3D, seen: number) {
    m.position.set(this.tall ? 0 : -0.62, (this.tall ? 2.64 : 1.78) - (1 - seen) * 0.2, 0.1);
    m.scale.setScalar(this.tall ? 2.14 : 1.96);
  }

  // ---- A board on two legs

  /** `high`: of what it holds, when that is 1 wide. All of it in that measure, around its middle. */
  protected easel(to: T.Object3D, high: number, planks: T.Texture, foot: number) {
    const wood = this.own(planks.clone());
    wood.wrapS = T.RepeatWrapping;
    wood.wrapT = T.MirroredRepeatWrapping;
    wood.needsUpdate = true;
    const add = (g: T.BufferGeometry, look: Look, at: readonly Spot[]) =>
      this.solids.add(to, g, { ...look, map: wood }, at, 0.012);
    add(beam(1.07, high + 0.06, 0.035, 9), DARK, [[0, 0, -0.03]]);
    const top = high / 2 + 0.11;
    const mid = (top - foot) / 2;
    add(beam(0.055, top + foot, 0.05), WOOD, [[-0.38, mid, -0.075], [0.38, mid, -0.075]]); // biome-ignore format: two legs
    add(beam(0.9, 0.05, 0.035), DARK, [[0, 0.3 - foot, -0.06]]);
    // The ledge, where the tools lie.
    add(beam(1.14, 0.045, 0.11), WOOD, [[0, ledgeOf(high), 0.02]]);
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
    const who = this.own(new Person(this.who, t.who, this.#dim));
    this.#life = new Life(this.who, who);
    // They stand before all that hangs or swims there, and aren't solid, so they come after it.
    who.mesh.renderOrder = 8;
    this.#stand.set("under", this.shadow(0, 0, 1.25, 0.62));
    this.group.add(earth, ...this.#stand.values(), who.mesh);
  }
  #builds(tall: boolean) {
    if (!this.#life) {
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
    ] as const) {
      const m = this.#stand.get(name) as T.Mesh;
      m.position.set(at[0], at[1] + high / 2, at[2]);
      m.scale.set((high * size(t[name]).width) / size(t[name]).height, high, 1);
    }
    const person = (this.#life as unknown as Life).person.mesh;
    person.position.set(...who[now].at);
    person.scale.setScalar(who[now].high);
    this.#stand.get("under")?.position.set(who[now].at[0], 0.006, who[now].at[2] + 0.06);
    this.settle(tall);
  }
  step(dt: number, time: number, tall: boolean) {
    if (this.has(tall) && this.tall !== tall) this.#builds(tall);
    if (this.tall === null) return;
    this.goes(dt, time);
    this.#life?.step(dt, time, { ...this.around(), child: this.#child() }, this.calm);
  }
  dispose() {
    this.#glimpse?.material.map?.dispose();
    this.#lit?.dispose();
    for (const d of this.#rest) d.dispose();
    this.#pictures.dispose();
  }
}
const WOOD: Look = { color: "#f0c9a0", shade: "#8f7aa0", shine: 0 };
const DARK: Look = { color: "#b98d6e", shade: "#8a78a4", shine: 0 };
/** Where the ledge of a board is, in the measure of what it holds. */
export const ledgeOf = (high: number) => -high / 2 - 0.04;
/** A part of a painting, in parts of it: from where at its left and its top, and how wide. */
export interface Crop {
  x: number;
  y: number;
  of: number;
}
/** A picture that lies over the place: what is drawn in it, with its round corners and its line of ink. */
export function framed(draw: (c: CanvasRenderingContext2D, wide: number, high: number) => void) {
  const el = document.createElement("canvas");
  const { wide, high } = GLIMPSE;
  el.width = wide;
  el.height = high;
  const c = el.getContext("2d") as CanvasRenderingContext2D;
  const edge = () => {
    c.beginPath();
    c.roundRect(9, 9, wide - 18, high - 18, 54);
  };
  edge();
  c.save();
  c.clip();
  draw(c, wide, high);
  c.restore();
  edge();
  c.lineWidth = 9;
  c.strokeStyle = "#2c1a24";
  c.stroke();
  return el;
}
/** Draws a part of a painting over all of it. Gives where a point of the painting is then. */
export function cropped(c: CanvasRenderingContext2D, painting: T.Texture, { x, y, of }: Crop) {
  const im = painting.image as HTMLImageElement;
  const k = GLIMPSE.wide / (of * im.width);
  const [wide, high] = [im.width * k, im.height * k];
  c.save();
  c.imageSmoothingQuality = "high";
  // A picture that was made for the graphics chip already stands on its head (street/place/place.ts).
  c.translate(-x * wide, painting.flipY ? -y * high : (1 - y) * high);
  c.scale(1, painting.flipY ? 1 : -1);
  c.drawImage(im, 0, 0, wide, high);
  c.restore();
  return (a: number, b: number): [number, number] => [(a - x) * wide, (b - y) * high];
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
