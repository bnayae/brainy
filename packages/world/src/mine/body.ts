import { Mesh, type Object3D, ShaderMaterial, Vector3 } from "three";
import { FINGERS, Hands, newHold } from "../characters/hands";
import type { Bend } from "../characters/motion";
import type { Doer, Doing } from "../characters/strike";
import type { Lights } from "./light";

/** What whoever plays does with its body here. Whoever moves the door and the cage moves these, and the body follows. */
export interface Work {
  /** The cage hangs from the right hand, from 0 to 1, and is held up to listen. */
  carry: number;
  lift: number;
  /** Where the hand holds it now, in the world. */
  grip: Vector3;
  /** Both hands push, from 0 to 1: here, and that way. */
  push: number;
  palms: [Vector3, Vector3];
  way: Vector3;
  /** Looks up, from 0 to 1, such as after a feather. */
  up: number;
}
export const atRest = (): Work => ({
  ...{ carry: 0, lift: 0, push: 0, up: 0 },
  ...{ grip: new Vector3(), way: new Vector3(0, 0, -1), palms: [new Vector3(), new Vector3()] },
});

export class Works implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly ease = 1;
  readonly #o: Doer;
  readonly #w: Work;
  readonly #hands: Hands;
  readonly #holds = [newHold(), newHold()] as const;

  constructor(o: Doer, w: Work) {
    this.#o = o;
    this.#w = w;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  pose(bend: Bend) {
    const { push, carry, lift, up } = this.#w;
    // Whoever pushes leans in with all of the body, and the back leg holds against the ground.
    bend("Hips", 12, 0, 0, push);
    bend("Spine", 9, 0, 0, push);
    bend("Spine1", 6, 0, 0, push);
    bend("Neck", -12, 0, 0, push);
    bend("Head", -10, 0, 0, push);
    // And whoever carries leans a little to the other side.
    bend("Spine", 0, 0, 3.5, carry * (1 - lift));
    bend("Spine2", -3, 5, 0, carry * lift);
    this.look[0] = -16 * carry * lift;
    this.look[1] = 16 * carry * lift - 34 * up;
  }
  hold() {
    const { push, carry, lift, palms, way, grip } = this.#w;
    const { body, tall, counted } = this.#o;
    const facing = body.group.quaternion;
    const [right, left] = this.#holds;
    if (carry > 0) {
      const h = right;
      // Seen from that body its right is -x, and ahead is z.
      h.at
        .set(-0.335, 0.885, 0.1)
        .lerp(v1.set(-0.24, 1.36, 0.46), lift)
        .multiplyScalar(tall)
        .applyQuaternion(facing)
        .add(body.group.getWorldPosition(v2));
      h.along
        .set(0, -0.96, 0.24)
        .lerp(v1.set(0.1, 0.12, 1), lift)
        .normalize()
        .applyQuaternion(facing);
      h.palm
        .set(1, 0, 0.05)
        .lerp(v1.set(0.2, -1, 0.1), lift)
        .normalize()
        .applyQuaternion(facing);
      h.elbow
        .set(-0.6, -0.5, -0.55)
        .lerp(v1.set(-0.85, -0.55, 0), lift)
        .normalize();
      h.from = [0.088, 0.004, 0.03];
      this.#hands.hold("Right", h, carry);
      for (const f of FINGERS) this.#hands.bend("Right", f, [66, 84, 48], carry);
      this.#hands.lay("Right", [0.62, 0.36, 0.7], [0.7, -0.35, 0.62], carry);
      grip.copy(h.at);
      counted?.out(grip);
    }
    if (push > 0)
      for (const [i, side] of (["Right", "Left"] as const).entries()) {
        const h = i ? left : right;
        if (!i && carry > 0) continue;
        v1.copy(palms[i] as Vector3);
        h.at.copy(counted?.in(v1) ?? v1);
        h.palm.copy(way).normalize();
        h.along.set(0, 1, 0).addScaledVector(way, -0.1).normalize();
        h.elbow.set(side === "Right" ? -0.8 : 0.8, -0.6, 0).normalize();
        h.from = [0.08, 0, 0.02];
        this.#hands.hold(side, h, push);
        for (const f of FINGERS) this.#hands.bend(side, f, [6, 8, 5], push);
      }
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}

/** Air that is used up makes whoever digs tired: the shoulders and the head hang, and the breath is deep. */
export class Weary implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly ease = 1;
  readonly #o: Doer;
  readonly #tired: { value: number };
  #time = Math.random() * 9;
  constructor(o: Doer, tired: { value: number }) {
    this.#o = o;
    this.#tired = tired;
    o.motion.over = this;
  }
  pose(bend: Bend, dt: number) {
    this.#time += dt;
    const { value } = this.#tired;
    const wave = Math.sin(this.#time * 1.7) * 2.2;
    bend("Hips", 5, 0, 0, value);
    bend("Spine", 9 + wave, 0, 0, value);
    bend("Spine1", 7 + wave, 0, 0, value);
    bend("Spine2", 5, 0, 0, value);
    bend("Neck", 9, 0, 0, value);
    bend("Head", 11 - wave * 0.8, 0, 0, value);
    bend("LeftUpLeg", -10, 0, 2, value);
    bend("LeftLeg", 16, 0, 0, value);
    this.look[1] = 14 * value;
  }
  hold() {}
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}

/** Whoever is in the mine is lit by its lamps, and a step further by others (characters/paint.ts). */
export class LitOne {
  readonly #sun: ShaderMaterial["uniforms"][] = [];
  #looked = 0;
  readonly #near = Array.from({ length: 4 }, () => ({ at: new Vector3(), colour: new Vector3() }));
  readonly #rest = new Vector3();
  readonly #where = new Vector3();
  constructor(
    readonly find: () => Object3D | null,
    readonly every = 40,
  ) {}
  /** Who it is, once found. */
  is: Object3D | null = null;
  #search() {
    this.#sun.length = 0;
    const seen = new Set<unknown>();
    this.is = this.find();
    this.is?.traverse((o) => {
      if (!(o instanceof Mesh) || !(o.material instanceof ShaderMaterial)) return;
      const { uniforms } = o.material;
      if (!uniforms.sunColor || seen.has(uniforms.sunColor)) return;
      seen.add(uniforms.sunColor);
      this.#sun.push(uniforms);
    });
  }
  /** `eye`: who looks. Light comes from beside them, never from behind them, or whoever is lit looks like a cut of paper. */
  step(lights: Lights, at: { x: number; y?: number; z: number }, eye?: Vector3) {
    if (this.#looked-- <= 0) {
      this.#looked = this.every;
      this.#search();
    }
    if (!this.#sun.length) return;
    const p = this.#where.set(at.x, (at.y ?? 0) + 1.15, at.z);
    lights.at(p, this.#near, this.#rest);
    const key = v1.set(0, 0, 0);
    const way = v2.set(0, 0.25, 0);
    for (const { at: from, colour } of this.#near) {
      const far = Math.max(0.5, from.distanceToSquared(p));
      const much = (colour.x + colour.y + colour.z) / far;
      key.addScaledVector(colour, 1 / far);
      way.addScaledVector(v3.copy(from).sub(p).normalize(), much);
    }
    way.normalize();
    if (eye) {
      const to = v3.copy(eye).sub(p).setY(0).normalize();
      const front = way.dot(to);
      if (front > 0.25) way.addScaledVector(to, 0.25 - front);
      // Straight from behind them: a little from one side.
      if (way.x ** 2 + way.z ** 2 < 0.2) way.add(to.set(-to.z, 0, to.x).multiplyScalar(0.8));
      way.normalize();
    }
    const rest = v3.copy(this.#rest);
    for (const u of this.#sun) {
      u.sun?.value.copy(way);
      tone(u.sunColor?.value, key.x * 0.62 + rest.x, key.y * 0.62 + rest.y, key.z * 0.62 + rest.z);
      tone(u.shade?.value, key.x * 0.13 + rest.x, key.y * 0.13 + rest.y, key.z * 0.14 + rest.z * 1.1);
      tone(u.edge?.value, key.x * 1.1, key.y * 1.1, key.z * 1.1);
    }
  }
}
/** The same film as for the stone, for a colour that is lit by so much. */
const tone = (
  c: { setRGB(r: number, g: number, b: number): unknown } | undefined,
  r: number,
  g: number,
  b: number,
) => {
  const f = (x: number) => {
    const v = x * 0.62;
    return Math.min(1.25, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14) / 0.62);
  };
  c?.setRGB(f(r), f(g), f(b));
};
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
