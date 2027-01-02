import * as T from "three";
import type { Craft } from "./craft";
import { appleHalf, blush, face, hose, starred } from "./fruits";
import { joined, type Paint, thing, toned } from "./inked";

// A small capuchin that sits on the edge of an awning: a dark cap, a pale face and shoulders, and a long tail. Its head and
// its arms move, and everything else is one piece.

type At = readonly [x: number, y: number, z: number];
const FUR = "#6e4a33";
const DARK = "#38251d";
const PALE = "#e6c9a0";
const SKIN = "#c99a78";

const egg = (size: At, color: string, at: At, turn: At = [0, 0, 0], n = 18) =>
  toned(
    new T.SphereGeometry(1, n, Math.round(n * 0.7))
      .scale(...size)
      .rotateX(turn[0])
      .rotateY(turn[1])
      .rotateZ(turn[2])
      .translate(...at),
    color,
  );
/** Short hair in thin strokes. It is light, because the colour of each part is multiplied with it. */
function hair(craft: Craft): T.Texture {
  const W = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = W;
  const c = canvas.getContext("2d");
  if (c) {
    c.fillStyle = "#f3ece6";
    c.fillRect(0, 0, W, W);
    c.lineCap = "round";
    for (let i = 0; i < 420; i++) {
      const [x, y] = [(i * 47.3) % W, (i * 29.9 + 9 * Math.sin(i)) % W];
      c.strokeStyle = i % 3 ? "rgb(70 40 40 / 0.26)" : "rgb(255 250 236 / 0.75)";
      c.lineWidth = 0.9 + Math.abs(Math.sin(i * 1.7));
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 2.2 * Math.sin(i * 2.3), y + 7 + 4 * Math.sin(i));
      c.stroke();
    }
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.NoColorSpace;
  return map;
}
const body = () =>
  joined([
    egg([0.2, 0.25, 0.17], FUR, [0, 0.24, -0.02], [0.12, 0, 0]),
    egg([0.185, 0.17, 0.15], FUR, [0, 0.45, 0], [0.1, 0, 0]),
    // The pale chest and shoulders.
    egg([0.17, 0.13, 0.135], PALE, [0, 0.48, 0.035]),
    egg([0.13, 0.19, 0.1], "#b98d66", [0, 0.25, 0.085], [0.1, 0, 0]),
    ...[-1, 1].flatMap((e) => [
      // It sits on the edge, and its legs hang down.
      hose(
        [
          [e * 0.1, 0.1, 0],
          [e * 0.16, 0.12, 0.17],
          [e * 0.17, 0.02, 0.27],
          [e * 0.155, -0.16, 0.25],
        ],
        0.058,
        FUR,
        16,
      ),
      egg([0.046, 0.032, 0.088], DARK, [e * 0.155, -0.2, 0.295], [0.35, 0, 0], 12),
    ]),
    hose(
      [
        [0.02, 0.06, -0.14],
        [-0.2, 0.02, -0.2],
        [-0.42, 0.04, -0.08],
        [-0.52, -0.1, 0.1],
        [-0.5, -0.34, 0.17],
        [-0.38, -0.42, 0.16],
        [-0.33, -0.31, 0.15],
        [-0.4, -0.26, 0.15],
      ],
      0.034,
      DARK,
      44,
    ),
  ]);
const head = () =>
  joined([
    egg([0.172, 0.165, 0.16], FUR, [0, 0.08, 0]),
    // The cap comes to a point over the brow.
    egg([0.158, 0.125, 0.15], DARK, [0, 0.145, -0.012], [-0.15, 0, 0]),
    egg([0.05, 0.05, 0.03], DARK, [0, 0.16, 0.128], [0, 0, Math.PI / 4], 10),
    ...[-1, 1].flatMap((e) => [
      egg([0.03, 0.05, 0.045], FUR, [e * 0.176, 0.08, -0.01], [0, e * 0.4, 0], 12),
      egg([0.018, 0.034, 0.03], SKIN, [e * 0.194, 0.078, 0.008], [0, e * 0.4, 0], 10),
      egg([0.078, 0.085, 0.05], PALE, [e * 0.066, 0.085, 0.118], [0, e * 0.35, 0], 14),
      // Eyes that are open, with a light in each.
      egg([0.029, 0.031, 0.016], "#4a2a14", [e * 0.06, 0.088, 0.161], [0, e * 0.25, 0], 12),
      egg([0.016, 0.018, 0.01], "#120a08", [e * 0.059, 0.088, 0.172], [0, e * 0.25, 0], 10),
      egg([0.0065, 0.0065, 0.005], "#ffffff", [e * 0.059 + 0.009, 0.099, 0.181], [0, 0, 0], 8),
      hose(
        [
          [e * 0.022, 0.126, 0.166],
          [e * 0.06, 0.137, 0.163],
          [e * 0.1, 0.12, 0.145],
        ],
        0.0075,
        DARK,
        6,
      ),
    ]),
    egg([0.066, 0.05, 0.056], SKIN, [0, 0.008, 0.143], [0.15, 0, 0], 16),
    egg([0.03, 0.018, 0.018], "#5b3a30", [0, 0.041, 0.186], [0, 0, 0], 12),
    hose(
      [
        [-0.038, -0.002, 0.185],
        [-0.012, -0.014, 0.198],
        [0.014, -0.013, 0.198],
        [0.042, 0.006, 0.182],
      ],
      0.0048,
      "#3a1f1a",
      10,
    ),
  ]);
/** From the shoulder down to the hand, with the elbow bent a little to the front. */
const ARM = [
  [0, 0, 0],
  [0.045, -0.13, 0.015],
  [0.05, -0.24, 0.075],
  [0.03, -0.31, 0.18],
] as const;
const HAND = [0.026, -0.325, 0.215] as const;
const arm = (e: number) =>
  joined([
    hose(
      ARM.map(([x, y, z]) => [e * x, y, z] as const),
      0.042,
      FUR,
      16,
    ),
    egg([0.066, 0.06, 0.062], PALE, [e * 0.005, -0.02, 0.005], [0, 0, 0], 12),
    egg([0.034, 0.026, 0.042], DARK, [e * HAND[0], HAND[1], HAND[2]], [0.3, 0, 0], 12),
    ...[-1, 0, 1].map((i) =>
      egg(
        [0.0095, 0.0095, 0.03],
        DARK,
        [e * HAND[0] + i * 0.019, HAND[1] - 0.008, HAND[2] + 0.046],
        [0.5, i * 0.2, 0],
        8,
      ),
    ),
  ]);

/** What it is doing: it looks around, takes apples up into its basket, or eats the half that one gave it. */
export type Mood = "sits" | "takes" | "waits" | "eats";

/** What it does with its hands for now: where each of them is, as the monkey sees it, and how it holds its head. */
export interface Plays {
  left: T.Vector3;
  right: T.Vector3;
  /** Down, to its left, and to a side. */
  nod: number;
  side: number;
  tilt: number;
  /** How far it leans to the front. */
  lean?: number;
}
const SHOULDER = [0.165, 0.5, 0.02] as const;
const LONG = Math.hypot(...HAND);

export class Monkey {
  readonly group = new T.Group();
  readonly #calm: boolean;
  readonly #head: T.Group;
  readonly #arms: readonly T.Group[];
  readonly #half: T.Group;
  #time = 0;
  #mood: Mood = "sits";
  /** How far each part is turned, on its way to what it does. */
  #now = { nod: 0, look: 0, tilt: 0, left: 0, right: 0, out: 0 };

  /** As long as this is there its hands go where it says. */
  plays: Plays | null = null;
  readonly #aims = [0, 1].map(() => ({ turn: new T.Quaternion(), size: 1 }));
  #aimed = 0;
  #leans = 0;

  constructor(craft: Craft, calm: boolean) {
    this.#calm = calm;
    this.group.rotation.order = "YXZ";
    const fur: Paint = { map: hair(craft), line: 0.0011 };
    this.#head = thing(craft, head(), fur);
    this.#head.position.set(0, 0.6, 0.045);
    this.#arms = [-1, 1].map((e) => {
      const a = thing(craft, arm(e), fur);
      a.position.set(e * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
      return a;
    });
    this.#half = new T.Group();
    this.#half.add(
      thing(craft, appleHalf(), { map: blush(craft), shine: 0.9, line: 0.001 }),
      thing(craft, face(), { map: starred(craft), matte: true, line: 0 }),
    );
    this.#half.scale.setScalar(0.17);
    this.#half.position.set(HAND[0], HAND[1] + 0.02, HAND[2] + 0.07);
    this.#half.rotation.set(2.3, 0, 0);
    this.#half.visible = false;
    this.#arms[1]?.add(this.#half);
    this.group.add(thing(craft, body(), fur), this.#head, ...this.#arms);
  }
  /** Where it holds its right hand when it waits for something, as what it sits on sees it. */
  get hand() {
    return new T.Vector3(0.2, 0.52, 0.34).multiplyScalar(this.group.scale.x).add(this.group.position);
  }
  /** Its mouth, and what hangs on its head goes with it. */
  mouth(to = new T.Vector3()) {
    return to.set(0, 0.005, 0.2).applyQuaternion(this.#head.quaternion).add(this.#head.position);
  }
  /** And its left hand, wherever that is now. */
  get palm() {
    const a = this.#arms[0] as T.Object3D;
    return new T.Vector3(-HAND[0], HAND[1], HAND[2])
      .multiplyScalar(a.scale.x)
      .applyQuaternion(a.quaternion)
      .add(a.position);
  }
  /** Turns an arm from its shoulder to where its hand should be. It gets a little longer or shorter for it. */
  #aim(i: 0 | 1, to: T.Vector3) {
    const e = i ? 1 : -1;
    const way = new T.Vector3(to.x - e * SHOULDER[0], to.y - SHOULDER[1], to.z - SHOULDER[2]);
    const aim = this.#aims[i];
    if (!aim) return;
    aim.size = Math.min(1.25, Math.max(0.72, way.length() / LONG));
    aim.turn.setFromUnitVectors(
      new T.Vector3(e * HAND[0], HAND[1], HAND[2]).divideScalar(LONG),
      way.normalize(),
    );
  }
  do(mood: Mood) {
    if (mood === this.#mood) return;
    this.#mood = mood;
    this.#time = 0;
  }
  /** `look`: to which side whoever plays is, from -1 to 1. */
  step(dt: number, look: number) {
    this.#time += dt;
    const t = this.#time;
    const live = this.#calm ? 0 : 1;
    const mood = this.#mood;
    const takes = mood === "takes" ? Math.sin(t * 13) : 0;
    const bites = mood === "eats" ? Math.max(0, Math.sin(t * 5.2)) : 0;
    // Now and then it looks somewhere else.
    const away = live * (Math.sin(t * 0.7) > 0.82 ? 0.7 : 0);
    const to = {
      nod: mood === "takes" ? 0.5 : mood === "eats" ? 0.22 + bites * 0.1 : 0.2,
      look: mood === "takes" ? 0.25 : look * 0.55 + away,
      tilt: live * (mood === "sits" ? Math.sin(t * 0.9) * 0.09 : 0) + (mood === "waits" ? 0.16 : 0),
      left: mood === "takes" ? -0.9 - takes * 0.45 : -0.1 + live * Math.sin(t * 1.3) * 0.04,
      right:
        mood === "waits"
          ? -1.35
          : mood === "eats"
            ? -0.84 - bites * 0.08
            : mood === "takes"
              ? -0.9 + takes * 0.45
              : -0.05,
      out: mood === "eats" ? -0.42 : 0,
    };
    const { plays } = this;
    if (plays) {
      to.nod = plays.nod;
      to.look = plays.side;
      to.tilt = plays.tilt;
      this.#aim(0, plays.left);
      this.#aim(1, plays.right);
    }
    this.#aimed += ((plays ? 1 : 0) - this.#aimed) * (this.#calm ? 1 : 1 - Math.exp(-dt * 11));
    const k = this.#calm ? 1 : 1 - Math.exp(-dt * (mood === "takes" ? 22 : 8));
    for (const key of Object.keys(to) as (keyof typeof to)[])
      this.#now[key] += (to[key] - this.#now[key]) * k;
    const { nod, look: side, tilt, left, right, out } = this.#now;
    this.#head.rotation.set(nod, side, tilt, "YXZ");
    this.#arms[0]?.rotation.set(left, 0, 0);
    this.#arms[1]?.rotation.set(right, out, 0, "YXZ");
    this.#arms.forEach((a, i) => {
      const { turn, size } = this.#aims[i] as { turn: T.Quaternion; size: number };
      a.quaternion.slerp(turn, this.#aimed);
      a.scale.setScalar(1 + (size - 1) * this.#aimed);
    });
    this.#half.visible = mood === "eats";
    this.#leans += ((plays?.lean ?? 0) - this.#leans) * (this.#calm ? 1 : 1 - Math.exp(-dt * 9));
    this.group.rotation.x = live * Math.sin(t * 1.9) * 0.012 + this.#leans;
  }
}
