import { Group, Vector3 } from "three";
import type { Keyed } from "../../instruments/keys";
import type { Body } from "../body";
import { FINGERS, type Finger, Hands, newHold, type Side } from "../hands";
import type { Bend, Motion, Over } from "../motion";
import { ease, glide, type Music, pulse } from "./music";
import { groove, turned } from "./worn";

/** What one hand plays: over which white key its middle finger is, for each part, and which fingers go down on each half beat. */
export interface Part {
  keys: readonly number[];
  bar: number;
  taps: readonly (readonly Finger[])[];
}
interface Who {
  body: Body;
  motion: Motion;
  tall: number;
}
/** How far down each finger is now: quick on the beat, and up again before the next. */
const taps = (part: Part, music: Music, finger: Finger) => {
  if (music.end > 0) return 1;
  const x = music.beat * 2;
  const i = Math.floor(x);
  const n = part.taps.length;
  const on = (k: number) => (part.taps[((k % n) + n) % n] as readonly Finger[]).includes(finger);
  const t = x - i;
  const down = on(i) ? 1 - ease(0.55, 0.85, t) : 0;
  const next = on(i + 1) ? ease(0.86, 1, t) : 0;
  return Math.max(down, next) * music.much;
};

/** Standing at a keyboard with both hands on it. */
export class PlayKeys implements Over {
  readonly group = new Group();
  #who: Who;
  #hands: Hands;
  #music: Music;
  #it: Keyed;
  #parts: Record<Side, Part>;
  #holds = { Left: newHold(), Right: newHold() };

  /** `it` stands in front of the body, `far` metres of the resting body ahead of it. */
  constructor(who: Who, it: Keyed, far: number, parts: Record<Side, Part>, music: Music) {
    this.#who = who;
    this.#it = it;
    this.#parts = parts;
    this.#music = music;
    this.#hands = new Hands(who.body, who.tall);
    // It stands on the ground, and goes where the body was put.
    const { body } = who;
    this.group.position.copy(body.group.position);
    this.group.rotation.copy(body.group.rotation);
    this.group.scale.setScalar(who.tall);
    it.group.position.z = far;
    this.group.add(it.group);
    this.group.updateMatrixWorld(true);
    who.motion.over = this;
  }
  pose(bend: Bend) {
    groove(bend, this.#who.motion, this.#music, { turn: 0, apart: 0.55, watch: [-8, 12], bounce: 0.8 });
    bend("Spine", 5, 0, 0);
    bend("Spine1", 4, 0, 0);
  }
  hold() {
    const { body } = this.#who;
    const { beat, much, end } = this.#music;
    const it = this.#it;
    const clap = this.#music.step?.clap ?? 0;
    const pressed = new Map<number, number>();
    const out = v2.set(0, 1, 0);
    for (const side of ["Left", "Right"] as const) {
      const part = this.#parts[side];
      const w = side === "Left" ? 1 : -1;
      const h = this.#holds[side];
      const k = glide(part.keys, beat, part.bar, 0.35);
      const a = this.group.localToWorld(it.key(k).add(it.group.position));
      // In the air between two places, and at the top of the last chord.
      const jump = Math.abs(k - Math.round(k)) > 0.02 ? 0.03 : 0;
      const bob =
        0.01 * Math.cos(beat * 2 * Math.PI) * much + 0.05 * ease(0, 0.2, end) * (1 - ease(0.2, 0.4, end));
      h.at.copy(a).setY(a.y + 0.004 + jump + bob);
      turned(body, h.along.set(-0.14 * w, -0.2, 1));
      h.palm.set(0, -1, 0);
      h.from = [0.132, 0, 0.058];
      turned(body, h.elbow.set(0.8 * w, -0.5, -0.6));
      if (clap > 0) {
        // Above the head, and together on every beat.
        const apart = 0.02 + 0.2 * (1 - pulse(beat, 0.25));
        const to = v1.set(apart * w, body.at("Head").y + 0.34, 0.2);
        h.at.lerp(body.group.localToWorld(to), clap);
        h.along.normalize().lerp(turned(body, v1.set(0.1 * w, 1, 0.12)), clap);
        h.palm.lerp(turned(body, v1.set(-w, 0, 0.1)), clap);
        h.elbow.lerp(turned(body, v1.set(w, 0.1, 0.1)), clap);
      }
      this.#hands.hold(side, h);
      if (clap > 0.15) {
        for (const f of FINGERS) this.#hands.bend(side, f, [12, 14, 8]);
        this.#hands.thumb(side, 8, 4, 4);
        continue;
      }
      for (const f of FINGERS) {
        const down = taps(part, this.#music, f);
        const tip = this.#hands.touch(
          side,
          f,
          v1.copy(a).setY(a.y + 0.013 - 0.021 * down + jump),
          out,
          1,
          10,
          150,
        );
        if (down > 0.05) {
          const key = nearest(it, this.group.worldToLocal(tip.clone()).sub(it.group.position));
          pressed.set(key, Math.max(pressed.get(key) ?? 0, down));
        }
      }
      this.#hands.thumb(side, 14, 10, 10);
    }
    it.press(pressed);
  }
  dispose() {
    this.#who.motion.over = null;
  }
}
const nearest = (row: Keyed, at: Vector3) => {
  const step = row.key(1).x - row.key(0).x;
  return Math.max(0, Math.min(row.whites - 1, Math.round((at.x - row.key(0).x) / step)));
};

const [v1, v2] = [new Vector3(), new Vector3()];
