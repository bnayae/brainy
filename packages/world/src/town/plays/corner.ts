import * as T from "three";
import type { Craft } from "./craft";
import { STAND } from "./crate";
import { joined, thing } from "./inked";
import { made, metals } from "./metal";
import { Monkey } from "./monkey";
import { type Goods, Van } from "./van";

// The van with the oranges and the watermelons, and beside its box: a barrel with a round board on it, and a small monkey that sits on two old boxes and
// waits for something. What whoever plays cuts or squeezes lies here.

/** Where the barrel stands, as the stand sees it, and how high what lies on its board is. */
export const BARREL = [2.03, 3.98] as const;
export const ON = 0.94;
/** Where whoever plays stands, and which way one looks to the barrel. */
export const SPOT = [1.4, 3.78] as const;
export const TO = Math.atan2(BARREL[0] - SPOT[0], BARREL[1] - SPOT[1]);
const SEAT = [2.66, 0.86, 3.4] as const;
const TURN = -0.5;
const BOARD = 0.47;
/** The oranges shine on it. */
const BLUE = "#28566e";
/** Its box is higher than the others, so it stands further behind it. */
const BACK = 0.75;

const barrel = () => {
  const side = [0.27, 0.315, 0.335, 0.34, 0.335, 0.315, 0.27];
  const high = ON - 0.04;
  const at = (i: number) => (i / (side.length - 1)) * high;
  const round = new T.LatheGeometry(
    side.map((r, i) => new T.Vector2(r, at(i))),
    26,
  );
  return joined([
    made("wood", round, [0, 0, 0], [0, 0, 0], "#c08a62"),
    ...[0.09, 0.29, 0.71, 0.91].map((k) => {
      const r = 0.27 + 0.07 * Math.sin(Math.PI * k) + 0.004;
      return made("steel", new T.CylinderGeometry(r, r, 0.045, 26, 1, true), [0, k * high, 0]);
    }),
    made("wood", new T.CylinderGeometry(BOARD, BOARD, 0.04, 36), [0, ON - 0.02, 0], [0, 0, 0], "#f0d2b4"),
    made(
      "wood",
      new T.TorusGeometry(BOARD - 0.004, 0.02, 6, 36),
      [0, ON - 0.02, 0],
      [Math.PI / 2, 0, 0],
      "#c99a72",
    ),
  ]);
};
/** Two boxes of slats, one on the other and a little askew. */
const boxes = () => {
  const one = (y: number, turn: number, w: number, h: number, tone: string) => {
    const parts: T.BufferGeometry[] = [];
    const slat = (a: number, b: number, c: number, x: number, v: number, z: number, t = tone) =>
      parts.push(made("wood", new T.BoxGeometry(a, b, c), [x, v, z], [0, 0, 0], t));
    for (const e of [-1, 1]) {
      for (const f of [-1, 1]) slat(0.05, h, 0.05, e * (w / 2 - 0.03), h / 2, f * (w / 2 - 0.03), "#8f6a4e");
      for (let i = 0; i < 3; i++) {
        const v = h * (0.17 + 0.33 * i);
        slat(w, h * 0.25, 0.025, 0, v, e * (w / 2));
        slat(0.025, h * 0.25, w, e * (w / 2), v, 0);
      }
    }
    slat(w, 0.03, w, 0, h - 0.015, 0);
    return parts.map((p) => p.rotateY(turn).translate(0, y, 0));
  };
  return joined([...one(0, 0.12, 0.62, 0.44, "#a87a58"), ...one(0.44, -0.16, 0.54, 0.42, "#c99472")]);
};

export class Corner {
  readonly monkey: Monkey;
  readonly #craft: Craft;
  readonly #van: Van;
  constructor(craft: Craft, calm: boolean, goods: readonly Goods[]) {
    this.#craft = craft;
    craft.bounds = STAND;
    this.#van = new Van(craft, calm, BLUE, goods, { back: BACK });
    const map = metals(craft);
    craft.add(thing(craft, barrel(), { map, line: 0.0013 }), BARREL[0], 0, BARREL[1]);
    const seat = thing(craft, boxes(), { map, line: 0.0012 });
    seat.rotation.y = TURN;
    craft.add(seat, SEAT[0], 0, SEAT[2]);
    craft.solid(...BARREL, 0.6, 0.6);
    craft.solid(SEAT[0], SEAT[2], 0.6, 0.6);
    this.monkey = new Monkey(craft, calm);
    // Under the board of the barrel a foot that hangs down looks as if it were nobody's.
    this.monkey.hangs = false;
    const { group } = this.monkey;
    craft.add(group, SEAT[0] - 0.1, SEAT[1], SEAT[2] + 0.17);
    group.rotation.y = TURN;
    group.scale.setScalar(1.02);
  }
  /** `me`: where whoever plays is, as the stand sees it. */
  step(
    dt: number,
    cam: T.Camera,
    me: readonly [x: number, z: number] | null,
    near: readonly [x: number, z: number] | null = me,
  ) {
    this.#craft.step(dt, cam, !!me);
    this.#van.step(dt, near);
    this.monkey.step(dt, me ? Math.max(-1, Math.min(1, (me[0] - SEAT[0]) / 3)) : 0);
  }
  dispose() {
    this.#craft.dispose();
  }
  /** What the monkey sees there, as the stand sees it. */
  out(x: number, y: number, z: number): T.Vector3 {
    const { group: g } = this.monkey;
    return new T.Vector3(x, y, z).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position);
  }
  /** And the other way. */
  in(at: T.Vector3): T.Vector3 {
    const { group: g } = this.monkey;
    return at.clone().sub(g.position).applyQuaternion(g.quaternion.clone().invert()).divideScalar(g.scale.x);
  }
  /** Which way it looks. */
  get turn() {
    return TURN;
  }
  /** Something that lies flat leans by so much towards whoever looks, who sees then what is in it. */
  static shows(much: number): T.Quaternion {
    return new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.cos(LOOKS), 0, -Math.sin(LOOKS)), much);
  }
  /** Both of them in the picture. */
  shot(upright: boolean, near = 0): [Point, Point, number] {
    return upright
      ? [[3.55, 2.45, 8.6 - near], [2.06, 1.38, 3.75], 42]
      : [[3.3, 1.9, 7.4 - near], [1.95, 1.4, 3.75], 31];
  }
}
type Point = readonly [x: number, y: number, z: number];
/** From which side one looks, as an angle of the stand. */
const LOOKS = 0.34;
