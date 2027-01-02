import { Group, Vector3 } from "three";
import { ANVIL, type Cast, GIANT, type Point, STRIKES } from "../site";
import { Bell, HANGS } from "./bell";
import { TONES } from "./metal";
import { Shade } from "./shade";
import { between, FACES, type Hand, mix, type Says, soft, type Told, type Work } from "./work";

interface Pose {
  /** Where it hangs. */
  at: Point;
  turn: number;
  size: number;
}
const SIZE = 0.36;
/** How far over the anvil its lip is. */
const OVER = 0.21;
const HIGH = ANVIL.y + OVER + (0.35 + HANGS) * SIZE;
const HUNG: Pose = { at: [ANVIL.x, HIGH, ANVIL.z], turn: FACES, size: SIZE };
/** Beside the anvil, where the other one doesn't hide it. */
const ASIDE: Pose = { at: [ANVIL.x - 0.62, HIGH - 0.02, ANVIL.z + 0.55], turn: FACES, size: SIZE };
const KEPT: Pose = { at: [GIANT[0] + 4.3, 5.4, GIANT[2] + 0.4], turn: 0.1, size: 1.5 };
/** Which way whoever strikes stands, next to the middle of the anvil, and where the hammer lands on its side. */
const SIDE = { x: 0.565, z: -0.825, out: 0.68, high: 0.05 };
/** How much it swings after a knock, and how fast. */
const SWING = { much: 0.075, fast: 15 };

/** A bell that is hung over the anvil. It is knocked on and not hammered, for its metal is hard and breaks. */
export class BellWork implements Work {
  readonly group = new Group();
  readonly #bell = new Bell();
  /** The same bell, of the bronze of the giant. */
  readonly #plain = new Bell();
  readonly #old = new Bell(true);
  readonly #shade = new Shade();
  #pose = HUNG;
  #cast: Cast = "good";
  #much = 0;
  /** Two bells are compared, and each says what it is made of in parts. */
  #compares = false;

  constructor() {
    this.#plain.tint(TONES.bronze);
    for (const b of [this.#bell, this.#plain, this.#old]) this.group.add(b.group);
    this.group.add(this.#shade.mesh);
    this.#put(this.#old, KEPT);
  }
  #put(bell: Bell, { at, turn, size }: Pose) {
    bell.group.position.set(...at);
    bell.group.rotation.y = turn;
    bell.group.scale.setScalar(size);
  }
  #lay(pose: Pose) {
    this.#pose = pose;
    this.#put(this.#bell, pose);
  }
  #between = (a: Pose, b: Pose, k: number, high = 0): Pose => ({
    at: between(a.at, b.at, k, high),
    turn: mix(a.turn, b.turn, k),
    size: mix(a.size, b.size, k),
  });
  #shades(on: boolean) {
    this.#shade.lie([ANVIL.x, ANVIL.y + 0.012, ANVIL.z], 0.34, 0.2, ANVIL.turn, on ? 0.6 : 0);
  }

  fresh(cast: Cast, much: number) {
    this.#cast = cast;
    this.#much = much;
    const to = cast === "soft" ? TONES.copper : TONES.tin;
    const k = cast === "good" ? 0 : 0.25 + 0.5 * much;
    const [r, g, b] = TONES.bell.map((v, i) => mix(v, to[i] ?? v, k));
    this.#bell.tint([r ?? 1, g ?? 1, b ?? 1]);
    this.#bell.crack(0);
    this.#bell.ring(0);
    this.#bell.swing(0);
    this.#bell.hot = 1;
    this.#bell.tied(false);
    this.#bell.group.visible = true;
    this.#compares = false;
  }
  comes(from: Point, k: number) {
    const mould: Pose = { at: [from[0], from[1] + HANGS * 0.5, from[2]], turn: FACES - 1, size: 0.5 };
    this.#lay(this.#between(mould, HUNG, soft(k), 0.9));
    this.#bell.hot = 0.5 * (1 - soft(Math.min(1, k * 1.4)));
    this.#bell.tied(k > 0.85);
    this.#shades(k >= 1);
  }
  /** What one knock does: it swings a little, and rings as its metal lets it. */
  #knock(bell: Bell, k: number, says: Cast, loud = 1) {
    bell.swing(-Math.sin(k * SWING.fast) * SWING.much * loud * (1 - k) ** 1.5);
    const lasts = says === "good" ? 1 - 0.35 * k : Math.max(0, 1 - k * (says === "soft" ? 4.5 : 2.5));
    bell.ring(lasts, k * 2.2);
  }
  struck(n: number, k: number) {
    this.#knock(this.#bell, k, this.#cast);
    // With far too much tin even a light knock is too much.
    if (this.#cast === "brittle" && this.#much > 0.5 && n === 2) this.#bell.crack(Math.min(1, k * 6));
    if (n === 2 && k >= 1 && this.#cast !== "good") this.#bell.ring(0);
  }
  #side() {
    const y = HIGH + (SIDE.high - HANGS) * SIZE;
    return new Vector3(STRIKES[0] - 0.05 + SIDE.x * SIDE.out * SIZE, y, ANVIL.z + SIDE.z * SIDE.out * SIZE);
  }
  blows() {
    return [this.#side(), this.#side(), this.#side()];
  }
  async stands() {
    this.#ready();
    this.#bell.ring(0);
    this.#lay(HUNG);
    this.#shades(true);
  }
  /** Whoever comes back to what was begun finds it whole. */
  #ready() {
    if (this.#bell.group.visible && this.#cast === "good") return;
    this.fresh("good", 0);
    this.#bell.hot = 0;
    this.#bell.tied(true);
    this.#lay(HUNG);
    this.#shades(true);
  }
  async tries(id: string, hand: Hand, onHit: (says: Says) => void) {
    this.#ready();
    this.#bell.crack(0);
    if (id === "long") return this.#compare(hand, onHit);
    let n = 0;
    await hand.strike(
      this.blows(),
      (i, k) => {
        this.#knock(this.#bell, k, i ? "brittle" : "good", 1.5);
        this.#bell.crack(mix([0, 0.3, 0.6][i] ?? 0, [0.3, 0.6, 1][i] ?? 1, Math.min(1, k * 7)));
      },
      () => onHit(n++ ? "thud" : "bell"),
    );
    this.tried(id);
  }
  async #compare(hand: Hand, onHit: (says: Says) => void) {
    this.#compares = true;
    await hand.strike(
      [this.#side()],
      (_, k) => this.#knock(this.#bell, k, "good"),
      () => onHit("bell"),
    );
    // It goes on ringing while it makes room, and while the other one is knocked on.
    await hand.move(0.9, (k) => {
      this.#lay(this.#between(HUNG, ASIDE, soft(k)));
      this.#bell.ring(0.65, 2.2 + k);
    });
    this.#plain.group.visible = true;
    await hand.move(0.7, (k) => {
      this.#put(this.#plain, {
        ...HUNG,
        at: between([HUNG.at[0], HIGH + 2.4, HUNG.at[2]], HUNG.at, soft(k)),
      });
      this.#bell.ring(0.65, 3.2 + k);
    });
    await hand.strike(
      [this.#side()],
      (_, k) => {
        this.#knock(this.#plain, k, "soft");
        this.#bell.ring(0.6, 4.2 + k);
      },
      () => onHit("clang"),
    );
    this.tried("long");
  }
  tried(id: string) {
    this.#ready();
    this.#bell.swing(0);
    this.#plain.swing(0);
    this.#plain.ring(0);
    if (id === "long") {
      this.#compares = true;
      this.#bell.crack(0);
      this.#lay(ASIDE);
      this.#bell.ring(0.55, 5.2);
      this.#plain.group.visible = true;
      this.#put(this.#plain, HUNG);
      return;
    }
    this.#bell.ring(0);
    this.#bell.crack(1);
  }
  async fits(hand: Hand) {
    this.#plain.group.visible = false;
    this.#compares = false;
    this.#ready();
    // What was cracked was cast again.
    this.#bell.crack(0);
    this.#bell.ring(0);
    this.#bell.tied(false);
    this.#shades(false);
    const from = this.#pose;
    await hand.move(2.1, (k) => {
      const at = this.#between(from, KEPT, soft(k), 0.9);
      at.at[0] += 4.2 * 4 * soft(k) * (1 - soft(k));
      this.#lay(at);
    });
    this.#bell.group.visible = false;
    this.kept(true);
    await hand.move(1.6, (k) => this.#knock(this.#old, k, "good"));
    this.#old.ring(0);
  }
  kept(on: boolean) {
    this.#old.group.visible = on;
  }
  clear() {
    this.#bell.group.visible = this.#plain.group.visible = false;
    this.#bell.ring(0);
    this.#compares = false;
    this.#shades(false);
  }
  letters(): Told[] {
    const all: Told[] = [];
    const tell = (key: string, name: string, { at, size }: Pose) =>
      all.push({ key, name, at, over: -(HANGS + 0.35) * size - 0.14 });
    const [mine, other] = this.#compares ? ["4 Cu : 1 Sn", "9 Cu : 1 Sn"] : ["Cu + Sn", "Cu + Sn"];
    if (this.#bell.group.visible) tell("thing", mine as string, this.#pose);
    if (this.#plain.group.visible) tell("plain", other as string, HUNG);
    return all;
  }
  dispose() {
    for (const b of [this.#bell, this.#plain, this.#old]) b.dispose();
    this.#shade.dispose();
  }
}

export const make = async (): Promise<Work> => new BellWork();
