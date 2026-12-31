import { Group, Vector3 } from "three";
import { type Drums, type Hit, stick, TIP } from "../../instruments/drums";
import type { Lacquer } from "../../instruments/paint";
import type { Body } from "../body";
import { FINGERS, Hands, newHold, type Side } from "../hands";
import type { Bend, Motion, Over } from "../motion";
import { ease, type Music, pulse } from "./music";
import { turned } from "./worn";

/** One hit of a stick or of the kick, at its beat. */
export interface Strike {
  beat: number;
  what: Hit;
  by: Side | "foot";
  much?: number;
}
type Spot = Drums["spots"][keyof Drums["spots"]];
const DEG = Math.PI / 180;
/** The stick lies a little down when it lands, so its tip meets the skin first. */
const LAND = 9;
/** Hips over the seat, in metres. */
const SIT = 0.1;

/** Sitting at the drums. The sticks fall exactly where and when the song says, and the shoes are on the pedals. */
export class PlayDrums implements Over {
  readonly group = new Group();
  readonly seat: number;
  #body: Body;
  #motion: Motion;
  #hands: Hands;
  #music: Music;
  #it: Drums;
  #song: readonly Strike[];
  #sticks: Record<Side, Group>;
  #holds = { Left: newHold(), Right: newHold() };
  #last = -Infinity;

  /** The body sits behind the drums: put it `it.behind` metres from their middle, times how tall it is. */
  constructor(
    { body, motion, tall }: { body: Body; motion: Motion; tall: number },
    it: Drums,
    song: readonly Strike[],
    music: Music,
    lacquer: Lacquer,
  ) {
    this.#body = body;
    this.#motion = motion;
    this.#music = music;
    this.#it = it;
    this.#song = song;
    this.#hands = new Hands(body, tall);
    this.seat = it.seat + SIT;
    this.#sticks = { Left: stick(lacquer), Right: stick(lacquer) };
    this.group.position.copy(body.group.position);
    this.group.rotation.copy(body.group.rotation);
    this.group.scale.setScalar(tall);
    it.group.position.z = -it.behind;
    this.group.add(it.group, this.#sticks.Left, this.#sticks.Right);
    this.group.updateMatrixWorld(true);
    motion.over = this;
  }

  pose(bend: Bend, dt: number) {
    const { beat, much, end, calm, step } = this.#music;
    const { bang = 0, clap = 0 } = step ?? {};
    const k = (calm ? 0.2 : 1) * much * (1 + 0.9 * bang);
    const down = pulse(beat) * k;
    const side = Math.sin((beat * Math.PI) / 2) * k;
    bend("Hips", 2, 0, side);
    bend("Spine", 5 + 2 * down - 7 * end, 4 * side, 0);
    bend("Spine1", 5 + 2 * down - 5 * end, 4 * side, 0);
    bend("Spine2", 3 + down - 4 * end, 3 * side, 0);
    bend("Neck", 5 * down - 6 - 2 * end, -4 * side, 0);
    bend("Head", 8 * down - 8 - 2 * end, -6 * side, 3 * side);
    this.#motion.mood.smile = Math.max(this.#motion.mood.smile, 0.6 * much + 0.4 * end);
    // Every hit whose time has come moves its drum.
    if (beat < this.#last) this.#last = beat - dt;
    for (const s of this.#song)
      if (s.beat > this.#last && s.beat <= beat && much > 0.3 && (clap < 0.3 || s.by === "foot"))
        this.#it.strike(s.what, s.much ?? 1);
    this.#last = beat;
    this.#it.step(dt);
  }

  hold() {
    const { beat, much } = this.#music;
    for (const side of ["Left", "Right"] as const) {
      this.#shoe(side);
      const mine = this.#song.filter((s) => s.by === side);
      const next = mine.find((s) => s.beat >= beat) ?? mine.at(-1);
      const last = mine.filter((s) => s.beat < beat).at(-1) ?? next;
      if (!next || !last) continue;
      const wide = next.beat - last.beat;
      const x = wide > 0 ? Math.min(1, Math.max(0, (beat - last.beat) / wide)) : next.beat > beat ? 0 : 1;
      // It bounces off at once, waits high, and falls fast. Slow notes are lifted higher.
      const high = Math.min(1, 0.42 + 0.4 * (wide || 1)) * (next.much ?? 1);
      const beats = (beat - last.beat) / Math.max(0.5, wide || 1);
      let lift = high * ease(0, 0.42, x) * (1 - ease(0.66, 1, x) ** 1.6);
      if (last === next)
        lift =
          beat > last.beat ? 0.5 * ease(0, 0.8, beats) : 0.7 * (1 - ease(-0.5, 0, beat - next.beat) ** 1.6);
      lift = lift * much + 0.35 * (1 - much);
      this.#hit(
        side,
        this.#it.spots[last.what as keyof Drums["spots"]],
        this.#it.spots[next.what as keyof Drums["spots"]],
        ease(0.1, 0.85, x),
        lift,
      );
    }
  }

  #hit(side: Side, a: Spot, b: Spot, x: number, lift: number) {
    const w = side === "Left" ? 1 : -1;
    const at = v1.copy(a.at).lerp(b.at, x);
    if (a !== b) at.y += 0.09 * Math.sin(x * Math.PI);
    // Two sticks on one skin fall beside each other.
    at.x += 0.022 * w;
    at.z += this.#it.group.position.z;
    // The stick points from the elbow to the drum.
    const flat = v2.set(at.x - 0.16 * w, 0, at.z + 0.06).normalize();
    const up = LAND * -DEG + lift * 58 * DEG;
    const dir = v3.copy(flat).multiplyScalar(Math.cos(up)).setY(Math.sin(up));
    const land = v4
      .copy(flat)
      .multiplyScalar(Math.cos(LAND * DEG))
      .setY(-Math.sin(LAND * DEG));
    const hand = at.addScaledVector(land, -TIP);
    hand.y += 0.13 * lift;
    hand.addScaledVector(flat, -0.03 * lift);
    // Both sticks above the head, one against the other on every beat.
    const clap = this.#music.step?.clap ?? 0;
    if (clap > 0) {
      const open = 1 - pulse(this.#music.beat, 0.25);
      hand.lerp(v4.set((0.2 + 0.06 * open) * w, this.#body.at("Head").y - 0.02, 0.2), clap);
      dir.lerp(v4.set((-0.62 + 0.5 * open) * w, 0.8, 0.12), clap).normalize();
      flat.lerp(v4.set(0, 0, 1), clap).normalize();
    }
    const s = this.#sticks[side];
    s.position.copy(hand);
    s.quaternion.setFromUnitVectors(v4.set(0, 0, 1), dir);
    const h = this.#holds[side];
    this.group.localToWorld(h.at.copy(hand));
    // The fist: palm down, and the stick goes out of it past the thumb.
    const thumb = v4.crossVectors(yUp, flat).multiplyScalar(-w);
    const open = 32 * DEG;
    h.along.copy(dir).multiplyScalar(Math.cos(open)).addScaledVector(thumb, -Math.sin(open));
    h.palm.copy(yUp).negate().addScaledVector(flat, Math.sin(up)).addScaledVector(thumb, 0.25);
    turned(this.#body, h.along);
    turned(this.#body, h.palm);
    h.from = [0.08, 0.008, 0.024];
    turned(this.#body, h.elbow.set(0.9 * w, -0.55, -0.35));
    this.#hands.hold(side, h);
    FINGERS.forEach((f, i) => {
      this.#hands.bend(side, f, [50 + i * 5, 74, 46]);
    });
    this.#hands.lay(side, [0.66, 0.42, 0.62], [0.9, -0.16, 0.4]);
  }

  #shoe(side: Side) {
    const w = side === "Left" ? 1 : -1;
    const { beat, much } = this.#music;
    const [x, y, z] = this.#it.shoes[side];
    let press = 0;
    if (side === "Left") {
      for (const s of this.#song)
        if (s.by === "foot")
          press = Math.max(press, ease(s.beat - 0.2, s.beat, beat) * (1 - ease(s.beat, s.beat + 0.3, beat)));
    } else press = pulse(beat, 0.15);
    press *= much;
    const heel = 20 * (1 - press) * (side === "Left" ? 1 : 0.6);
    const ankle = this.#body.at(`${side}Foot`).y;
    const at = v1.set(
      x,
      y - 0.012 + ankle + Math.sin(heel * DEG) * 0.12,
      z + this.#it.group.position.z - 0.1,
    );
    const toes = v2.set(0.12 * w, -Math.sin((heel - 7) * DEG), 1).normalize();
    this.group.localToWorld(at);
    turned(this.#body, toes);
    this.#hands.foot(side, at, toes, turned(this.#body, v3.set(0.5 * w, 0.75, 0.6)));
  }

  dispose() {
    this.#motion.over = null;
  }
}
const yUp = new Vector3(0, 1, 0);
const [v1, v2, v3, v4] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
