import * as T from "three";
import { Bench, type ByHand, between, board, type Does, ease, type Lies, lies, pops, turned } from "./bench";
import type { Craft } from "./craft";
import { apple, appleHalf, blush, face, starred } from "./fruits";
import { Crowd, type Paint, thing } from "./inked";
import { blade } from "./metal";

// One apple is taken and cut across its middle, and there is a star in it: five seeds, each in its own small room. Half of
// it goes to the monkey, and half of it goes along.

const WIDE = 0.34;
const MID = WIDE / 2 + 0.03;
const FLIES = 0.6;
const DOWN = 0.13;
const OPENS = 0.55;
const SHARES = 3.2;
const WET = ["#fff3cf", "#f6dfa0", "#ffffff"] as const;
const YAW = 0.5;
/** It lies on its side, so that the blade goes across it. */
const SIDE = lies([0, MID, 0], turned(0, YAW, -Math.PI / 2));
const CUT: readonly [Lies, Lies] = [
  lies([-0.004, MID, 0], turned(0, YAW, -Math.PI / 2)),
  lies([0.004, MID, 0], turned(0, YAW, Math.PI / 2)),
];
const HALVES: readonly [Lies, Lies] = [
  lies([-0.21, MID, 0.06], turned(0.72, 0.1, -0.06)),
  lies([0.21, MID, 0.06], turned(0.72, -0.1, 0.06)),
];
const REST = lies([0.04, 0.045, -0.3], turned(-Math.PI / 2, 0.05));

export class Star implements ByHand {
  readonly #b: Bench;
  readonly #whole: Crowd;
  readonly #peel: Crowd;
  readonly #face: Crowd;
  readonly #knife: T.Group;
  readonly #glows: readonly T.Sprite[];
  #from: Lies = lies([0, 0, 0]);
  #wide = WIDE;
  #got = false;
  #hit = false;
  /** Where the monkey holds its hand, as this stand sees it. */
  friend = new T.Vector3(1.2, 2.6, 1);

  constructor(craft: Craft, at: readonly [x: number, z: number], calm: boolean) {
    const b = new Bench(craft, at, calm);
    this.#b = b;
    const part = (shape: T.BufferGeometry, paint: Paint = {}) => thing(craft, shape, paint);
    b.group.add(part(board(0.44, [0, 0.015, 0]).scale(1, 1, 0.74), { map: b.map, line: 0.0012 }));
    const skin = { shine: 0.9, map: blush(craft), line: 0.0012 };
    this.#whole = new Crowd(craft, apple(32), 1, skin);
    this.#peel = new Crowd(craft, appleHalf(), 2, skin);
    this.#face = new Crowd(craft, face(), 2, { matte: true, map: starred(craft), line: 0 });
    this.#knife = part(blade(0.36, 0.07), { map: b.map, shine: 0.35, line: 0.0011 });
    // The star is seen at once: a soft light lies around each of them.
    this.#glows = [0, 1].map(() => b.light.clone());
    b.group.add(this.#whole.group, this.#peel.group, this.#face.group, this.#knife, ...this.#glows);
    this.stop();
  }
  get does(): Does | null {
    const { now } = this.#b;
    if (now === "take" || now === "flies") return "take";
    if (now === "cut" || now === "cuts") return "cut";
    return now === "share" || now === "shares" ? "share" : null;
  }
  get waits() {
    return ["take", "cut", "share"].includes(this.#b.now);
  }
  get got() {
    return this.#got;
  }
  get under() {
    return this.#b.now === "cut" ? { at: SIDE.at.clone().add(this.#b.group.position), wide: WIDE } : null;
  }
  get took() {
    return !["", "take"].includes(this.#b.now);
  }
  get over() {
    return this.#b.now === "gone";
  }
  /** How far the half is on its way to the monkey, from 0 to 1. */
  get gives() {
    const { now } = this.#b;
    return now === "gone" ? 1 : now === "shares" ? this.#b.part(0.1, 0.7) : 0;
  }
  shot(upright: boolean): ReturnType<Bench["shot"]> {
    // One looks up to see who gets the other half.
    if (this.#b.now === "shares") {
      const { x, y, z } = this.friend;
      return upright
        ? [[x + 0.7, y + 0.75, z + 4.6], [x + 0.05, y - 0.5, z], 46]
        : [[x + 1, y + 0.5, z + 4.2], [x + 0.3, y - 0.1, z], 34];
    }
    return this.#b.shot(upright, 0.1);
  }
  stop() {
    this.#b.stop();
    this.#got = this.#hit = false;
    this.#pose();
  }
  start(at: T.Vector3, wide: number) {
    this.stop();
    this.#from = { at: this.#b.in(at), turn: turned(0.9) };
    this.#wide = wide;
    this.#b.go("take");
  }
  press() {
    const next = { take: "flies", cut: "cuts", share: "shares" }[this.#b.now];
    if (next) this.#b.go(next);
  }
  step(dt: number, _cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null) {
    const b = this.#b;
    b.step(dt);
    if (!b.now) return;
    const { now } = b;
    if (now === "cuts" && !this.#hit && b.t >= DOWN) {
      this.#hit = true;
      b.flash([0, MID + 0.05, 0.22], 0.95);
      b.spurt([0, MID + 0.08, 0], 9, 1.05, 0.014, WET);
    }
    if (now === "flies") b.over(FLIES + 0.15) && b.go("cut");
    else if (now === "cuts") b.over(DOWN + OPENS + 0.5) && b.go("share");
    else if (now === "shares") {
      if (b.t > 0.15) this.#got = true;
      b.over(SHARES) && b.go("gone");
    }
    this.#pose(me);
  }
  #pose(me: readonly [x: number, z: number] | null = null) {
    const b = this.#b;
    const { now } = b;
    const open = (now === "cuts" && b.t >= DOWN) || now === "share" || now === "shares";
    const whole = now === "flies" || now === "cut" || (now === "cuts" && !open);
    if (whole) {
      const k = now === "flies" ? ease(b.part(0, FLIES)) : 1;
      const size = this.#wide + (WIDE - this.#wide) * k;
      const land = now === "flies" ? Math.sin(Math.PI * b.part(FLIES, 0.15)) * 0.07 : 0;
      this.#whole.set(0, between(this.#from, SIDE, k, 0.4, [size, size * (1 - land), size]));
    }
    this.#whole.done(whole ? 1 : 0);
    let n = 0;
    if (open)
      for (const i of [0, 1] as const) {
        const k = now === "cuts" ? pops(b.part(DOWN, OPENS * 0.8)) : 1;
        let m = between(CUT[i], HALVES[i], k, 0.03, WIDE);
        if (now === "shares") {
          // The one at the side of the monkey goes up to it, and the other one goes along.
          const goes = ease(b.part(i ? 0.1 : 0.45, 0.7));
          if (goes >= 1) continue;
          const to = i ? this.friend.clone().sub(b.group.position) : b.bag(me);
          m = between(
            HALVES[i],
            { at: to, turn: turned(0.5, 0.4) },
            goes,
            i ? 0.35 : 0.2,
            WIDE * (1 - goes * (i ? 0.3 : 0.8)),
          );
        }
        this.#peel.set(n, m);
        this.#face.set(n++, m);
      }
    this.#peel.done(n);
    this.#face.done(n);
    const shines =
      now === "cuts"
        ? b.part(DOWN + 0.15, 0.4)
        : now === "share"
          ? 1
          : now === "shares"
            ? 1 - b.part(0, 0.2)
            : 0;
    this.#glows.forEach((g, i) => {
      g.visible = shines > 0.01;
      const { at } = HALVES[i as 0 | 1];
      g.position.set(at.x, at.y + 0.05, at.z + 0.05);
      g.scale.setScalar(0.62 + (b.calm ? 0 : 0.04 * Math.sin(b.t * 3 + i)));
      g.material.opacity = 0.34 * shines;
    });
    this.#blade(now);
    b.shades([
      [0, 0, 0.92, 0],
      ...(now === "flies" ? [[0, 0, WIDE * 0.9, 0.03, 0.4 * (1 - b.part(0, FLIES))] as const] : []),
      ...(whole && now !== "flies" ? [[0, 0, WIDE * 0.9, 0.03] as const] : []),
      ...(open && now !== "shares" ? HALVES.map(({ at }) => [at.x, at.z, WIDE * 0.9, 0.03] as const) : []),
    ]);
  }
  #blade(now: string) {
    const b = this.#b;
    const sways = b.calm ? 0 : Math.sin(b.t * 2.2) * 0.015;
    const turn = turned(0, YAW - Math.PI / 2, -0.3);
    const over = lies([0.11, MID + 0.27 + sways, 0.22], turn);
    const low = lies([0.08, 0.07, 0.15], turned(0, YAW - Math.PI / 2, 0.02));
    let m: T.Matrix4;
    if (now === "flies") m = between(REST, over, ease(b.part(FLIES * 0.6, 0.3)), 0.1);
    else if (now === "cut") m = between(over, low, 0);
    else if (now === "cuts")
      m =
        b.t < DOWN + 0.1
          ? between(over, low, ease(b.part(0, DOWN)))
          : between(low, REST, ease(b.part(DOWN + 0.1, 0.4)), 0.14);
    else m = between(REST, REST, 0);
    m.decompose(this.#knife.position, this.#knife.quaternion, this.#knife.scale);
  }
}
