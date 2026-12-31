import { Color, type Group, Matrix4, Vector3 } from "three";
import { Maker, outline } from "../../instruments/maker";
import type { Lacquer } from "../../instruments/paint";
import type { Strung } from "../../instruments/strung";
import type { Body } from "../body";
import { FINGERS, Hands, newHold } from "../hands";
import type { Bend, Motion, Over } from "../motion";
import { ease, glide, type Music, now } from "./music";
import { groove, Hung, turned, type Worn } from "./worn";

/** What is played: for each bar, the fret of the first finger; and how the strings are hit. */
export interface Riff {
  frets: readonly number[];
  /** How many beats each fret is held. */
  bar: number;
  /** "strum" goes down and up over all of the strings, and "pluck" is two fingers that walk on one. */
  way: "strum" | "pluck";
  /** After the last chord the hand goes up to the sky. */
  salute?: boolean;
  /** Jumps to the last chord. */
  jump?: boolean;
}
const DEG = Math.PI / 180;

/** Playing a guitar or a bass: it hangs on the strap and sways with the body, and every finger lands on its string. */
export class PlayStrung implements Over {
  /** What goes into the world, beside the body. */
  readonly group: Group;
  #body: Body;
  #motion: Motion;
  #hands: Hands;
  #it: Strung;
  #riff: Riff;
  #music: Music;
  #hung: Hung;
  #left = newHold();
  #right = newHold();
  #pick: Group | null = null;
  /** The way of the left forearm, a little late so nothing trembles. */
  #fore = new Vector3();
  #time = 0;

  constructor(
    { body, motion, tall }: { body: Body; motion: Motion; tall: number },
    it: Strung,
    worn: Worn,
    riff: Riff,
    music: Music,
    lacquer: Lacquer,
  ) {
    this.#body = body;
    this.#motion = motion;
    this.#it = it;
    this.#riff = riff;
    this.#music = music;
    this.#hands = new Hands(body, tall);
    this.#hung = new Hung(body, it, worn, lacquer);
    this.group = this.#hung.group;
    if (riff.way === "strum") {
      const m = new Maker();
      const drop = [
        [0, -0.017, 0.004],
        [0.012, 0.009, 0.005],
        [-0.012, 0.009, 0.005],
      ] as const;
      m.plate(outline(drop), -0.0008, 0.0008, 0, { color: new Color("#c08cff"), finish: "gloss" });
      this.#pick = lacquer.mesh(m.done(), { shadow: false });
      this.#pick.scale.setScalar(tall);
      this.group.add(this.#pick);
    }
    motion.over = this;
  }

  get air() {
    const { air, step } = this.#music;
    return (this.#riff.jump ? air : 0) + (step?.hop ?? 0);
  }
  pose(bend: Bend, dt: number) {
    this.#time += dt;
    groove(bend, this.#motion, { ...this.#music, air: this.air }, {});
    bend("LeftShoulder", 0, -8, 5);
    bend("RightShoulder", 0, 6, 3);
  }

  hold() {
    const { lean = 0, kick = 0 } = this.#music.step ?? {};
    this.#hung.step(24 * lean + 10 * kick);
    this.#fret();
    if (this.#riff.way === "strum") this.#strum();
    else this.#pluck();
    this.#hung.strap();
    const { beat, much, end } = this.#music;
    const hit = Math.exp(-((((beat * 2) % 1) + 1) % 1) * 1.6);
    this.#it.shake(Math.max(much * hit, end), this.#time);
  }

  /** The left hand: the thumb behind the neck, and the fingers over its lower edge onto the strings. */
  #fret() {
    const it = this.#it;
    const { beat, end } = this.#music;
    const { point, way } = this.#hung;
    const { frets, bar } = this.#riff;
    const f = glide(frets, beat, bar);
    // Between two whole frets for the slide.
    const x = it.fret(Math.floor(f)) * (1 - (f % 1)) + it.fret(Math.ceil(f)) * (f % 1);
    const h = this.#left;
    // The last chord sings.
    const shake = end * 0.0035 * Math.sin(this.#time * 34);
    point(x - 0.024 + shake, -0.014, -0.006, h.at);
    // The knuckles lie along the neck, and the hand goes on from the forearm as far as it can, so the wrist stays easy.
    const neck = way(0.98, -0.17, -0.03, v3);
    const [elbow, wrist] = ["LeftForeArm", "LeftHand"].map((n) =>
      this.#body.joint(n).getWorldPosition(new Vector3()),
    ) as [Vector3, Vector3];
    this.#fore.lerp(wrist.sub(elbow).normalize(), this.#fore.lengthSq() ? 0.2 : 1);
    way(0.16, 0.8, 0.58, h.along).addScaledVector(this.#fore, 0.75);
    h.along.addScaledVector(neck, -h.along.dot(neck)).normalize();
    h.palm.crossVectors(h.along, neck);
    h.from = [0.1, 0.004, 0.019];
    turned(this.#body, h.elbow.set(0.75, -0.9, -0.15));
    this.#hands.hold("Left", h);
    // Off the strings for a moment while it slides.
    const free = Math.abs(f - Math.round(f)) > 0.02 ? 0.006 : 0;
    const over = point(x, 0, it.over + free, v1);
    const out = way(0, 0, 1, v2);
    FINGERS.forEach((name, i) => {
      this.#hands.touch("Left", name, over, out, 1, 30, 215, [7, 2, -4, -9][i]);
    });
    this.#hands.thumb("Left", 34, 6, 10);
  }

  /** The right hand with a pick: down on the beat and up between, from the elbow and a little from the wrist. */
  #strum() {
    const it = this.#it;
    const { beat, much, end } = this.#music;
    const { point, way } = this.#hung;
    const h = this.#right;
    // Along the strings' height: 1 is above all of them, and -1 below.
    const swing = Math.cos(beat * 2 * Math.PI);
    const wind = ease(0, 0.25, end);
    const y = 0.004 + 0.04 * swing * much * (1 - wind) + 0.03 * (1 - much) - 0.05 * wind;
    const lift = 0.004 + 0.014 * Math.abs(swing) ** 3 * much;
    const x = -0.018 + 0.004 * swing;
    point(x, y, it.over + lift, h.at);
    const tip = 9 * swing * much;
    way(0.93, -0.36 + Math.sin(tip * DEG), -0.16, h.along);
    way(-0.1, -0.32, -0.94, h.palm);
    h.from = [0.108, 0.038, 0.046];
    turned(this.#body, h.elbow.set(-0.9, -0.45, -0.55));
    // Up in a wide circle, beside the head.
    const up = this.#riff.salute ? ease(0.3, 0.8, end) : 0;
    if (up > 0) {
      const { group } = this.#body;
      const [far, long] = [this.#body.at("RightArm"), 0.6];
      const turn = (-60 + 215 * up) * DEG;
      const to = new Vector3(
        far.x - 0.12 - Math.cos(turn) * 0.1,
        far.y + Math.sin(turn - Math.PI / 2 + 0.35) * long * 0.86,
        0.3 - 0.2 * up,
      );
      h.at.lerp(group.localToWorld(to), Math.min(1, up * 1.6));
      h.along.lerp(v3.set(-0.12, 1, 0.05).transformDirection(group.matrixWorld), up).normalize();
      h.palm.lerp(v3.set(0.75, 0, 0.65).transformDirection(group.matrixWorld), up);
      h.elbow.lerp(turned(this.#body, v3.set(-1, -0.2, 0.1)), up);
    }
    // Around in a wide circle, once in two beats, and through the strings below.
    const mill = this.#music.step?.mill ?? 0;
    if (mill > 0) {
      const { group } = this.#body;
      const far = this.#body.at("RightArm");
      const [s, c] = [Math.sin(beat * Math.PI), Math.cos(beat * Math.PI)];
      const k = mill * ease(0.12, 0.75, (1 - c) / 2);
      h.at.lerp(group.localToWorld(v3.set(far.x - 0.15, far.y - 0.5 * c, 0.24 + 0.3 * s)), k);
      h.along.lerp(v3.set(-0.15, -c, 0.45 + 0.5 * s).transformDirection(group.matrixWorld), k).normalize();
      h.palm.lerp(v3.set(0.9, 0, 0.3).transformDirection(group.matrixWorld), k);
      h.elbow.lerp(turned(this.#body, v3.set(-1, -0.3, 0)), k);
    }
    this.#hands.hold("Right", h);
    this.#hands.bend("Right", "Index", [48, 62, 34]);
    this.#hands.bend("Right", "Middle", [44, 48, 26]);
    this.#hands.bend("Right", "Ring", [38, 40, 22]);
    this.#hands.bend("Right", "Pinky", [32, 34, 20]);
    this.#hands.lay("Right", [0.72, 0.3, 0.62], [0.72, -0.2, 0.66]);
    if (this.#pick) {
      // Between the tips of the thumb and the first finger, with its point to the strings.
      const [t, f] = ["Thumb3", "Index3"].map((n) =>
        this.#body.joint(`RightHand${n}`).getWorldPosition(new Vector3()),
      );
      const down = way(0.25, -0.1, -1, v1).normalize();
      const flat = way(0, 1, 0, v2);
      flat.addScaledVector(down, -flat.dot(down)).normalize();
      m1.makeBasis(new Vector3().crossVectors(down, flat).negate(), v3.copy(down).negate(), flat);
      this.#pick.quaternion.setFromRotationMatrix(m1);
      this.#pick.position
        .copy(t as Vector3)
        .lerp(f as Vector3, 0.5)
        .addScaledVector(h.along.normalize(), 0.014)
        .addScaledVector(down, 0.012);
    }
  }

  /** Two fingers walk on one string, with the thumb resting above it. */
  #pluck() {
    const it = this.#it;
    const { beat, much } = this.#music;
    const { point, way } = this.#hung;
    const h = this.#right;
    const string = now([0, 0, 1, 0, 1, 1, 2, 1], beat, 0.5);
    const y = it.string(string, -0.03);
    point(-0.03, y, it.over, h.at);
    way(0.72, -0.66, -0.2, h.along);
    way(-0.24, 0.05, -0.97, h.palm);
    h.from = [0.128, 0.012, 0.05];
    turned(this.#body, h.elbow.set(-0.9, -0.35, -0.5));
    this.#hands.hold("Right", h);
    const x = beat * 2 - Math.floor(beat * 2);
    const first = Math.floor(beat * 2) % 2 === 0;
    const pull = (1 - ease(0, 0.4, x)) * much;
    const out = way(0, 0, 1, v2);
    // The one that has just played is in the air, behind the string. The other one waits on it.
    for (const [name, on] of [
      ["Index", first],
      ["Middle", !first],
    ] as const)
      this.#hands.touch("Right", name, point(0, 0, it.over + (on ? 0.016 * pull : 0), v1), out, 1, 20, 170);
    this.#hands.bend("Right", "Ring", [30, 42, 24]);
    this.#hands.bend("Right", "Pinky", [28, 38, 22]);
    this.#hands.thumb("Right", 8, -4, 4);
  }

  dispose() {
    this.#motion.over = null;
    this.#hung.dispose();
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const m1 = new Matrix4();
