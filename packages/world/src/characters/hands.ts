import { type Bone, Matrix4, Quaternion, Vector3 } from "three";
import type { Body } from "./body";
import { clamp } from "./motion";

export type Side = "Left" | "Right";
export const FINGERS = ["Index", "Middle", "Ring", "Pinky"] as const;
export type Finger = (typeof FINGERS)[number];

/** Where a hand is held. Everything is in the world. */
export interface Hold {
  /** The point that the hand holds or touches. */
  at: Vector3;
  /** From the wrist to the knuckles, and out of the palm. */
  along: Vector3;
  palm: Vector3;
  /** That same point inside of the hand, from the wrist: along the hand, across it to the thumb, and out of the palm. */
  from: readonly [along: number, thumb: number, palm: number];
  /** Where the elbow goes, for the body that looks along z: a direction. */
  elbow: Vector3;
}
export const newHold = (): Hold => ({
  at: new Vector3(),
  along: new Vector3(),
  palm: new Vector3(),
  from: [0, 0, 0],
  elbow: new Vector3(),
});
interface Hand {
  /** How the resting hand lies: along, to the thumb, out of the palm. */
  rest: Quaternion;
  along: Vector3;
  thumb: Vector3;
  palm: Vector3;
  /** Of each finger: its three joints and its tip, from the wrist. */
  fingers: Record<Finger, Vector3[]>;
}
const DEG = Math.PI / 180;
/** From the middle of a finger to the skin of its tip. */
const PAD = 0.0065;
/** From the bone of a finger to its skin, and how far each joint of a finger may close. */
const SKIN = 0.0085;
const MOST = [88, 105, 75] as const;

/** Both arms of a body, held by the hands: the elbows, the wrists and every finger follow. */
export class Hands {
  #body: Body;
  #tall: number;
  #hands: Record<Side, Hand>;

  constructor(body: Body, tall: number) {
    this.#body = body;
    this.#tall = tall;
    const read = (side: Side): Hand => {
      const wrist = body.at(`${side}Hand`);
      const to = (n: string) => body.at(`${side}Hand${n}`).clone().sub(wrist);
      const palm = to("Index1").cross(to("Pinky1")).normalize();
      if (side === "Left") palm.negate();
      const along = to("Middle1").normalize();
      palm.addScaledVector(along, -palm.dot(along)).normalize();
      // To the side of the thumb.
      const thumb = to("Index1").sub(to("Pinky1"));
      thumb.addScaledVector(along, -thumb.dot(along));
      thumb.addScaledVector(palm, -thumb.dot(palm)).normalize();
      const fingers = Object.fromEntries(
        FINGERS.map((f) => {
          const j = [1, 2, 3].map((i) => to(`${f}${i}`)) as [Vector3, Vector3, Vector3];
          return [f, [...j, j[2].clone().add(j[2].clone().sub(j[1]).multiplyScalar(0.95))]];
        }),
      ) as Record<Finger, Vector3[]>;
      return { rest: frame(along, thumb, palm, side), along, thumb, palm, fingers };
    };
    this.#hands = { Left: read("Left"), Right: read("Right") };
  }

  /** Brings a hand to its place. `much` from 0, as it was, to 1. `share` of the twist is taken by the forearm. */
  hold(side: Side, h: Hold, much = 1, share = 0.6) {
    if (much <= 0) return;
    const b = this.#body;
    const hand = this.#hands[side];
    const [arm, fore, wrist] = [b.joint(`${side}Arm`), b.joint(`${side}ForeArm`), b.joint(`${side}Hand`)];
    const along = v1.copy(h.along).normalize();
    const palm = v2.copy(h.palm).addScaledVector(along, -h.palm.dot(along)).normalize();
    const thumb = v3.crossVectors(palm, along).multiplyScalar(side === "Left" ? 1 : -1);
    const turned = frame(along, thumb, palm, side);
    const to = h.at
      .clone()
      .addScaledVector(along, -h.from[0] * this.#tall)
      .addScaledVector(thumb, -h.from[1] * this.#tall)
      .addScaledVector(palm, -h.from[2] * this.#tall);
    const upper = b
      .at(`${side}ForeArm`)
      .clone()
      .sub(b.at(`${side}Arm`));
    const lower = b
      .at(`${side}Hand`)
      .clone()
      .sub(b.at(`${side}ForeArm`));
    this.#reach(arm, fore, upper, lower, to, h.elbow, much);
    // How the wrist has to turn. The forearm takes most of the twist, as bones do, so the sleeve doesn't wring.
    const world = turned.multiply(q1.copy(hand.rest).invert());
    const local = () => fore.getWorldQuaternion(new Quaternion()).invert().multiply(world);
    const axis = lower.normalize();
    const q = local();
    const twist = 2 * Math.atan2(axis.x * q.x + axis.y * q.y + axis.z * q.z, q.w);
    const short = Math.atan2(Math.sin(twist), Math.cos(twist));
    fore.quaternion.multiply(q1.setFromAxisAngle(axis, short * share * much));
    fore.updateMatrixWorld(true);
    wrist.quaternion.slerp(local(), much);
    wrist.updateMatrixWorld(true);
  }

  /** Closes a finger by degrees at each of its joints, and turns it to the side of the thumb. */
  bend(side: Side, finger: Finger, by: readonly [number, number, number], much = 1, apart = 0) {
    const { thumb, palm } = this.#hands[side];
    by.forEach((a, i) => {
      q1.setFromAxisAngle(thumb, a * DEG * this.#closes(side));
      if (!i && apart) q1.premultiply(q2.setFromAxisAngle(palm, apart * DEG * (side === "Left" ? 1 : -1)));
      this.#body.joint(`${side}Hand${finger}${i + 1}`).quaternion.slerp(q1, much);
    });
  }
  /**
   * Closes a finger around a rod, bone after bone, each until its skin lies on the rod. `on` is a point of the rod, `way`
   * its direction, and `thick` its radius, all in the world. Answers with how far each joint is closed, in degrees.
   */
  wrap(side: Side, finger: Finger, on: Vector3, way: Vector3, thick: number, much = 1) {
    const wrist = this.#body.joint(`${side}Hand`);
    const p = wrist.worldToLocal(v1.copy(on));
    const d = v2.copy(way).applyQuaternion(wrist.getWorldQuaternion(q1).invert()).normalize();
    const near = thick / this.#tall + SKIN;
    const { thumb, fingers } = this.#hands[side];
    const j = fingers[finger] as [Vector3, Vector3, Vector3, Vector3];
    const k = this.#closes(side);
    const from = j[0].clone();
    const all = new Quaternion();
    const by = MOST.map((most, i) => {
      const bone = v3.subVectors(j[i + 1] as Vector3, j[i] as Vector3);
      const far = (a: number) => {
        const end = v5
          .copy(bone)
          .applyQuaternion(q3.copy(all).multiply(q2.setFromAxisAngle(thumb, a * DEG * k)));
        let least = 9;
        for (const t of [0.35, 0.6, 0.85, 1])
          least = Math.min(least, v6.copy(from).addScaledVector(end, t).sub(p).cross(d).length());
        return least;
      };
      let a = 0;
      while (a < most && far(a) > near) a += 2;
      all.multiply(q2.setFromAxisAngle(thumb, a * DEG * k));
      from.add(v5.copy(bone).applyQuaternion(all));
      return a;
    }) as [number, number, number];
    this.bend(side, finger, by, much);
    return by;
  }
  /** Turning around the way to the thumb closes one hand and opens the other. */
  #closes(side: Side) {
    const { along, thumb, palm } = this.#hands[side];
    return v4.crossVectors(thumb, along).dot(palm) > 0 ? 1 : -1;
  }
  /** Turns the joints of the thumb: closer to the palm, over the palm, and bent. */
  thumb(side: Side, close: number, over: number, bent: number, much = 1) {
    const { along, thumb } = this.#hands[side];
    const s = side === "Left" ? 1 : -1;
    const set = (i: number, a: number, c: number) => {
      q1.setFromAxisAngle(along, a * DEG * s);
      q1.multiply(q2.setFromAxisAngle(thumb, c * DEG * this.#closes(side)));
      this.#body.joint(`${side}HandThumb${i}`).quaternion.slerp(q1, much);
    };
    set(1, close, over);
    set(2, bent, bent * 0.3);
    set(3, bent, bent * 0.3);
  }
  /**
   * Lays the thumb along two directions of the hand: its first bone, and the rest of it. Each one is along the hand,
   * to the side of the thumb, and out of the palm.
   */
  lay(side: Side, one: readonly [number, number, number], two: readonly [number, number, number], much = 1) {
    const hand = this.#hands[side];
    const b = this.#body;
    const j = [1, 2, 3].map((i) => b.at(`${side}HandThumb${i}`)) as [Vector3, Vector3, Vector3];
    const to = (w: readonly [number, number, number]) =>
      new Vector3()
        .addScaledVector(hand.along, w[0])
        .addScaledVector(hand.thumb, w[1])
        .addScaledVector(hand.palm, w[2])
        .normalize();
    const first = new Quaternion().setFromUnitVectors(j[1].clone().sub(j[0]).normalize(), to(one));
    const second = new Quaternion().setFromUnitVectors(j[2].clone().sub(j[1]).normalize(), to(two));
    b.joint(`${side}HandThumb1`).quaternion.slerp(first, much);
    b.joint(`${side}HandThumb2`).quaternion.slerp(first.clone().invert().multiply(second), much);
    b.joint(`${side}HandThumb3`).quaternion.slerp(q1.identity(), much);
  }

  /**
   * Closes a finger until the skin of its tip lies on a plane. It bends more at its middle joint, like on a string.
   * `most` is how far it may close, in degrees for its three joints together. Answers with where the tip is.
   */
  touch(side: Side, finger: Finger, on: Vector3, out: Vector3, much = 1, least = 12, most = 190, apart = 0) {
    const wrist = this.#body.joint(`${side}Hand`);
    // The plane, as the resting hand sees it.
    const p = wrist.worldToLocal(v1.copy(on));
    const n = v2.copy(out).applyQuaternion(wrist.getWorldQuaternion(q1).invert()).normalize();
    const share = (a: number) => [a * 0.36, a * 0.42, a * 0.22] as const;
    const high = (a: number) => this.#tip(side, finger, share(a), apart).sub(p).dot(n) - PAD;
    // The first place where it lands on the way down.
    let a = least;
    let b = least;
    let last = high(least);
    for (let x = least + 12; x <= most; x += 12) {
      const now = high(x);
      if (last > 0 && now <= 0) {
        a = x - 12;
        b = x;
        break;
      }
      if (now < last || last <= 0) b = x;
      a = b;
      last = now;
    }
    for (let i = 0; i < 6 && a !== b; i++) {
      const c = (a + b) / 2;
      if (high(c) > 0) a = c;
      else b = c;
    }
    const x = (a + b) / 2;
    this.bend(side, finger, share(x), much, apart);
    return wrist.localToWorld(this.#tip(side, finger, share(x), apart));
  }

  /** Puts a shoe where it belongs: the ankle, the way of the toes, and to where the knee points. All in the world. */
  foot(side: Side, ankle: Vector3, toes: Vector3, knee: Vector3, much = 1) {
    const b = this.#body;
    const [hip, shin, foot] = [b.joint(`${side}UpLeg`), b.joint(`${side}Leg`), b.joint(`${side}Foot`)];
    const upper = b
      .at(`${side}Leg`)
      .clone()
      .sub(b.at(`${side}UpLeg`));
    const lower = b
      .at(`${side}Foot`)
      .clone()
      .sub(b.at(`${side}Leg`));
    this.#reach(hip, shin, upper, lower, ankle, knee, much);
    const rest = v3.set(0, 0, 1);
    aim(foot, rest, toes, much);
  }
  /** Two bones and a goal: the joint between them points to `pole`. */
  #reach(
    first: Bone,
    second: Bone,
    upper: Vector3,
    lower: Vector3,
    to: Vector3,
    pole: Vector3,
    much: number,
  ) {
    const from = first.getWorldPosition(new Vector3());
    const way = to.clone().sub(from);
    const [u, l] = [upper.length() * this.#tall, lower.length() * this.#tall];
    const far = clamp(way.length(), Math.abs(u - l) + 0.02, (u + l) * 0.995);
    way.normalize();
    const cos = clamp((u * u + far * far - l * l) / (2 * u * far), -1, 1);
    const side = pole.clone();
    side.addScaledVector(way, -side.dot(way)).normalize();
    const bend = way
      .clone()
      .multiplyScalar(u * cos)
      .addScaledVector(side, u * Math.sqrt(1 - cos * cos));
    const end = way.multiplyScalar(far).add(from);
    aim(first, upper, bend, much);
    aim(second, lower, end.sub(second.getWorldPosition(new Vector3())), much);
  }
  /** Where the middle of a tip gets when a finger closes, from the wrist. */
  #tip(side: Side, finger: Finger, by: readonly number[], apart: number): Vector3 {
    const { thumb, palm, fingers } = this.#hands[side];
    const j = fingers[finger] as [Vector3, Vector3, Vector3, Vector3];
    const k = this.#closes(side);
    const at = j[0].clone();
    const all = new Quaternion();
    if (apart) all.setFromAxisAngle(palm, apart * DEG * (side === "Left" ? 1 : -1));
    for (let i = 0; i < 3; i++) {
      all.multiply(q3.setFromAxisAngle(thumb, (by[i] as number) * DEG * k));
      at.add(v4.subVectors(j[i + 1] as Vector3, j[i] as Vector3).applyQuaternion(all));
    }
    return at;
  }
}

/** The turn that brings x, y and z to along, thumb and palm. The left hand is a mirror of the right one. */
function frame(along: Vector3, thumb: Vector3, palm: Vector3, side: Side) {
  const y = thumb.clone().multiplyScalar(side === "Left" ? -1 : 1);
  m1.makeBasis(along, y, palm);
  if (m1.determinant() < 0) m1.makeBasis(along, y.negate(), palm);
  return new Quaternion().setFromRotationMatrix(m1);
}
/** Turns a bone so that `from`, a direction of the resting body, points along `to` in the world. */
function aim(bone: Bone, from: Vector3, to: Vector3, much: number) {
  (bone.parent as Bone).getWorldQuaternion(q1).invert();
  q2.setFromUnitVectors(v4.copy(from).normalize(), v5.copy(to).applyQuaternion(q1).normalize());
  bone.quaternion.slerp(q2, much);
  bone.updateMatrixWorld(true);
}
const [v1, v2, v3, v4, v5, v6] = [
  new Vector3(),
  new Vector3(),
  new Vector3(),
  new Vector3(),
  new Vector3(),
  new Vector3(),
];
const [q1, q2, q3] = [new Quaternion(), new Quaternion(), new Quaternion()];
const m1 = new Matrix4();
