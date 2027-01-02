import { Group, PerspectiveCamera, type Scene, type WebGLRenderer } from "three";
import { ANVIL, type Cast, GIANT, type Point } from "../site";
import { TONES } from "./metal";
import { DEEP, Mirror } from "./mirror";
import { Shade } from "./shade";
import { between, type Hand, mix, type Says, soft, type Told, type Work } from "./work";

interface Pose {
  at: Point;
  turn: number;
  size: number;
}
const SIZE = 0.38;
/** It stands on the anvil, and looks half way between the camera and whoever plays (`shots.mirror` in place.ts). */
const STANDS: Pose = { at: [ANVIL.x, ANVIL.y + DEEP * SIZE, ANVIL.z], turn: 1.136, size: SIZE };
const KEPT: Pose = { at: [GIANT[0] + 4.1, DEEP * 1.2, GIANT[2] + 2.9], turn: -0.12, size: 1.2 };
/** From where its picture was taken then: as whoever brings it to the giant sees it (`shots.giant`). */
const FROM = new PerspectiveCamera(20, 1, 0.1, 100);
FROM.position.set(1.5, 3.3, 2);
FROM.lookAt(...KEPT.at);
FROM.updateMatrixWorld(true);

/** A mirror. It isn't hammered, for it would break: whoever plays polishes it, until they see themselves in it. */
export class MirrorWork implements Work {
  readonly group = new Group();
  readonly rubs = true;
  readonly #mirror = new Mirror();
  readonly #old = new Mirror();
  readonly #shade = new Shade();
  readonly #oldShade = new Shade();
  #pose = STANDS;
  #cast: Cast = "good";
  #much = 0;
  /** Its two halves are compared, and each says what it is made of in parts. */
  #halves = false;

  constructor() {
    this.group.add(this.#mirror.group, this.#old.group, this.#shade.mesh, this.#oldShade.mesh);
    this.#old.polish(3);
    this.#put(this.#old, KEPT);
  }
  paints(gl: WebGLRenderer, scene: Scene, eye: PerspectiveCamera) {
    // What stands by the giant is painted only once: a second picture of the place, all the time, would cost too much.
    const once = this.#old.keep(gl, scene, FROM);
    return this.#mirror.paint(gl, scene, eye) || once;
  }
  /** Both of them, and from where the one that stands by the giant is seen. */
  get mirrors() {
    return { now: this.#mirror, old: this.#old, from: FROM };
  }
  #put(mirror: Mirror, { at, turn, size }: Pose) {
    mirror.group.position.set(...at);
    mirror.group.rotation.y = turn;
    mirror.group.scale.setScalar(size);
  }
  #lay(pose: Pose) {
    this.#pose = pose;
    this.#put(this.#mirror, pose);
  }
  #between = (a: Pose, b: Pose, k: number, high = 0): Pose => ({
    at: between(a.at, b.at, k, high),
    turn: mix(a.turn, b.turn, k),
    size: mix(a.size, b.size, k),
  });
  #shades(on: boolean) {
    this.#shade.lie([ANVIL.x, ANVIL.y + 0.012, ANVIL.z], 0.24, 0.2, ANVIL.turn, on ? 0.75 : 0);
  }

  fresh(cast: Cast, much: number) {
    this.#cast = cast;
    this.#much = much;
    const to = cast === "soft" ? TONES.bronze : TONES.tin;
    const k = cast === "good" ? 0 : 0.35 + 0.65 * much;
    const [r, g, b] = TONES.mirror.map((v, i) => mix(v, to[i] ?? v, k));
    this.#mirror.tint([r ?? 1, g ?? 1, b ?? 1]);
    this.#mirror.red = cast === "soft" ? 0.3 + 0.7 * much : 0;
    this.#mirror.crack(0);
    this.#mirror.polish(0);
    this.#mirror.half = this.#halves = false;
    this.#mirror.hot = 1;
    this.#mirror.group.visible = true;
  }
  comes(from: Point, k: number) {
    const mould: Pose = { at: [from[0], from[1] + 0.5, from[2]], turn: STANDS.turn - 1.2, size: 0.5 };
    this.#lay(this.#between(mould, STANDS, soft(k), 0.9));
    this.#mirror.hot = 0.5 * (1 - soft(Math.min(1, k * 1.4)));
    this.#shades(k >= 1);
  }
  struck(n: number, k: number) {
    this.#mirror.polish(n + Math.min(k, 0.999), k < 1);
    if (k >= 1) this.#mirror.polish(n + 1);
    // With far too much tin the cloth alone is too much for it.
    if (this.#cast === "brittle" && this.#much > 0.5 && n === 2) this.#mirror.crack(Math.min(1, k * 4));
  }
  blows() {
    return [];
  }
  async stands() {
    this.#ready();
    this.#mirror.half = this.#halves = false;
    this.#lay(STANDS);
  }
  /** Whoever comes back to what was begun finds it polished. */
  #ready() {
    if (this.#mirror.group.visible && this.#cast === "good") return;
    this.fresh("good", 0);
    this.#mirror.hot = 0;
    this.#mirror.polish(3);
    this.#lay(STANDS);
    this.#shades(true);
  }
  async tries(id: string, hand: Hand, onHit: (says: Says) => void) {
    await this.stands();
    onHit("wind");
    const turns = id === "half" ? 2 : 1;
    await hand.move(0.9 * turns, (k) => {
      this.#lay({ ...STANDS, turn: STANDS.turn + Math.PI * turns * soft(k) });
      // While one sees it from the side it is changed for the one of two halves.
      if (turns === 2 && k > 0.5 && !this.#halves) this.#mirror.half = this.#halves = true;
    });
    await hand.move(1.1, () => {});
    this.tried(id);
  }
  tried(id: string) {
    this.#ready();
    this.#mirror.half = this.#halves = id === "half";
    this.#lay(id === "half" ? STANDS : { ...STANDS, turn: STANDS.turn + Math.PI });
  }
  async fits(hand: Hand) {
    await this.stands();
    this.#shades(false);
    const from = this.#pose;
    await hand.move(2.1, (k) => {
      const at = this.#between(from, KEPT, soft(k), 0.9);
      at.at[0] += 4.2 * 4 * soft(k) * (1 - soft(k));
      this.#lay(at);
    });
    this.#mirror.group.visible = false;
    this.kept(true);
  }
  kept(on: boolean) {
    this.#old.group.visible = on;
    this.#oldShade.lie([KEPT.at[0], 0.02, KEPT.at[2]], 0.9, 0.7, 0, on ? 0.7 : 0);
  }
  clear() {
    this.#mirror.group.visible = false;
    this.#shades(false);
  }
  letters(): Told[] {
    if (!this.#mirror.group.visible) return [];
    const { at, size, turn } = this.#pose;
    const over = size + 0.14;
    if (!this.#halves) return [{ key: "thing", name: "Cu + Sn", at, over }];
    // Over each half how many parts it has of the two that stand above them.
    const [x, z] = [Math.cos(turn) * size * 0.55, -Math.sin(turn) * size * 0.55];
    return [
      { key: "thing", name: "Cu : Sn", at, over: over + 0.15 },
      { key: "ours", name: "3 : 1", at: [at[0] + x, at[1], at[2] + z], over },
      { key: "other", name: "9 : 1", at: [at[0] - x, at[1], at[2] - z], over },
    ];
  }
  dispose() {
    this.#mirror.dispose();
    this.#old.dispose();
    this.#shade.dispose();
    this.#oldShade.dispose();
  }
}

export const make = async (): Promise<Work> => new MirrorWork();
