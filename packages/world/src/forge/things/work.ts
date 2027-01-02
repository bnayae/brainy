import {
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Object3D,
  type Texture,
  TextureLoader,
  Vector3,
} from "three";
import { ANVIL, BENCH, type Cast, GIANT, LETTERS, onBench, type Point } from "../site";
import { Coins } from "./coins";
import { TONES } from "./metal";
import { Shade } from "./shade";
import { Shield } from "./shield";

/** What the forge lends to whoever shows a thing in it: time, and the hammer. */
export interface Hand {
  move(long: number, each: (k: number) => void): Promise<void>;
  /** Strikes at these points, one after the other. `each`: what blow `n` (from 0) does, while `k` goes from 0 to 1. */
  strike(at: readonly Vector3[], each: (n: number, k: number) => void, onHit: () => void): Promise<void>;
}
export interface Told {
  key: string;
  name: string;
  at: Point;
  over: number;
}
/** A thing that is made in the forge, and isn't a part of the giant. */
export interface Work {
  readonly group: Object3D;
  /** It comes out of the mould, as what was mixed made it: `much` is how far from right that is. */
  fresh(cast: Cast, much: number): void;
  /** On its way from the mould, from 0 to 1, when it lies on the anvil and is cold. */
  comes(from: Point, k: number): void;
  /** Blow `n` of three gives it its shape. */
  struck(n: number, k: number): void;
  /** Where the blows land on it. */
  blows(): Vector3[];
  /** It is ready and stands there, to be looked at. `soon`: without the way there. */
  stands(hand: Hand, soon?: boolean): Promise<void>;
  /** Shows what comes of a try. `onHit`: a blow landed, on what is soft or on what is hard. */
  tries(id: string, hand: Hand, onHit: (hard: boolean) => void): Promise<void>;
  /** And how that looks when it is over. */
  tried(id: string): void;
  /** It goes to its place in the forge, and stays there. */
  fits(hand: Hand): Promise<void>;
  /** `on`: it was made already, and stands in its place. */
  kept(on: boolean): void;
  /** What lies on the anvil is gone, and what stands in its place stays. */
  clear(): void;
  letters(): Told[];
  dispose(): void;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const soft = (k: number) => k * k * (3 - 2 * k);
/** How many years a soldier would work for it: specs/2027-01-02-1226-made-while-playing.md says from where. */
const YEARS = 40;
/** Half as wide as the shield. */
const SIZE = 0.37;
/** Whoever looks at the anvil stands there. */
const FACES = Math.atan2(2.5, 2.95);
interface Pose {
  at: Point;
  turn: number;
  /** From 0, on its back, to a quarter of a circle, upright. */
  tilt: number;
  size: number;
}
const LIES: Pose = { at: [ANVIL.x, ANVIL.y + 0.13, ANVIL.z], turn: FACES + 0.1, tilt: 0.36, size: SIZE };
const STANDS: Pose = {
  at: [ANVIL.x, ANVIL.y + SIZE * 0.96, ANVIL.z - 0.02],
  turn: FACES + 0.24,
  tilt: 1.3,
  size: SIZE,
};
/** On the floor beside the anvil, where the other one doesn't hide it. */
const LEANS: Pose = {
  at: [ANVIL.x - 0.47, SIZE * 0.97, ANVIL.z + 0.6],
  turn: FACES - 0.02,
  tilt: 1.16,
  size: SIZE,
};
const COMES: Pose = { at: [ANVIL.x - 1.5, 1.5, ANVIL.z - 0.4], turn: FACES, tilt: 1.3, size: SIZE };
const BEHIND: Pose = { at: onBench(0.28, -0.52, 0.45), turn: BENCH.turn + 0.1, tilt: 1.28, size: 0.46 };
const KEPT: Pose = { at: [GIANT[0] - 3.1, 1.62, GIANT[2] + 3.4], turn: 0.16, tilt: 1.28, size: 1.7 };
/** Where a hammer hurts it: across, along, and how wide. */
const DENTS: readonly (readonly [number, number, number])[] = [
  [0.1, 0.42, 0.27],
  [-0.46, -0.08, 0.25],
  [0.42, -0.38, 0.27],
];
const DEEP = 0.085;
const FOLDS = -0.2;
/** Where it gets its shape: the middle, and both sides of it. */
const SHAPES: readonly (readonly [number, number])[] = [
  [0, 0.05],
  [-0.45, 0.2],
  [0.45, 0.1],
];

export class ShieldWork implements Work {
  readonly group = new Group();
  readonly #shield: Shield;
  readonly #plain: Shield;
  /** The one that was made before, in its place. */
  readonly #old: Shield;
  readonly #shades = new Map<Shield, Shade>();
  readonly #coins = new Coins(YEARS);
  readonly #face: Texture;
  #pose: Pose = LIES;
  #shaped = 0;
  #years = 0;
  #counts = false;

  constructor(face: Texture) {
    this.#face = face;
    this.#shield = new Shield(face);
    this.#plain = new Shield(face, true);
    this.#old = new Shield(face);
    this.#coins.mesh.position.set(...onBench(0.28, 0.2));
    this.#coins.mesh.rotation.y = BENCH.turn;
    this.group.add(this.#coins.mesh);
    for (const s of [this.#shield, this.#plain, this.#old]) {
      const shade = new Shade();
      this.#shades.set(s, shade);
      this.group.add(s.group, shade.mesh);
    }
    this.kept(false);
  }
  #put(shield: Shield, { at, turn, tilt, size }: Pose) {
    const { group } = shield;
    group.position.set(...at);
    group.rotation.set(tilt, turn, 0, "YXZ");
    group.scale.setScalar(size);
    this.#shadow(shield, { at, turn, tilt, size });
  }
  /** What lies under it darkens as it comes near: the floor, the top of the anvil, or the bench. */
  #shadow(shield: Shield, { at: [x, y, z], turn, tilt, size }: Pose) {
    const shade = this.#shades.get(shield);
    const low = y - size * Math.sin(tilt);
    const on = [BENCH.y, ANVIL.y, 0].find((top) => low > top - 0.12) ?? 0;
    const near = Math.max(0, 1 - Math.abs(low - on) / 0.3);
    const anvil = on === ANVIL.y;
    shade?.lie(
      [x, on + 0.012, z],
      size * (anvil ? 1.05 : 1.2),
      anvil ? 0.24 : size * Math.max(0.62, Math.cos(tilt)),
      anvil ? ANVIL.turn : turn,
      0.85 * near,
    );
  }
  #see(shield: Shield, on: boolean) {
    shield.group.visible = on;
    const shade = this.#shades.get(shield);
    if (!on && shade) shade.mesh.visible = false;
  }
  #lay(pose: Pose) {
    this.#pose = pose;
    this.#put(this.#shield, pose);
  }
  #between(a: Pose, b: Pose, k: number, high = 0): Pose {
    return {
      at: [0, 1, 2].map(
        (i) => mix(a.at[i] ?? 0, b.at[i] ?? 0, k) + (i === 1 ? high * 4 * k * (1 - k) : 0),
      ) as Point,
      turn: mix(a.turn, b.turn, k),
      tilt: mix(a.tilt, b.tilt, k),
      size: mix(a.size, b.size, k),
    };
  }
  #goes(hand: Hand, to: Pose, long: number, high = 0) {
    const from = this.#pose;
    return hand.move(long, (k) => this.#lay(this.#between(from, to, soft(k), high)));
  }
  #on(shield: Shield, points: readonly (readonly number[])[]) {
    shield.group.updateMatrixWorld();
    return points.map(([x = 0, z = 0]) => shield.group.localToWorld(new Vector3(x, 0.22, z)));
  }

  fresh(cast: Cast, much: number) {
    const to = cast === "soft" ? TONES.gold : TONES.silver;
    const k = cast === "good" ? 0 : 0.35 + 0.65 * much;
    const [r, g, b] = TONES.electrum.map((v, i) => mix(v, to[i] ?? v, k));
    this.#shield.tint([r ?? 1, g ?? 1, b ?? 1]);
    this.#shield.whole();
    this.#shield.shape(0);
    this.#shaped = 0;
    this.#shield.hot = 1;
    this.#see(this.#shield, true);
  }
  comes(from: Point, k: number) {
    const mould: Pose = { at: from, turn: 0.95, tilt: 0, size: SIZE * 1.5 };
    this.#lay(this.#between(mould, LIES, soft(k), 1.3));
    this.#shield.hot = 0.5 * (1 - soft(Math.min(1, k * 1.4)));
  }
  struck(n: number, k: number) {
    this.#shaped = mix(n / 3, (n + 1) / 3, Math.min(1, k * 5));
    this.#shield.shape(this.#shaped);
  }
  blows() {
    return this.#on(this.#shield, SHAPES);
  }
  async stands(hand: Hand, soon = false) {
    this.#ready();
    if (soon) this.#lay(STANDS);
    else await this.#goes(hand, STANDS, 0.7, 0.1);
  }
  /** Whoever comes back to what was begun finds it whole. */
  #ready() {
    const { group } = this.#shield;
    if (group.visible && this.#shaped === 1) return;
    this.fresh("good", 0);
    this.#shield.hot = 0;
    this.#shaped = 1;
    this.#shield.shape(1);
  }
  async tries(id: string, hand: Hand, onHit: (hard: boolean) => void) {
    this.#ready();
    if (id === "cost") return this.#count(hand);
    this.#shield.whole();
    await this.#goes(hand, LIES, 0.5);
    await hand.strike(
      this.#on(this.#shield, DENTS),
      (n, k) => this.#dent(n, Math.min(1, k * 7)),
      () => onHit(false),
    );
    await this.#goes(hand, LEANS, 0.8, 0.25);
    const plain = this.#plain;
    this.#see(plain, true);
    await hand.move(0.8, (k) => this.#put(plain, this.#between(COMES, LIES, soft(k), 0.3)));
    await hand.strike(
      this.#on(plain, DENTS),
      // It rings, and that is all.
      (_, k) => this.#put(plain, { ...LIES, tilt: LIES.tilt + Math.sin(k * 70) * 0.012 * (1 - k) ** 2 }),
      () => onHit(true),
    );
    await hand.move(0.6, (k) => this.#put(plain, this.#between(LIES, STANDS, soft(k), 0.1)));
  }
  #dent(n: number, much: number) {
    const [x, z, wide] = DENTS[n] ?? [0, 0, 1];
    this.#shield.mark(n, [x, z], DEEP * much, wide);
    this.#shield.fold(FOLDS * ((n + much) / DENTS.length));
  }
  async #count(hand: Hand) {
    this.#see(this.#plain, false);
    this.#shield.whole();
    this.#lay(BEHIND);
    this.#counts = true;
    this.#grow(0);
    await hand.move(0.7, () => {});
    await hand.move(4.2, (k) => this.#grow(YEARS * k ** 1.4));
    await hand.move(0.5, () => {});
  }
  #grow(years: number) {
    this.#years = years;
    this.#coins.grow(years);
  }
  tried(id: string) {
    this.#ready();
    if (id === "cost") {
      this.#see(this.#plain, false);
      this.#shield.whole();
      this.#lay(BEHIND);
      this.#counts = true;
      return this.#grow(YEARS);
    }
    for (const n of DENTS.keys()) this.#dent(n, 1);
    this.#lay(LEANS);
    this.#see(this.#plain, true);
    this.#put(this.#plain, STANDS);
  }
  async fits(hand: Hand) {
    this.#counts = false;
    this.#grow(0);
    this.#see(this.#plain, false);
    this.#ready();
    // What was dented was hammered out again.
    this.#shield.whole();
    const from = this.#pose;
    await hand.move(2.1, (k) => {
      const at = this.#between(from, KEPT, soft(k), 0.9);
      at.at[0] += 4.2 * 4 * soft(k) * (1 - soft(k));
      this.#lay({ ...at, turn: at.turn + (1 - soft(k)) * Math.sin(soft(k) * Math.PI) * 2 });
    });
    this.#see(this.#shield, false);
    this.kept(true);
  }
  kept(on: boolean) {
    this.#put(this.#old, KEPT);
    this.#see(this.#old, on);
  }
  clear() {
    this.#see(this.#shield, false);
    this.#see(this.#plain, false);
    this.#shield.whole();
    this.#shaped = 0;
    this.#counts = false;
    this.#grow(0);
  }
  letters(): Told[] {
    const all: Told[] = [];
    const tell = (key: string, name: string, { at, size, tilt }: Pose) =>
      all.push({ key, name, at, over: size * Math.sin(tilt) + 0.16 });
    if (this.#shield.group.visible) tell("thing", LETTERS.electrum, this.#pose);
    if (this.#plain.group.visible && this.#plain.group.position.x > ANVIL.x - 0.2)
      tell("plain", LETTERS.bronze, this.#plain.group.rotation.x > 1 ? STANDS : LIES);
    if (this.#counts && this.#years >= 1)
      all.push({
        key: "years",
        name: String(Math.floor(this.#years)),
        at: onBench(0.28, 0.62, 0.3),
        over: 0.18,
      });
    return all;
  }
  dispose() {
    for (const s of [this.#shield, this.#plain, this.#old]) s.dispose();
    for (const s of this.#shades.values()) s.dispose();
    this.#coins.dispose();
    this.#face.dispose();
  }
}

const FACE = new URL("../../../assets/town/forge/shield.avif", import.meta.url).href;
/** Brings a thing with its painting. It is loaded only when somebody makes it, or has made it. */
export async function shield(): Promise<Work> {
  const face = await new TextureLoader().loadAsync(FACE);
  face.generateMipmaps = true;
  face.minFilter = LinearMipmapLinearFilter;
  face.magFilter = LinearFilter;
  face.anisotropy = 8;
  return new ShieldWork(face);
}
