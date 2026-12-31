import { Vector3 } from "three";
import type { Body } from "../body";
import { Hands as Arms, FINGERS, newHold } from "../hands";
import { type Bend, clamp, ease, Motion } from "../motion";
import { type Act, Move, middleOf } from "./move";
import type { Answer, Going, Hands } from "./power";

/** When each part ends, in seconds: the metal hand is up, the robot stands, and it runs. */
const [UP, BUILT, GO] = [0.26, 1.0, 1.12];
/** How long it jumps, and how long it takes until it is light again. */
const JUMP = 0.42;
const GONE = 0.34;
/** How high the robot is, in metres. */
const TOP = 1.62;
const SKY = new Vector3(0, 1, 0);

/** His metal hand draws a robot out of the ground, layer after layer. He points, and the robot runs there and jumps. */
export class Robot extends Move {
  #bot: Body;
  #legs: Motion;
  #arms: Arms;
  #hand = newHold();
  #stood = new Vector3();
  #was = new Vector3();
  #trail: Vector3[] = [];
  #jump = 0;
  #cheer = 0;
  /** How long it runs this time, and when it got there. */
  #run = 0;
  #hit = 0;
  /** How much the metal hand builds, and how much it points. */
  #much = { build: 0, point: 0, up: 0 };

  constructor(hands: Hands) {
    super(hands, 7);
    const bot = hands.helper;
    if (!bot) throw new Error("This power has no robot");
    this.#bot = bot;
    this.#legs = new Motion(bot, hands.tall);
    this.#legs.over = {
      pose: (bend) => {
        const j = this.#jump > 0 && this.#jump < 1 ? Math.sin(this.#jump * Math.PI) : 0;
        bend("LeftUpLeg", -55 * j, 0, 0);
        bend("LeftLeg", 70 * j, 0, 0);
        bend("RightUpLeg", -15 * j, 0, 0);
        bend("RightLeg", 35 * j, 0, 0);
        bend("RightArm", -150 * j, 0, 0);
        bend("LeftArm", 0, 0, 70 * this.#cheer);
        bend("RightArm", 0, 0, -70 * this.#cheer);
      },
      hold: () => {},
    };
    this.#arms = new Arms(hands.body, hands.tall);
    bot.group.scale.setScalar(hands.tall);
    bot.group.visible = false;
    this.group.add(bot.group);
  }
  protected override began() {
    this.#bot.group.visible = false;
    this.#trail.length = 0;
    this.#jump = 0;
    this.#hit = 0;
  }

  override rest() {
    super.rest();
    this.began();
  }

  protected override pose(bend: Bend) {
    const { build, point } = this.#much;
    bend("Spine", 8 * build, 12 * build - 12 * point, 0);
    bend("Spine2", 5 * build, 8 * build - 10 * point, 0);
    bend("Head", 6 * build, 6 * build, 0);
    bend("LeftUpLeg", -14 * build, 4 * build, 3 * build);
    bend("LeftLeg", 22 * build, 0, 0);
  }
  protected override hold() {
    const { build, point } = this.#much;
    const much = Math.max(build, point);
    if (much < 0.01) return;
    const h = this.#hand;
    const body = this.hands.body.group;
    const to = (x: number, y: number, z: number, v: Vector3) =>
      v.set(x, y, z).transformDirection(body.matrixWorld);
    h.from = [0, 0, 0];
    to(0.9, -0.7, -0.2, h.elbow);
    if (build >= point) {
      // The open metal hand over what it builds, going up with it.
      body.localToWorld(h.at.set(0.36, 0.86 + 0.4 * this.#much.up, 0.36));
      to(0.45, 0.25, 0.9, h.along);
      to(0.1, -1, 0.15, h.palm);
    } else {
      body.localToWorld(h.at.set(0.16, 1.18, 0.52));
      to(0, 0.12, 1, h.along);
      to(0.3, -1, 0, h.palm);
    }
    this.#arms.hold("Left", h, much);
    FINGERS.forEach((f, i) => {
      this.#arms.bend("Left", f, build >= point || !i ? [4, 8, 6] : [62, 70, 40], much, [8, 2, -5, -12][i]);
    });
  }
  /** From close he does it himself, with a push of his shoulder. */
  protected override lean(bend: Bend, t: number) {
    const k = ease(0.05, 0.25, t) * (1 - ease(0.6, 0.95, t));
    bend("Spine", 10 * k, 0, 0);
    bend("LeftUpLeg", -16 * k, 0, 0);
    bend("LeftLeg", 20 * k, 0, 0);
  }

  protected send(a: Act, dt: number, go: Going): Answer | null {
    const { t } = a;
    const { motion, calm } = this.hands;
    const [air, bot] = [this.air, this.#bot];
    const { group } = bot;
    const to = middleOf(a.target, v1);
    if (!group.visible) {
      // Beside him, on the side that is farther from the edge of the picture.
      const side = a.target.at.x - go.x > 0.2 ? -1 : 1;
      this.#stood.set(go.x + side * 0.95, go.y, go.z + 0.25);
      group.position.copy(this.#stood);
      group.rotation.y = -side * 0.12;
      group.visible = true;
      this.#side = side;
      const far = Math.hypot(to.x - this.#stood.x, to.z + 1.7 - this.#stood.z);
      this.#run = clamp(far / 8.6, 0.4, 0.95);
    }
    const at = this.#stood;
    const mood = motion.mood;
    mood.focus = 0.5 * ease(0.1, 0.5, t) * (1 - ease(BUILT, BUILT + 0.2, t));
    mood.smile = ease(BUILT - 0.1, BUILT + 0.3, t);
    const up = ease(UP - 0.06, BUILT, t);
    this.#much = {
      build: ease(0.02, UP, t) * (1 - ease(BUILT, BUILT + 0.12, t)),
      point: ease(BUILT + 0.04, GO + 0.12, t) * (1 - ease(GO + 0.9, GO + 1.3, t)),
      up,
    };
    this.#cheer =
      t > BUILT && !calm() ? Math.max(0, Math.sin((t - BUILT) * 20)) * (t < BUILT + 0.16 ? 1 : 0) : 0;

    // Out of the ground, layer after layer.
    const high = at.y + TOP * up;
    if (t < BUILT) {
      bot.cut(high);
      if (t > UP - 0.06) {
        this.hear(a, "draw");
        const edge = v2.copy(at).setY(Math.max(at.y + 0.04, high));
        const on = ease(UP - 0.06, UP + 0.1, t);
        air?.ring(0, edge, SKY, 0.46 - 0.12 * Math.abs(up - 0.45), 0.018, on);
        air?.ring(1, v3.copy(at).setY(at.y + 0.04), SKY, 0.58, 0.011, on * 0.8, 0.72, calm() ? 0 : t * 4);
        air?.ring(2, v3, SKY, 0.7, 0.008, on * 0.6, 0.5, calm() ? 0 : -t * 5);
        // Threads of light from his fingers to the edge that is being built.
        const hand = motion.at("LeftHandMiddle1", v3);
        for (let i = 0; i < 2; i++) {
          const r = (calm() ? 0 : t * (8 + i * 3)) + i * 3;
          v4.set(edge.x + Math.cos(r) * 0.34, edge.y, edge.z + Math.sin(r) * 0.34);
          thread.forEach((p, j) => {
            const x = j / (thread.length - 1);
            p.copy(hand).lerp(v4, x);
            p.y += Math.sin(x * Math.PI) * 0.12 + (calm() ? 0 : 0.014 * Math.sin(x * 21 + t * 37 + i));
          });
          air?.line(3 + i, thread, 0.011, on * 0.9);
        }
        this.lamp.copy(edge).setZ(edge.z + 0.2);
        this.bright_ = on * 0.8;
        if (Math.random() < 0.6) {
          const r = Math.random() * Math.PI * 2;
          v4.set(Math.cos(r), 0.4, Math.sin(r));
          air?.sparks(v5.copy(edge).addScaledVector(v4, 0.32), 1, {
            along: v4.normalize(),
            cone: 0.4,
            speed: [0.6, 3.6],
            life: [0.14, 0.34],
            wide: 0.008,
          });
        }
      }
    } else if (!this.#hit) bot.cut(99);
    if (t >= BUILT && this.hear(a, "draw", "throw"))
      air?.sparks(v2.copy(at).setY(at.y + 0.9), 22, { speed: [1, 7], life: [0.15, 0.4], wide: 0.01 });

    // And from here on, by itself.
    let speed = 0;
    const jumps = GO + this.#run;
    this.#was.copy(group.position);
    v2.set(to.x, a.target.floor ?? at.y, to.z + 1.7);
    if (t >= BUILT && t < jumps) {
      const want = Math.atan2(v2.x - at.x, v2.z - at.z);
      group.rotation.y +=
        Math.atan2(Math.sin(want - group.rotation.y), Math.cos(want - group.rotation.y)) *
        (1 - Math.exp(-dt * 16));
      const k = clamp((t - GO) / this.#run, 0, 1);
      group.position.lerpVectors(at, v2, k * k * (1.35 - 0.35 * k));
      speed = Math.min(6.5, this.#was.distanceTo(group.position) / Math.max(dt, 1e-3));
    } else if (t >= jumps) {
      this.#jump = Math.min(1, (t - jumps) / JUMP);
      const e = this.#jump;
      group.position.lerpVectors(v2, v3.copy(to).setY(to.y - TOP * 0.5), e);
      group.position.z += 0.15 * e;
      group.position.y += Math.sin(e * Math.PI) * 0.7;
      if (e >= 1 && this.hear(a, "draw", "throw", "hit")) {
        this.#hit = t;
        this.land(a);
      }
    }
    if (t > GO && !this.#hit) {
      const chest = this.#legs.at("Spine1", v4);
      if (!calm()) this.#trail.push(chest.clone());
      this.lamp.copy(chest);
      this.bright_ = 0.6;
      if (!calm() && Math.random() < 0.5)
        air?.sparks(this.#legs.at("RightToeBase", v5), 1, {
          along: SKY,
          cone: 0.7,
          speed: [0.6, 3],
          life: [0.12, 0.3],
          wide: 0.008,
        });
    } else this.#trail.splice(0, 3);
    if (this.#trail.length > 24) this.#trail.shift();
    if (this.#trail.length > 3) air?.line(5, this.#trail, 0.05, 0.9, (x) => x * x * 0.8);

    let over = false;
    if (this.#hit) {
      // From the head down it is light again, and doesn't stand in front of the shape for long.
      const k = clamp((t - this.#hit) / GONE, 0, 1);
      const y = group.position.y + TOP * (1 - k);
      bot.cut(y);
      if (k < 1) air?.ring(0, v2.copy(group.position).setY(y), SKY, 0.4, 0.026, 1 - k * 0.5);
      else {
        group.visible = false;
        over = t > this.#hit + 0.5;
      }
    }
    group.updateMatrixWorld(true);
    if (group.visible) this.#legs.update(dt, speed, 0);
    if (over) {
      this.#much = { build: 0, point: 0, up: 0 };
      return null;
    }
    const facing =
      t < BUILT ? (this.#side > 0 ? 0.6 : -1.15) : Math.atan2(a.target.at.x - go.x, a.target.at.z - go.z);
    return { facing, reach: 0 };
  }
  #side = 1;

  override dispose() {
    super.dispose();
    this.#bot.dispose();
  }
}
const [v1, v2, v3, v4, v5] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const thread = Array.from({ length: 16 }, () => new Vector3());
