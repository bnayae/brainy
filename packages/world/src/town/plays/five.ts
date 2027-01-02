import * as T from "three";
import { type Corner, SPOT } from "./corner";
import type { Craft } from "./craft";
import { Feat, mix, type Troupe } from "./feat";
import type { Point } from "./steps";

// A small one: the monkey holds up its hand, and whoever plays gives it five.

/** Straight to the monkey. */
const FACES = 1.72;
const HITS = 0.3;
const KEEPS = 1.5;
/** Where both hands meet, and where the other one waits, as whoever plays sees it. */
const MEET: Point = [-0.1, 1.34, 0.53];
const BACK: Point = [-0.34, 1.34, 0.1];
const DOWN: Point = [-0.3, 1.12, 0.3];
const SPARKS = ["#ffe9a8", "#ffd35c", "#fff6dc"] as const;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export class Five extends Feat {
  readonly feat = "five";
  readonly spot = SPOT;
  readonly near = new T.Vector3(SPOT[0], 0.85, 3.1);
  protected override readonly first = "ready";
  protected readonly next = { ready: "hits" };
  readonly #corner: Corner;
  #hit = false;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, corner: Corner) {
    super(craft, calm, troupe);
    this.#corner = corner;
    this.pose(0);
  }
  get does() {
    return ["ready", "hits"].includes(this.b.now) && !this.got ? ("five" as const) : null;
  }
  override get took() {
    return false;
  }
  shot(upright: boolean) {
    return this.#corner.shot(upright, 0.4);
  }
  protected goes() {
    const { b } = this;
    if (b.now === "ready") this.#hit = false;
    if (b.now !== "hits") return;
    if (!this.#hit && b.over(HITS)) {
      this.#hit = true;
      const { palm } = this.#corner.monkey;
      const { x, y, z } = this.#corner.out(palm.x, palm.y, palm.z);
      b.light.position.set(x, y, z);
      this.got = true;
      b.spurt([x, y, z], 16, 1.3, 0.013, SPARKS);
    }
    b.over(HITS + KEEPS) && b.go("gone");
  }
  protected pose(_dt: number) {
    const { b, load } = this;
    const { now } = b;
    const c = this.#corner;
    const m = c.monkey;
    if (now !== "ready" && now !== "hits") {
      m.plays = null;
      return;
    }
    this.faces = FACES;
    const meet = this.mine(MEET);
    const swings = now === "hits" ? this.part(0, HITS * 0.45) : 0;
    const hits = now === "hits" ? this.part(HITS * 0.45, HITS * 0.55) : 0;
    const after = now === "hits" ? b.t - HITS : -1;
    // They hold on for a moment, and let go.
    const off = after > 0 ? this.part(HITS + 0.35, 0.4) : 0;
    const waves = b.calm ? 0 : 0.02 * Math.sin(b.t * 4);
    const wait: Point = [-0.24, 1.24 + waves, 0.36];
    // It meets the hand of the monkey, wherever that is.
    const ahead = v(Math.sin(FACES), 0, Math.cos(FACES));
    const { x, y, z } = m.palm;
    const hand = c.out(x, y + 0.05, z).addScaledVector(ahead, 0.02);
    const at = this.mine(mix(wait, BACK, swings))
      .lerp(hand, hits)
      .lerp(this.mine(DOWN), off);
    const much = now === "ready" ? this.part(0.25, 0.4) : 1 - this.part(HITS + 1, 0.4);
    this.has("Right", at, much, 0.05, [0.1, 0, 1], [0.05, 1, 0.1]);
    load.lean = 0.22 * hits * (1 - off);
    load.twist = -10 * swings * (1 - hits) + 12 * hits * (1 - off);
    // A small light where they meet.
    const shines = after > 0 && !b.calm ? 1 - Math.min(1, after / 0.35) : 0;
    b.light.visible = shines > 0;
    b.light.scale.setScalar(0.35 + 0.5 * (1 - shines));
    b.light.material.opacity = 0.9 * shines;
    load.glad = now === "hits" ? 1 : 0.4;
    this.looks(off > 0.5 ? null : hits > 0 ? meet : c.out(0, 0.66, 0.15));
    const its = c.in(meet.clone().addScaledVector(ahead, 0.05 - 0.06 * swings * (1 - hits)));
    // It is the hand that is on the side of whoever plays, and it leans to them.
    const up = now === "ready" ? this.part(0, 0.35) : 1 - off;
    m.plays = {
      left: v(-0.24, 0.62, 0.3).lerp(its, up),
      right: off > 0 ? v(0.3 + 0.14 * off, 0.5 + 0.16 * off, 0.3 - 0.2 * off) : v(0.2, 0.2, 0.3),
      nod: 0.12,
      side: -0.3,
      tilt: 0.1 * hits,
      lean: 0.3 * up,
      face: hits > 0 ? "happy" : "smile",
      grips: { left: 0.05 },
    };
  }
}
