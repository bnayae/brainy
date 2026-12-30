import { type Color, Group, Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import type { Lacquer } from "../../instruments/paint";
import type { Body } from "../body";
import type { Bend, Motion } from "../motion";
import { ease, type Music, pulse } from "./music";
import { Strap } from "./strap";

/** How one wears it: where the place of playing is on the body, in metres from the ground, and how the neck stands. */
export interface Worn {
  at: readonly [number, number, number];
  /** Degrees: the neck up, the neck forward, and the face up. */
  turn: readonly [up: number, forward: number, back: number];
  strap: Color;
}
const DEG = Math.PI / 180;

/** An instrument that hangs on the body by its strap, and goes with it. */
export class Hung {
  readonly group = new Group();
  #holder = new Group();
  #strap: Strap;
  #rest: Matrix4;
  #body: Body;

  constructor(body: Body, it: { group: Object3D; strap: [Vector3, Vector3] }, worn: Worn, lacquer: Lacquer) {
    this.#body = body;
    const [up, forward, back] = worn.turn;
    this.#rest = new Matrix4()
      .makeTranslation(...worn.at)
      .multiply(new Matrix4().makeRotationY(-forward * DEG))
      .multiply(new Matrix4().makeRotationZ(up * DEG))
      .multiply(new Matrix4().makeRotationX(-back * DEG));
    this.#holder.matrixAutoUpdate = false;
    this.#holder.add(it.group);
    this.#strap = new Strap(body, this.#holder, it.strap, lacquer, worn.strap);
    this.group.add(this.#holder, this.#strap.mesh);
  }
  /** Puts it where the body is now. The strap comes after the arms. */
  step() {
    const r = this.#body.at("Spine");
    this.#holder.matrix
      .copy(this.#body.joint("Spine").matrixWorld)
      .multiply(m1.makeTranslation(-r.x, -r.y, -r.z))
      .multiply(this.#rest);
    this.#holder.updateMatrixWorld(true);
  }
  strap() {
    this.#strap.step();
  }
  /** A point and a direction of the instrument, in the world. */
  point = (x: number, y: number, z: number, out = new Vector3()) =>
    out.set(x, y, z).applyMatrix4(this.#holder.matrixWorld);
  way = (x: number, y: number, z: number, out = new Vector3()) =>
    out.set(x, y, z).transformDirection(this.#holder.matrixWorld);
  dispose() {
    this.#strap.dispose();
  }
}
/** A direction for whoever looks along z, in the world. */
export const turned = (body: Body, v: Vector3) => v.applyQuaternion(body.group.getWorldQuaternion(q1));

/**
 * How the body goes with the music while it stands: legs apart, the knees give on every beat, the weight goes from one
 * to the other, and the head nods. `watch` turns the head to the hands now and then: to its left, and down.
 */
export function groove(
  bend: Bend,
  motion: Motion,
  music: Music,
  { apart = 1, turn = -14, watch = [24, 6] as readonly [number, number], bounce = 1, lag = 0 },
) {
  const { much, end, calm } = music;
  const beat = music.beat - lag;
  const k = (calm ? 0.2 : 1) * much;
  const down = pulse(beat) * k * bounce;
  const side = Math.sin((beat * Math.PI) / 2) * k * bounce;
  bend("Hips", 3 * down - 5 * end, turn + 5 * side, 2.4 * side);
  for (const [s, w] of [
    ["Left", 1],
    ["Right", -1],
  ] as const) {
    // In the air the knees come up, one more than the other.
    const give = 9 * down + 5 * Math.max(0, side * w) + 6 * end + music.air * (w > 0 ? 150 : 95);
    bend(`${s}UpLeg`, -give - (w < 0 ? 5 : 1), 10 * w * apart, 9.5 * w * apart - 2.4 * side);
    bend(`${s}Leg`, give * 2 + 3, 0, 0);
    bend(`${s}Foot`, -give, 4 * w * apart, -8.5 * w * apart);
  }
  bend("Spine", 1 + 3 * down - 9 * end, -0.3 * turn - 3 * side, -1.6 * side);
  bend("Spine1", 2 * down - 6 * end, -0.2 * turn - 2 * side, -1.4 * side);
  bend("Spine2", 2 * down - 4 * end, -0.15 * turn, -side);
  const look = ease(0.1, 0.7, Math.sin((beat * Math.PI) / 8 + 0.6)) * (1 - end);
  bend("Neck", 4 * down - 5 + watch[1] * 0.45 * look - 1 * end, watch[0] * 0.45 * look - 0.1 * turn, 0);
  bend(
    "Head",
    6 * down - 6 + watch[1] * 0.55 * look - 2 * end,
    watch[0] * 0.55 * look - 0.15 * turn,
    3 * side,
  );
  motion.mood.smile = Math.max(motion.mood.smile, 0.6 * much + 0.4 * end);
}
const m1 = new Matrix4();
const q1 = new Quaternion();
