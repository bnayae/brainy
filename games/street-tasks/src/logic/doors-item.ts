import { z } from "@brainy/game-sdk";

/** A corner of a door, in metres: to the right of its middle, and over the ground. */
export type Corner = readonly [x: number, y: number];
export interface Outline {
  /** From the left corner on the ground to the right one, and so on around. */
  corners: readonly Corner[];
  /** This side isn't straight: the one from this corner to the next. */
  bent?: number;
  /** This side is missing, so nothing is closed. */
  open?: number;
}
/** All the sides and angles alike, with one side on the ground, and so wide. */
function even(n: number, wide: number): Outline {
  const all = Array.from({ length: n }, (_, i): Corner => {
    const a = -Math.PI / 2 - Math.PI / n + (i * 2 * Math.PI) / n;
    return [Math.cos(a), Math.sin(a)];
  });
  const low = Math.min(...all.map(([, y]) => y));
  const k = wide / 2 / Math.max(...all.map(([x]) => x));
  return { corners: all.map(([x, y]) => [x * k, (y - low) * k]) };
}
const house: readonly Corner[] = [
  [-1.05, 0],
  [1.05, 0],
  [1.05, 1.9],
  [0, 2.95],
  [-1.05, 1.9],
];
const gem: readonly Corner[] = [
  [-0.7, 0],
  [0.7, 0],
  [1.15, 1.45],
  [0.7, 2.9],
  [-0.7, 2.9],
  [-1.15, 1.45],
];
const frame: readonly Corner[] = [
  [-1.05, 0],
  [1.05, 0],
  [1.05, 2.7],
  [-1.05, 2.7],
];
/** The doors. Few of them look as in a book, because it isn't the look that makes a shape what it is. */
export const DOORS = {
  tent: {
    corners: [
      [-1.15, 0],
      [1.15, 0],
      [0, 2.95],
    ],
  },
  sail: {
    corners: [
      [-1.15, 0],
      [1.15, 0],
      [-0.75, 2.95],
    ],
  },
  ramp: {
    corners: [
      [-1.15, 0],
      [1.15, 0],
      [1.15, 2.9],
    ],
  },
  frame: { corners: frame },
  bucket: {
    corners: [
      [-1.15, 0],
      [1.15, 0],
      [0.6, 2.7],
      [-0.75, 2.7],
    ],
  },
  slant: {
    corners: [
      [-1, 0],
      [0.95, 0],
      [1.15, 2.95],
      [-1.15, 1.9],
    ],
  },
  house: { corners: house },
  shield: {
    corners: [
      [-0.8, 0],
      [0.8, 0],
      [1.15, 1.7],
      [0, 2.95],
      [-1.15, 1.7],
    ],
  },
  rock: {
    corners: [
      [-1, 0],
      [0.86, 0],
      [1.15, 1.55],
      [0.2, 2.95],
      [-1.15, 2],
    ],
  },
  gem: { corners: gem },
  stone: {
    corners: [
      [-0.72, 0],
      [0.62, 0],
      [1.15, 1.25],
      [0.72, 2.75],
      [-0.42, 2.95],
      [-1.14, 1.5],
    ],
  },
  boot: {
    corners: [
      [-1.1, 0],
      [1.1, 0],
      [1.1, 1.95],
      [0.1, 1.95],
      [0.1, 2.95],
      [-1.1, 2.95],
    ],
  },
  bell: {
    corners: [
      [-0.6, 0],
      [0.6, 0],
      [1.12, 1],
      [1, 2.1],
      [0, 2.95],
      [-1, 2.1],
      [-1.12, 1],
    ],
  },
  barrel: {
    corners: [
      [-0.6, 0],
      [0.6, 0],
      [1.15, 0.75],
      [1.15, 2.15],
      [0.6, 2.95],
      [-0.6, 2.95],
      [-1.15, 2.15],
      [-1.15, 0.75],
    ],
  },
  // Turned over, leaning, or with a corner that goes in: nobody has seen them like this in a book.
  wing: {
    corners: [
      [-1.1, 0],
      [-0.1, 0],
      [1.15, 2.95],
    ],
  },
  funnel: {
    corners: [
      [-0.55, 0],
      [0.55, 0],
      [1.15, 2.95],
      [-0.95, 2.35],
    ],
  },
  fallen: {
    corners: [
      [-0.28, 0],
      [0.84, 0],
      [1.15, 2.05],
      [-0.1, 2.95],
      [-1.15, 1.2],
    ],
  },
  crown: {
    corners: [
      [-1.1, 0],
      [1.1, 0],
      [1.1, 2.95],
      [0, 1.95],
      [-1.1, 2.95],
    ],
  },
  flag: {
    corners: [
      [-0.1, 0],
      [1.1, 0],
      [1.1, 2.95],
      [-1.1, 2.95],
      [-1.1, 1.05],
      [-0.1, 1.05],
    ],
  },
  even3: even(3, 2.3),
  even4: even(4, 2.1),
  even5: even(5, 2.3),
  even6: even(6, 2.3),
  even8: even(8, 2.3),
  arch: { corners: frame.map(([x, y]): Corner => [x, y ? 2 : 0]), bent: 2 },
  leaf: { corners: house, bent: 2 },
  pearl: { corners: gem, bent: 1 },
  gap: { corners: frame, open: 2 },
  broken: { corners: house, open: 3 },
  torn: { corners: gem, open: 4 },
} as const satisfies Readonly<Record<string, Outline>>;
export type Door = keyof typeof DOORS;
export const outlineOf = (door: Door): Outline => DOORS[door];

export const SIDES = [3, 4, 5, 6, 7, 8] as const;
const door = z.enum(Object.keys(DOORS) as [Door, ...Door[]]);
const doors = z.tuple([door, door, door]);
const sides = z.number().int().min(3).max(8);
const common = { id: z.string().min(1), level: z.number().int().min(0).max(4), doors };
/**
 * `name`: through the one of this name. `sides`: through the one with so many sides, and then it gets its name. `not`: through
 * what is no polygon at all. `angles`: through the one whose angles come to so much together. `floor`: through the one that
 * closes a floor without a gap.
 */
export const doorsTask = z.discriminatedUnion("ask", [
  z.object({ ...common, ask: z.literal("name"), n: sides }),
  z.object({ ...common, ask: z.literal("sides"), n: sides }),
  z.object({ ...common, ask: z.literal("not") }),
  z.object({ ...common, ask: z.literal("angles"), n: sides }),
  z.object({ ...common, ask: z.literal("floor") }),
]);
export type DoorsTask = z.infer<typeof doorsTask>;
