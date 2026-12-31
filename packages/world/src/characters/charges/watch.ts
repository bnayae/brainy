import { Vector3 } from "three";
import { Charge, type ChargeOptions } from "../charge";
import { FINGERS, Hands, newHold } from "../hands";
import type { Bend } from "../motion";
import { Watch } from "../watch";

/** The hand that sends, with the watch on it. The other one turns the ring. */
const SENDS = "Right";
const TURNS = "Left";
const DEG = Math.PI / 180;

/** The decoder: she turns the ring of the watch on her wrist, and beams the energy straight from her open hand. */
export class WatchCharge extends Charge {
  readonly watch: Watch;
  #hands: Hands;
  #sends = newHold();
  #turns = newHold();
  protected override readonly beside = 0.32;

  constructor(o: ChargeOptions) {
    super(o);
    this.#hands = new Hands(o.body, o.tall);
    this.watch = new Watch(o.body, SENDS, o.paint, o.color);
    this.group.add(this.watch.group);
  }

  protected setting(bend: Bend, w: number) {
    // Eyes on the dial.
    bend("Neck", 8, -5, 0, w);
    bend("Head", 12, -7, -3, w);
    bend("Spine1", 3, 0, 0, w);
  }
  protected pouring(bend: Bend, a: number) {
    // A wide stand against the push of the ray: the left leg in front, the body behind the hand, and a small shake.
    const t = this.time;
    const shake = this.o.calm() || a < 0.9 ? 0 : 0.35 * Math.sin(t * 61) + 0.25 * Math.sin(t * 47);
    bend("Hips", 7 + shake, 0, 0, a);
    bend("LeftUpLeg", -34, 8, 5, a);
    bend("LeftLeg", 38, 0, 0, a);
    bend("LeftFoot", -11, 0, -4, a);
    bend("RightUpLeg", 13, -16, -9, a);
    bend("RightLeg", 9, 0, 0, a);
    bend("RightFoot", -20, -6, 8, a);
    bend("Spine", 2, 12, 0, a);
    bend("Spine1", 0, 12, 0, a);
    bend("Spine2", shake, 8, 0, a);
    bend("Neck", -4, -14, 0, a);
    bend("Head", -5, -16, 2, a);
    bend("RightShoulder", 0, 14, 0, a);
  }
  protected place(w: number, a: number) {
    this.watch.turn(this.turned / 24);
    if (w > 0) this.#setting(w);
    if (a > 0) this.#beaming(a);
    this.watch.lit = 0.35 + 0.65 * Math.max(w, a);
    this.watch.step();
    this.dial.at.copy(this.watch.at);
  }

  /** The fist up beside the chest, the watch to us, and the fingers of the other hand on its ring from the side. */
  #setting(much: number) {
    const { body, tall } = this.o;
    const h = this.#sends;
    const high = body.at("Spine2").y;
    this.out(-0.11, high + 0.1, 0.2, h.at);
    this.way(0.42, 0.9, 0.05, h.along);
    this.way(-0.2, 0.08, -0.97, h.palm);
    h.from = [0, 0, 0];
    this.way(-0.9, -0.6, 0.9, h.elbow);
    // The forearm turns as far as the hand does, because the watch sits on it.
    this.#hands.hold(SENDS, h, much, 1);
    FINGERS.forEach((f, i) => {
      this.#hands.bend(SENDS, f, [58 + i * 4, 78, 48], much);
    });
    this.#hands.lay(SENDS, [0.62, 0.3, 0.72], [0.55, -0.62, 0.55], much);
    body.group.updateMatrixWorld(true);
    this.watch.step();

    // The other hand comes from its own side. The thumb is below the ring and two fingers above it, and they go round
    // with it, and back for the next hold.
    const t = this.#turns;
    const swing = 20 * Math.sin(this.turned * 0.5 * Math.PI) * DEG;
    const { at, out } = this.watch;
    const flat = this.way(-1, 0.3, 0, v1);
    flat.addScaledVector(out, -flat.dot(out)).normalize();
    t.at
      .copy(at)
      .addScaledVector(flat, -0.012 * tall)
      .addScaledVector(out, -0.003 * tall);
    t.along.copy(flat).addScaledVector(out, -0.12);
    t.palm.copy(out).negate().addScaledVector(flat, -0.12).applyAxisAngle(flat, swing);
    t.from = [0.128, 0.012, 0.045];
    this.way(0.7, -0.8, -0.3, t.elbow);
    this.#hands.hold(TURNS, t, much);
    this.#hands.bend(TURNS, "Index", [30, 44, 24], much, 6);
    this.#hands.bend(TURNS, "Middle", [38, 48, 28], much);
    this.#hands.bend(TURNS, "Ring", [66, 74, 44], much);
    this.#hands.bend(TURNS, "Pinky", [74, 80, 48], much);
    this.#hands.lay(TURNS, [0.62, 0.1, 0.78], [0.9, -0.05, 0.42], much);
  }

  /** The arm straight at the place, the hand open like a wall, and the ray out of its middle. */
  #beaming(much: number) {
    const { body, tall } = this.o;
    const h = this.#sends;
    const from = body.joint(`${SENDS}Arm`).getWorldPosition(new Vector3());
    const way = v1.copy(this.aim).sub(from).normalize();
    const back = this.o.calm() || !this.ray.there ? 0 : 0.006 * Math.sin(this.time * 53);
    h.at.copy(from).addScaledVector(way, (0.475 + back) * tall);
    const up = v2.set(0, 1, 0).addScaledVector(way, -way.y).normalize();
    h.along.copy(up).addScaledVector(way, 0.22);
    h.palm.copy(way).addScaledVector(up, -0.22);
    h.from = [0.074, 0, 0.016];
    this.way(-0.6, -0.9, -0.2, h.elbow);
    this.#hands.hold(SENDS, h, much);
    FINGERS.forEach((f, i) => {
      this.#hands.bend(SENDS, f, [5, 9, 7], much, [9, 2, -5, -13][i]);
    });
    this.#hands.lay(SENDS, [0.42, 0.88, 0.2], [0.6, 0.78, 0.15], much);
    this.ray.from.copy(h.at).addScaledVector(way, 0.035 * tall);
    // The other hand holds the forearm still, under the watch.
    const t = this.#turns;
    const fore = body.joint(`${SENDS}ForeArm`).getWorldPosition(v2);
    const wrist = body.joint(`${SENDS}Hand`).getWorldPosition(v3);
    const arm = wrist.clone().sub(fore).normalize();
    t.at.copy(wrist).addScaledVector(arm, -0.085 * tall);
    this.way(-1, 0.1, 0.1, t.along);
    t.along.addScaledVector(arm, -t.along.dot(arm)).normalize();
    t.palm.crossVectors(t.along, arm);
    if (t.palm.y < 0) t.palm.negate();
    t.from = [0.07, 0, 0.05];
    this.way(0.7, -0.8, 0, t.elbow);
    this.#hands.hold(TURNS, t, much);
    FINGERS.forEach((f) => {
      this.#hands.bend(TURNS, f, [34, 48, 30], much);
    });
    this.#hands.lay(TURNS, [0.3, 0.6, 0.75], [0.6, 0.2, 0.8], much);
  }

  override dispose() {
    super.dispose();
    this.watch.dispose();
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
