import { Group, Vector3 } from "three";
import { ANVIL, type Cast, GIANT, LETTERS, type Point, STRIKES } from "../site";
import { BALANCE, Balance } from "./balance";
import { DEEP, Flower } from "./flower";
import { TONES } from "./metal";
import { Shade } from "./shade";
import { between, FACES, type Hand, mix, type Says, soft, type Told, type Work } from "./work";

interface Pose {
  at: Point;
  turn: number;
  size: number;
}
const SIZE = 0.36;
const on = (x: number, size: number, turn = FACES): Pose => ({
  at: [ANVIL.x + x * Math.cos(turn), ANVIL.y + DEEP * size, ANVIL.z - x * Math.sin(turn)],
  turn,
  size,
});
const STANDS = on(0, SIZE);
/** Two of them beside each other on the anvil: ours, and one of gold. */
const [OURS, GOLDEN] = [on(-0.27, 0.25), on(0.27, 0.25)];
/** As they hang on the balance. */
const HANGS = 0.19;
const KEPT: Pose = { at: [GIANT[0], DEEP * 0.95, GIANT[2] + 3.6], turn: 0, size: 0.95 };
/** How far the balance leans when gold hangs on one side of it. */
const LEANS = 0.3;
/** Where the hammer lands next to its middle: on a leaf of each ring, on the side of whoever strikes. */
const LANDS = [
  [0.62, 0.22],
  [0.4, 0.5],
  [0.5, -0.1],
] as const;

/** A flower of brass, as the earrings of Aphrodite in the song. Blows open it, for brass is easy to shape. */
export class FlowerWork implements Work {
  readonly group = new Group();
  readonly #flower = new Flower();
  readonly #gold = new Flower();
  readonly #old = new Flower();
  readonly #balance = new Balance();
  readonly #shade = new Shade();
  readonly #goldShade = new Shade();
  readonly #oldShade = new Shade();
  #pose = STANDS;
  #cast: Cast = "good";
  #much = 0;
  /** What is compared now. */
  #shows: "weigh" | "years" | null = null;

  constructor() {
    this.#gold.tint(TONES.gold);
    this.group.add(
      ...[
        this.#flower,
        this.#gold,
        this.#old,
        this.#balance,
        this.#shade,
        this.#goldShade,
        this.#oldShade,
      ].map((o) => ("group" in o ? o.group : o.mesh)),
    );
    this.#balance.group.position.set(ANVIL.x, ANVIL.y + BALANCE.high, ANVIL.z);
    this.#balance.group.rotation.y = FACES;
    this.#put(this.#old, KEPT);
  }
  #put(flower: Flower, { at, turn, size }: Pose) {
    flower.group.position.set(...at);
    flower.group.rotation.y = turn;
    flower.group.scale.setScalar(size);
  }
  #lay(pose: Pose) {
    this.#pose = pose;
    this.#put(this.#flower, pose);
  }
  #between = (a: Pose, b: Pose, k: number, high = 0): Pose => ({
    at: between(a.at, b.at, k, high),
    turn: mix(a.turn, b.turn, k),
    size: mix(a.size, b.size, k),
  });
  #shades() {
    const lie = (shade: Shade, { at, size }: Pose, much: number) =>
      shade.lie([at[0], ANVIL.y + 0.012, at[2]], 0.5 * size, 0.42 * size, ANVIL.turn, much);
    const stands = this.#flower.group.visible;
    if (this.#shows === "weigh") lie(this.#shade, on(0, 0.4), stands ? 0.7 : 0);
    else lie(this.#shade, this.#pose, stands && this.#pose.at[1] < ANVIL.y + 0.6 ? 0.75 : 0);
    lie(this.#goldShade, GOLDEN, this.#shows === "years" ? 0.75 : 0);
  }

  fresh(cast: Cast, much: number) {
    this.#cast = cast;
    this.#much = much;
    this.#alone();
    const to = cast === "soft" ? TONES.copper : TONES.zinc;
    const k = cast === "good" ? 0 : 0.35 + 0.6 * much;
    const [r, g, b] = TONES.brass.map((v, i) => mix(v, to[i] ?? v, k));
    this.#flower.tint([r ?? 1, g ?? 1, b ?? 1]);
    this.#flower.breaks(0);
    this.#flower.open(0);
    this.#flower.hot = 1;
    this.#flower.group.visible = true;
  }
  #alone() {
    this.#shows = null;
    this.#gold.group.visible = this.#balance.group.visible = false;
    this.#flower.bare = this.#gold.bare = false;
    this.#flower.age(0);
  }
  comes(from: Point, k: number) {
    const mould: Pose = { at: [from[0], from[1] + 0.3, from[2]], turn: FACES - 1.4, size: 0.42 };
    this.#lay(this.#between(mould, STANDS, soft(k), 0.9));
    this.#flower.hot = 0.5 * (1 - soft(Math.min(1, k * 1.4)));
    this.#shades();
  }
  struck(n: number, k: number) {
    const now = (n + soft(Math.min(1, k * 2.2))) / 3;
    this.#flower.open(now);
    // Brass with far too much zinc breaks under the hammer.
    if (this.#cast === "brittle" && this.#much > 0.5) this.#flower.breaks(n + Number(k > 0));
    this.group.updateMatrixWorld();
  }
  blows() {
    const [c, s] = [Math.cos(FACES), Math.sin(FACES)];
    return LANDS.map(
      ([x, y]) =>
        new Vector3(
          STRIKES[0] + (x * c + 0.16 * s) * SIZE,
          STANDS.at[1] + y * SIZE,
          ANVIL.z + (-x * s + 0.16 * c) * SIZE,
        ),
    );
  }
  async stands() {
    this.#ready();
    this.#alone();
    this.#lay(STANDS);
    this.#shades();
  }
  /** Whoever comes back to what was begun finds it open. */
  #ready() {
    if (this.#flower.group.visible && this.#cast === "good") return;
    this.fresh("good", 0);
    this.#flower.hot = 0;
    this.#flower.open(1);
  }
  /** Where both hang while the balance leans so far. Gold is on the right. */
  #hang(lean: number): [Pose, Pose] {
    const { group } = this.#balance;
    group.updateMatrixWorld(true);
    return this.#balance.lean(lean).map((p) => {
      const q = p.setY(p.y - HANGS * 0.97).applyMatrix4(group.matrixWorld);
      return { at: [q.x, q.y, q.z] as Point, turn: FACES, size: HANGS };
    }) as [Pose, Pose];
  }
  #weighs(lean: number) {
    const [ours, gold] = this.#hang(lean);
    this.#lay(ours);
    this.#put(this.#gold, gold);
  }
  async tries(id: string, hand: Hand, onHit: (says: Says) => void) {
    await this.stands();
    const from = this.#pose;
    if (id === "weigh") {
      this.#shows = "weigh";
      this.#balance.group.visible = true;
      const [ours, gold] = this.#hang(0);
      this.#flower.bare = this.#gold.bare = true;
      this.#gold.group.visible = true;
      await hand.move(1, (k) => {
        this.#lay(this.#between(from, ours, soft(k), 0.1));
        this.#put(this.#gold, {
          ...gold,
          at: between([gold.at[0], gold.at[1] + 1.4, gold.at[2]], gold.at, soft(k)),
        });
        this.#shades();
      });
      await hand.move(0.6, () => {});
      onHit("clang");
      // It falls to the side of the gold, and sways a little before it rests.
      await hand.move(1.9, (k) => this.#weighs(LEANS * (1 - Math.cos(k * 15) * (1 - k) ** 2.4)));
    } else {
      this.#shows = "years";
      this.#gold.group.visible = true;
      await hand.move(0.8, (k) => {
        this.#lay(this.#between(from, OURS, soft(k)));
        this.#put(this.#gold, {
          ...GOLDEN,
          at: between([GOLDEN.at[0], GOLDEN.at[1] + 1.6, GOLDEN.at[2]], GOLDEN.at, soft(k)),
        });
        this.#shades();
      });
      onHit("wind");
      await hand.move(3.2, (k) => this.#flower.age(k));
    }
    this.tried(id);
  }
  tried(id: string) {
    this.#ready();
    this.#alone();
    this.#gold.group.visible = true;
    if (id === "weigh") {
      this.#shows = "weigh";
      this.#balance.group.visible = true;
      this.#flower.bare = this.#gold.bare = true;
      this.#weighs(LEANS);
    } else {
      this.#shows = "years";
      this.#flower.age(1);
      this.#lay(OURS);
      this.#put(this.#gold, GOLDEN);
    }
    this.#shades();
  }
  async fits(hand: Hand) {
    await this.stands();
    const from = this.#pose;
    await hand.move(2.1, (k) => {
      const at = this.#between(from, KEPT, soft(k), 0.9);
      at.at[0] += 4.2 * 4 * soft(k) * (1 - soft(k));
      this.#lay(at);
      this.#shades();
    });
    this.clear();
    this.kept(true);
  }
  kept(is: boolean) {
    this.#old.group.visible = is;
    this.#oldShade.lie([KEPT.at[0], 0.02, KEPT.at[2]], 0.7, 0.55, 0, is ? 0.7 : 0);
  }
  clear() {
    this.#alone();
    this.#flower.group.visible = false;
    this.#shades();
  }
  letters(): Told[] {
    if (!this.#flower.group.visible) return [];
    const all: Told[] = [];
    const tell = (key: string, name: string, at: Point, over: number) => all.push({ key, name, at, over });
    if (this.#shows === "weigh") {
      // Under each of them: over them is the balance.
      for (const [key, name, flower] of [
        ["thing", LETTERS.brass, this.#flower],
        ["gold", LETTERS.gold, this.#gold],
      ] as const) {
        const { x, y, z } = flower.group.position;
        tell(key, name, [x, y, z], -HANGS - 0.1);
      }
      return all;
    }
    const over = this.#pose.size + 0.13;
    tell("thing", LETTERS.brass, this.#pose.at, over);
    if (this.#shows) tell("gold", LETTERS.gold, GOLDEN.at, over);
    return all;
  }
  dispose() {
    for (const o of [this.#flower, this.#gold, this.#old, this.#balance]) o.dispose();
    for (const o of [this.#shade, this.#goldShade, this.#oldShade]) o.dispose();
  }
}

export const make = async (): Promise<Work> => new FlowerWork();
