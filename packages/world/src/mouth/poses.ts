import { lerp } from "./math";

/**
 * Where everything in the mouth is for one sound: one row of numbers for each. Lengths are in centimetres, and 0,0,0 is the
 * edge of the upper front teeth. A correction to a position is made here, for everybody who shows a mouth.
 */
export interface Pose {
  /** How far the jaw drops, in radians. */
  jaw: number;
  /** The edges of the lips, where they meet the opening. */
  up: number;
  low: number;
  round: number;
  spread: number;
  /** An actual smile: the corners back and up, the lips thinner, the cheek lifted. */
  smile: number;
  /** How far the lower lip is drawn in, under the upper teeth. The chin below it stays. */
  bite: number;
  /** 1: the way to the nose is closed. */
  velum: number;
  /** The tongue: a groove along it, its sides up, how wide, from where on it is free of the floor, and how thick. */
  groove: number;
  curl: number;
  narrow: number;
  free: number;
  root: number;
  thick: number;
  /** A round tip, such as of a tongue that turns up. */
  blunt: number;
  /** Its upper side from the tip to the root, in the middle: [z, to the back, and y, up]. */
  tongue: readonly (readonly [z: number, y: number])[];
  /** How much of the light at the place of the sound is seen. On the lips it would wash them out. */
  shine: number;
  /** Where it touches, or comes nearest. */
  touch: readonly [x: number, y: number, z: number];
}

/** From the board that the side view is drawn on, a thousand units across and y down, to the mouth. */
const SCALE = 0.0158;
const at = ([x, y]: readonly [number, number]) => [-(x - 250) * SCALE, (528 - y) * SCALE] as const;
type Row = Partial<Omit<Pose, "tongue" | "touch">> & {
  /** On the board: the front teeth end at 250,528, the ridge is near 300,464, and the back wall of the throat near 745. */
  tongue: readonly (readonly [number, number])[];
  touch: readonly [number, number];
};
const row = ({ tongue, touch, ...o }: Row): Pose => {
  const [z, y] = at(touch);
  return {
    jaw: 0.05,
    up: 0.34,
    low: -0.2,
    round: 0,
    spread: 0,
    smile: 0,
    bite: 0,
    velum: 1,
    groove: 0.25,
    curl: 0,
    narrow: 1,
    free: 1.5,
    root: 1.5,
    thick: 1,
    blunt: 0,
    shine: 1,
    ...o,
    tongue: tongue.map(at),
    touch: [0, y, z],
  };
};

// Set beside pictures of real mouths (MRI), all but o, u, down and lie, which are drafts that nobody measured yet.
const sounds = {
  /** Before a word: the lips rest on each other, and the tongue lies. */
  rest: row({
    jaw: 0,
    up: -0.15,
    low: 0.03,
    velum: 0.6,
    tongue: [
      [300, 556],
      [326, 536],
      [380, 518],
      [470, 506],
      [556, 512],
      [628, 546],
      [668, 614],
      [684, 690],
      [684, 760],
    ],
    touch: [330, 540],
  }),
  /** The lips are pressed together, and the tongue already waits for the vowel. */
  p: row({
    jaw: 0.035,
    up: -0.12,
    low: 0.02,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [308, 580],
      [308, 546],
      [336, 512],
      [388, 486],
      [462, 474],
      [550, 478],
      [624, 520],
      [666, 620],
      [684, 740],
    ],
    touch: [205, 536],
  }),
  /** Soft and flat, and the tip lies between the teeth and touches the edge of the upper ones. */
  th: row({
    jaw: 0.034,
    up: 0.18,
    low: -0.08,
    spread: 0.05,
    groove: 0.3,
    narrow: 0.86,
    free: 0.9,
    thick: 0.72,
    tongue: [
      [244, 526],
      [272, 525],
      [322, 526],
      [398, 526],
      [486, 531],
      [566, 549],
      [630, 592],
      [664, 668],
      [676, 760],
    ],
    touch: [250, 530],
  }),
  /** The tip rests low behind the lower teeth, and the blade rises almost to the ridge. */
  s: row({
    jaw: -0.016,
    up: 0.25,
    low: -0.27,
    spread: 0.35,
    groove: 0.95,
    curl: 0.3,
    free: 0.1,
    root: 0.9,
    thick: 0.8,
    tongue: [
      [300, 566],
      [299, 528],
      [314, 492],
      [346, 464],
      [404, 452],
      [486, 462],
      [570, 494],
      [636, 566],
      [674, 740],
    ],
    touch: [318, 462],
  }),
  sh: row({
    jaw: 0.02,
    up: 0.28,
    low: -0.22,
    round: 0.62,
    groove: 0.3,
    curl: 0.5,
    free: 0.2,
    root: 1.1,
    thick: 0.9,
    tongue: [
      [324, 536],
      [325, 500],
      [336, 466],
      [362, 436],
      [418, 420],
      [492, 428],
      [574, 466],
      [640, 546],
      [676, 740],
    ],
    touch: [350, 430],
  }),
  /** The tip is on the ridge. n is the same, and the way to the nose opens. */
  t: row({
    jaw: 0.03,
    up: 0.32,
    low: -0.18,
    curl: 0.4,
    free: 0.7,
    root: 1.3,
    thick: 0.9,
    tongue: [
      [289, 496],
      [298, 468],
      [326, 458],
      [386, 446],
      [462, 440],
      [552, 456],
      [634, 514],
      [682, 620],
      [694, 740],
    ],
    touch: [296, 470],
  }),
  n: row({
    jaw: 0.04,
    up: 0.32,
    low: -0.16,
    velum: 0,
    curl: 0.4,
    free: 0.7,
    root: 1.3,
    thick: 0.9,
    tongue: [
      [289, 496],
      [298, 468],
      [326, 460],
      [386, 454],
      [462, 452],
      [550, 470],
      [628, 528],
      [674, 636],
      [688, 745],
    ],
    touch: [296, 470],
  }),
  /** The back of the tongue is on the soft palate, as for g. ng is the same, with the nose open. */
  k: row({
    jaw: 0.07,
    up: 0.36,
    low: -0.15,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [334, 606],
      [338, 564],
      [372, 516],
      [430, 454],
      [500, 405],
      [568, 392],
      [640, 416],
      [700, 492],
      [722, 645],
    ],
    touch: [560, 394],
  }),
  ng: row({
    jaw: 0.055,
    up: 0.34,
    low: -0.15,
    velum: 0,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [330, 600],
      [333, 560],
      [366, 514],
      [428, 456],
      [500, 408],
      [572, 393],
      [644, 414],
      [702, 492],
      [722, 645],
    ],
    touch: [590, 394],
  }),
  /** The round tip turns up and back, near the roof, and touches nothing. Under it there is a hollow. */
  r: row({
    jaw: 0.055,
    up: 0.24,
    low: -0.16,
    round: 0.5,
    groove: 0.3,
    curl: 0.25,
    free: 2.5,
    thick: 0.9,
    blunt: 1,
    tongue: [
      [362, 436],
      [352, 452],
      [366, 480],
      [420, 496],
      [494, 494],
      [574, 510],
      [640, 558],
      [682, 650],
      [684, 750],
    ],
    touch: [352, 410],
  }),
  /** The front of the tongue is high, and the lips smile. */
  ee: row({
    smile: 1,
    jaw: 0.03,
    up: 0.42,
    low: -0.16,
    spread: 1,
    groove: 0.12,
    free: 0.3,
    root: 1,
    thick: 0.85,
    tongue: [
      [316, 566],
      [312, 526],
      [328, 478],
      [366, 430],
      [444, 408],
      [540, 426],
      [604, 490],
      [632, 592],
      [648, 720],
    ],
    touch: [410, 404],
  }),
  /** The end of three and of tree: the tip lets go of the r and comes down, and then the tongue lies at ease. */
  down: row({
    smile: 0.6,
    jaw: 0.055,
    up: 0.32,
    round: 0.2,
    spread: 0.4,
    curl: 0.1,
    tongue: [
      [326, 526],
      [342, 510],
      [374, 496],
      [424, 488],
      [498, 490],
      [578, 510],
      [640, 562],
      [674, 650],
      [680, 752],
    ],
    touch: [330, 512],
  }),
  lie: row({
    smile: 1,
    up: 0.42,
    low: -0.17,
    spread: 1,
    groove: 0.12,
    tongue: [
      [316, 560],
      [334, 541],
      [374, 518],
      [432, 498],
      [504, 490],
      [580, 508],
      [640, 562],
      [668, 652],
      [674, 755],
    ],
    touch: [316, 550],
  }),
  /** Of ship: lower and looser than ee. In i, e, a and y the tip rests behind the lower front teeth. */
  i: row({
    jaw: 0.055,
    low: -0.18,
    spread: 0.25,
    narrow: 0.72,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [296, 580],
      [298, 542],
      [326, 501],
      [378, 463],
      [450, 440],
      [548, 454],
      [624, 524],
      [666, 630],
      [680, 740],
    ],
    touch: [440, 420],
  }),
  /** Of pen: the body of the tongue is forward, and the throat behind it stays open. */
  e: row({
    jaw: 0.1,
    up: 0.4,
    low: -0.14,
    spread: 0.3,
    narrow: 0.72,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [308, 604],
      [311, 568],
      [341, 528],
      [392, 493],
      [462, 470],
      [550, 466],
      [626, 508],
      [670, 606],
      [694, 740],
    ],
    touch: [470, 440],
  }),
  /** Of pan: the jaw is lower, the front of the tongue is low, and its root goes back into the throat. */
  a: row({
    jaw: 0.17,
    up: 0.5,
    low: -0.1,
    spread: 0.4,
    narrow: 0.72,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [327, 648],
      [328, 612],
      [360, 568],
      [408, 518],
      [472, 476],
      [556, 460],
      [634, 500],
      [698, 600],
      [718, 740],
    ],
    touch: [712, 620],
  }),
  /** Of bug: the tongue lies low and far from the teeth, and its back is the closest to the throat. */
  uh: row({
    jaw: 0.12,
    up: 0.4,
    low: -0.12,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [352, 622],
      [344, 584],
      [368, 560],
      [430, 556],
      [510, 542],
      [590, 502],
      [668, 522],
      [721, 592],
      [728, 740],
    ],
    touch: [724, 640],
  }),
  /** The sound of coat slides: first half round, then rounder, and the back of the tongue rises. */
  o: row({
    jaw: 0.1,
    up: 0.4,
    low: -0.18,
    round: 0.55,
    tongue: [
      [324, 614],
      [356, 586],
      [412, 552],
      [484, 510],
      [560, 474],
      [628, 468],
      [680, 508],
      [704, 600],
      [704, 750],
    ],
    touch: [620, 468],
  }),
  u: row({
    jaw: 0.045,
    up: 0.32,
    low: -0.18,
    round: 0.92,
    tongue: [
      [320, 590],
      [352, 562],
      [412, 524],
      [484, 476],
      [558, 438],
      [624, 434],
      [676, 474],
      [698, 576],
      [700, 742],
    ],
    touch: [616, 434],
  }),
};
/** Of the words that come only when one goes in (more in mirrors/files.ts), so each is worked out when it is first needed. */
const later = {
  /** The beginning of the sound of light: the mouth is open, and the tongue low and far back. */
  ah: row({
    jaw: 0.16,
    up: 0.46,
    low: -0.1,
    round: 0.1,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [366, 664],
      [358, 628],
      [382, 604],
      [440, 597],
      [512, 574],
      [586, 521],
      [672, 534],
      [722, 606],
      [732, 740],
    ],
    touch: [728, 650],
  }),
  /** Of pool: the lips close to a small round hole, and the back of the tongue is high. */
  oo: row({
    jaw: 0.035,
    up: 0.16,
    low: -0.12,
    round: 1,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [372, 604],
      [366, 568],
      [390, 540],
      [444, 500],
      [510, 453],
      [590, 428],
      [658, 452],
      [680, 540],
      [670, 740],
    ],
    touch: [620, 412],
  }),
  /** Of pull: the same, looser and lower. */
  ook: row({
    jaw: 0.055,
    up: 0.24,
    low: -0.16,
    round: 0.55,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [378, 628],
      [374, 594],
      [400, 566],
      [450, 526],
      [512, 484],
      [586, 445],
      [660, 470],
      [714, 560],
      [710, 740],
    ],
    touch: [676, 455],
  }),
  /** The lips close almost all the way, with the tongue of pool, and never touch the teeth. */
  w: row({
    jaw: 0.03,
    up: 0.08,
    low: -0.05,
    round: 1,
    free: 0.4,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [366, 600],
      [360, 562],
      [386, 532],
      [442, 492],
      [510, 446],
      [590, 421],
      [660, 447],
      [684, 540],
      [672, 740],
    ],
    touch: [620, 412],
  }),
  /**
   * The lower lip is drawn in and up until its inner edge touches the upper teeth, and the tongue lies low. f is the same,
   * without the hum.
   */
  v: row({
    jaw: 0.055,
    up: 0.33,
    low: 0.7,
    bite: 2,
    shine: 0.2,
    free: 0.5,
    root: 1.1,
    thick: 0.85,
    tongue: [
      [302, 574],
      [310, 548],
      [348, 530],
      [410, 521],
      [486, 518],
      [566, 524],
      [634, 558],
      [672, 634],
      [684, 745],
    ],
    touch: [240, 528],
  }),
  /** The tip stays on the ridge, and the air goes round it, over the sides. */
  l: row({
    jaw: 0.06,
    up: 0.34,
    low: -0.16,
    groove: 0,
    curl: -0.5,
    free: 1.3,
    root: 1.3,
    thick: 0.9,
    tongue: [
      [290, 497],
      [298, 468],
      [324, 466],
      [380, 492],
      [462, 506],
      [550, 496],
      [634, 522],
      [690, 610],
      [704, 745],
    ],
    touch: [296, 470],
  }),
  /** It closes behind the ridge, further back than t, and then opens into sh. j is the same, with the hum. */
  ch: row({
    jaw: 0.02,
    up: 0.28,
    low: -0.22,
    round: 0.55,
    groove: 0,
    curl: 0.5,
    free: 0.2,
    root: 1.1,
    thick: 0.9,
    tongue: [
      [316, 530],
      [312, 492],
      [318, 458],
      [346, 424],
      [404, 404],
      [488, 418],
      [574, 462],
      [640, 546],
      [676, 740],
    ],
    touch: [330, 440],
  }),
  /** The tongue of ee, still closer to the roof, and it never touches it. */
  y: row({
    jaw: 0.035,
    up: 0.34,
    low: -0.16,
    spread: 0.35,
    narrow: 0.72,
    free: 0.3,
    root: 1,
    thick: 0.85,
    tongue: [
      [296, 570],
      [298, 526],
      [320, 474],
      [364, 424],
      [444, 401],
      [540, 419],
      [604, 487],
      [632, 592],
      [648, 720],
    ],
    touch: [430, 396],
  }),
};
/** The tongue a little further on, in centimetres. */
const moved = (o: Pose, by: (point: number) => readonly [z: number, y: number]) =>
  o.tongue.map(([z, y], i) => {
    const [a, b] = by(i);
    return [z + a, y + b] as const;
  });
const { t, e, p, i } = sounds;
export const poses = {
  ...sounds,
  ...later,
  /** Two sounds that meet: a t with the round lips of the vowel before it, and a mouth that just let the air go. */
  tu: { ...t, round: 0.6, up: 0.32, low: -0.18 },
  to: { ...t, jaw: 0.05, round: 0.3, up: 0.36, low: -0.16, tongue: moved(e, (n) => [0, n < 4 ? 0.25 : 0.1]) },
  puff: { ...p, jaw: 0.045, up: 0.16, low: -0.02 },
  ko: { ...i, tongue: moved(i, (n) => [-0.1, n > 3 && n < 7 ? 0.05 : -0.15]) },
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof poses;
export const poseNames = Object.keys(poses) as PoseName[];
/** Those that nobody needs before one goes in to the words that have them. */
export const waits = (name: PoseName) => name in later;

/** Of which poses a mouth is now, and how much of each. All of it together is 1. */
export type Mix = readonly (readonly [name: PoseName, much: number])[];

/** Between two: every number goes from the one to the other. */
export function between(a: Pose, b: Pose, q: number): Pose {
  const out = { ...a } as Pose;
  for (const key of Object.keys(a) as (keyof Pose)[]) {
    if (key === "tongue") {
      out.tongue = a.tongue.map(([z, y], n) => {
        const [z1, y1] = b.tongue[n] ?? [z, y];
        return [lerp(z, z1, q), lerp(y, y1, q)] as const;
      });
    } else if (key === "touch") {
      const [x, y, z] = a.touch;
      out.touch = [lerp(x, b.touch[0], q), lerp(y, b.touch[1], q), lerp(z, b.touch[2], q)];
    } else out[key] = lerp(a[key], b[key], q);
  }
  return out;
}
export function blend(mix: Mix): Pose {
  let all = 0;
  let out: Pose | null = null;
  for (const [name, much] of mix) {
    all += much;
    out = out ? between(out, poses[name], all ? much / all : 0) : poses[name];
  }
  return out ?? poses.rest;
}

/** The light was worked out for these positions (model/mouth/light.py). */
export const lit = ["easy", "th", "s", "r", "sh", "ee", "i", "e", "a", "p", "t", "n", "k"] as const;
export type Lit = (typeof lit)[number];
/** Any other one takes its light from the two that are nearest to it. */
const far = (a: Pose, b: Pose) =>
  a.tongue.reduce((sum, [z, y], n) => {
    const [z1, y1] = b.tongue[n] ?? [z, y];
    return sum + Math.hypot(z - z1, y - y1);
  }, 0) +
  36 * Math.abs(a.jaw - b.jaw) +
  5 * Math.abs(a.round - b.round);
export function lightOf(name: PoseName): readonly (readonly [Lit, number])[] {
  if (name === "rest") return [["easy", 1]];
  if (name === "lie")
    return [
      ["ee", 0.6],
      ["i", 0.4],
    ];
  const own = lit.find((l) => l === name);
  if (own) return [[own, 1]];
  const near = lit
    .filter((l): l is Exclude<Lit, "easy"> => l !== "easy")
    .map((l) => [l, 1 / (0.05 + far(poses[name], poses[l])) ** 2] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2);
  const all = near.reduce((sum, [, w]) => sum + w, 0);
  return near.map(([l, w]) => [l, w / all] as const);
}
