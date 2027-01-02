import type { Creature, Joint } from "./living";

/**
 * Who lives in the paintings of the countries, and how each of them moves, as it does in life
 * (specs/2027-01-01-1303-country-journey.md). A place is counted in the box around the animal: from its left, and from its top.
 */
type Box = Creature["in"];
type At = Joint["at"];

/** A box that is counted in another box. */
const within = ([l, t, r, b]: Box, [x0, y0, x1, y1]: Box): Box => [
  l + x0 * (r - l),
  t + y0 * (b - t),
  l + x1 * (r - l),
  t + y1 * (b - t),
];
const across = ([x0, y0]: At, [x1, y1]: At, least: number): At => [
  Math.max(least, Math.abs(x1 - x0) * 1.3),
  Math.max(least, Math.abs(y1 - y0) * 1.3),
];
/** Where its head is, and where its neck begins. */
interface Marks {
  head: At;
  neck: At;
  /** How much more it moves than the others: what is small from afar needs it to be seen. */
  much?: number;
}
/** A tail that drives flies away, along a line in the box of its animal: it swings, and its tip comes after it. */
const tail = (body: Box, line: readonly [At, At, At, ...At[]], thick: number): Creature => {
  const xs = line.map((p) => p[0]);
  const [x0, y0] = [Math.min(...xs) - 0.07, line[0][1] - 0.04];
  const [x1, y1] = [Math.max(...xs) + 0.07, (line.at(-1)?.[1] ?? 1) + 0.07];
  const here = ([x, y]: At): At => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
  const own = line.map(here);
  const [first, tip = [0.5, 1], knee = [0.5, 0.5]] = [here(line[0]), own.at(-1), own.at(-2)];
  return {
    in: within(body, [x0, y0, x1, y1]),
    cut: { line: own, thick: thick / (y1 - y0) },
    joints: [
      { at: first, to: [0.5, 0.5], size: [3, 3], does: { swings: 2.4 }, turns: 0.13 },
      {
        at: knee,
        to: tip,
        size: [3, (tip[1] - knee[1]) * 1.5],
        does: { swings: 2.4, after: 0.4 },
        turns: 0.28,
        with: 1,
      },
    ],
  };
};
/** It tears grass: short pulls with the head low, and now and then it looks a little aside. */
const grazes = (box: Box, { head, neck, much = 1 }: Marks): Creature => ({
  in: box,
  joints: [
    {
      at: neck,
      to: head,
      size: across(neck, head, 0.24),
      does: { looks: 3.4, takes: 1 },
      turns: 0.07 * much,
    },
    {
      at: neck,
      to: head,
      size: across(neck, head, 0.24),
      does: { times: 1.3, round: 4.4, part: 0.7 },
      goes: [0.012 * much, 0.02 * much],
    },
  ],
});
/** It stands, chews and looks around. */
const stands = (box: Box, { head, neck, much = 1 }: Marks): Creature => ({
  in: box,
  joints: [
    {
      at: neck,
      to: head,
      size: across(neck, head, 0.27),
      does: { looks: 4.1, takes: 0.9 },
      turns: 0.1 * much,
    },
    {
      at: neck,
      to: head,
      size: [0.16, 0.16],
      does: { times: 1.4, round: 5, part: 0.6 },
      goes: [0.01 * much, 0.008 * much],
    },
  ],
});
/** A giraffe to the right: its neck goes slowly, and its head looks by itself. */
const giraffe = (box: Box): Creature => ({
  in: box,
  joints: [
    { at: [0.56, 0.46], to: [0.78, 0.17], size: [0.4, 0.36], does: { swings: 6.4 }, turns: 0.05 },
    { at: [0.78, 0.14], to: [0.87, 0.09], size: [0.3, 0.16], does: { looks: 3.3, takes: 0.8 }, turns: 0.1 },
  ],
});
/** An elephant to the left, far away: its head sways slowly, and its trunk after it. */
const elephant = (box: Box): Creature => ({
  in: box,
  joints: [
    { at: [0.4, 0.35], to: [0.18, 0.4], size: [0.4, 0.5], does: { swings: 5.2 }, turns: 0.1 },
    {
      at: [0.12, 0.45],
      to: [0.06, 0.8],
      size: [0.24, 0.42],
      does: { swings: 5.2, after: 0.7 },
      turns: 0.3,
      with: 1,
    },
  ],
});
/** The same animal, looking the other way. */
const turned = (c: Creature): Creature => {
  const x = ([a, b]: At): At => [1 - a, b];
  return {
    ...c,
    joints: c.joints.map((j) => ({
      ...j,
      at: x(j.at),
      to: x(j.to),
      turns: -(j.turns ?? 0),
      goes: [-(j.goes?.[0] ?? 0), j.goes?.[1] ?? 0],
    })),
  };
};

/** A puffin that looks to the left. */
const puffin = (box: Box): Creature => ({
  in: box,
  cut: true,
  joints: [
    { at: [0.5, 0.85], to: [0.45, 0.5], size: [0.5, 0.5], does: { swings: 4.2 }, turns: 0.025 },
    {
      at: [0.36, 0.38],
      to: [0.25, 0.25],
      size: [0.35, 0.22],
      does: { looks: 2.1, takes: 0.3 },
      turns: 0.11,
      goes: [0.016, 0.006],
    },
    {
      at: [0.52, 0.42],
      to: [0.7, 0.6],
      size: [0.27, 0.22],
      does: { times: 5, round: 9, part: 0.09 },
      turns: 0.09,
    },
  ],
});

const alpaca: Creature = {
  in: [0.6, 0.42, 0.7, 0.76],
  cut: true,
  joints: [
    { at: [0.6, 0.6], to: [0.6, 0.5], size: [0.48, 0.22], does: { swings: 3.3 }, grows: 0.012 },
    { at: [0.26, 0.46], to: [0.2, 0.25], size: [0.33, 0.3], does: { looks: 3.7, takes: 0.9 }, turns: 0.11 },
    {
      at: [0.2, 0.25],
      to: [0.17, 0.25],
      size: [0.19, 0.11],
      does: { looks: 3.7, takes: 0.9 },
      goes: [0.035, 0.004],
      face: true,
    },
    // It chews from one side to the other.
    {
      at: [0.2, 0.24],
      to: [0.1, 0.285],
      size: [0.14, 0.055],
      does: { times: 1.5, round: 6, part: 0.75 },
      goes: [0.022, 0.006],
    },
    {
      at: [0.12, 0.16],
      to: [0.11, 0.125],
      size: [0.09, 0.055],
      does: { looks: 2.6, takes: 0.22 },
      turns: 0.34,
    },
    {
      at: [0.265, 0.16],
      to: [0.265, 0.125],
      size: [0.09, 0.055],
      does: { looks: 2.1, takes: 0.22 },
      turns: 0.3,
    },
  ],
  eyes: [{ at: [0.2, 0.231], size: [0.06, 0.018] }],
  blinks: [4.2, 0.28],
};
/** Two puffins on their rock: they look around, and then knock their bills together. */
const pair: Creature = {
  in: [0.155, 0.52, 0.325, 0.79],
  cut: true,
  joints: [
    { at: [0.33, 0.85], to: [0.31, 0.52], size: [0.27, 0.42], does: { swings: 4.4 }, turns: 0.022 },
    {
      at: [0.33, 0.36],
      to: [0.375, 0.21],
      size: [0.135, 0.2],
      does: { looks: 2.3, takes: 0.32 },
      turns: 0.11,
      goes: [0.004, 0.006],
    },
    {
      at: [0.33, 0.36],
      to: [0.375, 0.21],
      size: [0.135, 0.2],
      does: { times: 3.4, round: 8, part: 0.28 },
      turns: 0.07,
      with: 3,
    },
    {
      at: [0.27, 0.42],
      to: [0.15, 0.6],
      size: [0.15, 0.2],
      does: { times: 5, round: 11, part: 0.08 },
      turns: 0.1,
    },
    { at: [0.66, 0.85], to: [0.68, 0.55], size: [0.22, 0.38], does: { swings: 3.9 }, turns: 0.022 },
    {
      at: [0.64, 0.4],
      to: [0.615, 0.27],
      size: [0.105, 0.18],
      does: { looks: 2.9, takes: 0.32 },
      turns: 0.11,
      goes: [0.004, 0.006],
    },
    {
      at: [0.64, 0.4],
      to: [0.615, 0.27],
      size: [0.105, 0.18],
      does: { times: 3.4, round: 8, part: 0.28 },
      turns: -0.07,
      with: 3,
    },
  ],
};
const cat: Creature = {
  in: [0.845, 0.76, 0.9, 0.9],
  cut: true,
  joints: [
    { at: [0.55, 0.88], to: [0.56, 0.58], size: [0.36, 0.32], does: { swings: 3 }, grows: 0.02 },
    { at: [0.38, 0.37], to: [0.34, 0.24], size: [0.21, 0.2], does: { looks: 4.4, takes: 0.7 }, turns: 0.12 },
    {
      at: [0.33, 0.26],
      to: [0.33, 0.265],
      size: [0.15, 0.11],
      does: { looks: 4.4, takes: 0.7 },
      goes: [0.045, 0.006],
      face: true,
    },
    {
      at: [0.45, 0.19],
      to: [0.46, 0.14],
      size: [0.08, 0.07],
      does: { times: 4, round: 6.5, part: 0.12 },
      turns: 0.4,
    },
    { at: [0.8, 0.84], to: [0.57, 0.82], size: [0.18, 0.075], does: { swings: 2.7 }, goes: [0, -0.018] },
  ],
  eyes: [
    { at: [0.285, 0.265], size: [0.036, 0.022] },
    { at: [0.39, 0.262], size: [0.036, 0.022] },
  ],
  blinks: [5.2, 1],
};
const hyrax: Creature = {
  in: [0.855, 0.26, 0.93, 0.38],
  cut: true,
  joints: [
    { at: [0.6, 0.7], to: [0.62, 0.48], size: [0.34, 0.34], does: { swings: 0.95 }, grows: 0.018 },
    { at: [0.43, 0.4], to: [0.27, 0.27], size: [0.27, 0.27], does: { looks: 1.8, takes: 0.24 }, turns: 0.17 },
    {
      at: [0.2, 0.3],
      to: [0.15, 0.32],
      size: [0.09, 0.1],
      does: { times: 5, round: 2.8, part: 0.5 },
      goes: [0.008, 0.01],
    },
    {
      at: [0.39, 0.22],
      to: [0.39, 0.165],
      size: [0.07, 0.07],
      does: { times: 4, round: 5, part: 0.12 },
      turns: 0.35,
    },
  ],
  eyes: [{ at: [0.265, 0.25], size: [0.04, 0.045] }],
  blinks: [3.8, 0.24],
};
/** An agama: push-ups with its front legs, and then not a move but of its tail. */
const lizard: Creature = {
  in: [0.705, 0.4, 0.83, 0.54],
  cut: true,
  joints: [
    {
      at: [0.46, 0.6],
      to: [0.2, 0.34],
      size: [0.29, 0.4],
      does: { times: 1.3, round: 6.5, part: 0.4 },
      turns: 0.08,
    },
    {
      at: [0.25, 0.38],
      to: [0.15, 0.24],
      size: [0.16, 0.19],
      does: { looks: 3.1, takes: 0.16 },
      turns: 0.16,
    },
    { at: [0.66, 0.55], to: [0.82, 0.76], size: [0.22, 0.3], does: { swings: 4.6 }, turns: 0.08 },
  ],
  eyes: [{ at: [0.145, 0.235], size: [0.024, 0.02] }],
  blinks: [4.4, 0.3],
};
const ibex = (box: Box): Creature => ({
  in: box,
  cut: true,
  joints: [
    { at: [0.58, 0.6], to: [0.58, 0.48], size: [0.42, 0.24], does: { swings: 3.2 }, grows: 0.012 },
    { at: [0.28, 0.46], to: [0.25, 0.17], size: [0.47, 0.42], does: { looks: 3.8, takes: 0.9 }, turns: 0.13 },
    {
      at: [0.14, 0.36],
      to: [0.07, 0.42],
      size: [0.12, 0.08],
      does: { times: 1.5, round: 7, part: 0.55 },
      goes: [0.014, 0.006],
    },
    {
      at: [0.95, 0.44],
      to: [0.99, 0.53],
      size: [0.08, 0.1],
      does: { times: 3.4, round: 6, part: 0.14 },
      turns: 0.45,
    },
  ],
  eyes: [{ at: [0.115, 0.325], size: [0.03, 0.013] }],
  blinks: [4.1, 0.28],
});
/** Its hands are at its mouth, and it cleans them in short bursts. Then it lifts its head and listens. */
const beaver: Creature = {
  in: [0.17, 0.78, 0.36, 0.95],
  cut: true,
  joints: [
    { at: [0.3, 0.86], to: [0.29, 0.5], size: [0.24, 0.4], does: { swings: 2.5 }, grows: 0.014 },
    { at: [0.44, 0.42], to: [0.57, 0.27], size: [0.2, 0.25], does: { looks: 3.9, takes: 0.45 }, turns: 0.1 },
    {
      at: [0.44, 0.42],
      to: [0.58, 0.28],
      size: [0.19, 0.24],
      does: { times: 2.7, round: 4.6, part: 0.55 },
      turns: 0.035,
      with: 3,
    },
    {
      at: [0.56, 0.32],
      to: [0.61, 0.365],
      size: [0.055, 0.065],
      does: { times: 2.7, round: 4.6, part: 0.55 },
      goes: [0, 0.018],
      with: 3,
    },
    {
      at: [0.46, 0.5],
      to: [0.58, 0.56],
      size: [0.12, 0.13],
      does: { times: 2.7, round: 4.6, part: 0.55 },
      goes: [0.005, -0.017],
      with: 3,
    },
    {
      at: [0.48, 0.235],
      to: [0.48, 0.19],
      size: [0.045, 0.07],
      does: { looks: 2.2, takes: 0.16 },
      turns: 0.32,
    },
    {
      at: [0.16, 0.76],
      to: [0.05, 0.84],
      size: [0.13, 0.13],
      does: { times: 1.6, round: 9, part: 0.16 },
      turns: 0.05,
    },
  ],
  eyes: [{ at: [0.56, 0.208], size: [0.022, 0.032] }],
  blinks: [4.3, 0.24],
};
/** All of it is quick, and then it stops. */
const squirrel: Creature = {
  in: [0.14, 0.75, 0.27, 0.92],
  cut: true,
  joints: [
    { at: [0.45, 0.66], to: [0.45, 0.48], size: [0.2, 0.24], does: { swings: 0.85 }, grows: 0.018 },
    {
      at: [0.56, 0.36],
      to: [0.645, 0.24],
      size: [0.17, 0.18],
      does: { looks: 1.5, takes: 0.12 },
      turns: 0.14,
    },
    {
      at: [0.56, 0.42],
      to: [0.62, 0.5],
      size: [0.08, 0.11],
      does: { times: 6, round: 3.1, part: 0.5 },
      goes: [0.004, -0.02],
    },
    {
      at: [0.33, 0.6],
      to: [0.2, 0.71],
      size: [0.19, 0.24],
      does: { times: 2.6, round: 3.7, part: 0.4 },
      turns: 0.16,
    },
    { at: [0.14, 0.76], to: [0.24, 0.8], size: [0.11, 0.1], does: { swings: 1.6 }, turns: 0.2 },
  ],
  eyes: [{ at: [0.65, 0.22], size: [0.024, 0.032] }],
  blinks: [3.6, 0.2],
};
const sifaka: Creature = {
  in: [0.27, 0.27, 0.4, 0.88],
  cut: true,
  joints: [
    { at: [0.42, 0.42], to: [0.42, 0.33], size: [0.24, 0.12], does: { swings: 3.1 }, grows: 0.018 },
    {
      at: [0.35, 0.235],
      to: [0.33, 0.145],
      size: [0.28, 0.1],
      does: { looks: 4.4, takes: 0.9 },
      turns: 0.14,
    },
    {
      at: [0.33, 0.16],
      to: [0.34, 0.158],
      size: [0.19, 0.05],
      does: { looks: 4.4, takes: 0.9 },
      goes: [0.055, 0.002],
      face: true,
      with: 2,
    },
    // Its tail swings after the body, and the end of it last.
    { at: [0.36, 0.53], to: [0.42, 0.76], size: [0.24, 0.24], does: { swings: 3.7 }, turns: 0.05 },
    {
      at: [0.46, 0.72],
      to: [0.38, 0.86],
      size: [0.22, 0.14],
      does: { swings: 3.7, after: 0.5 },
      turns: 0.1,
      with: 4,
    },
    {
      at: [0.44, 0.86],
      to: [0.33, 0.93],
      size: [0.16, 0.06],
      does: { swings: 3.7, after: 1 },
      turns: 0.2,
      with: 4,
    },
  ],
  eyes: [
    { at: [0.275, 0.155], size: [0.06, 0.016] },
    { at: [0.42, 0.155], size: [0.06, 0.016] },
  ],
  blinks: [4.7, 0.3],
};

/** A boat at rest: the water rocks it, and lifts it a little. */
const rocks = (box: Box, turns = 0.05): Creature => ({
  in: box,
  joints: [
    { at: [0.5, 0.75], to: [0.5, 0.5], size: [0.76, 0.82], does: { swings: 3.1 }, turns },
    { at: [0.5, 0.75], to: [0.5, 0.5], size: [0.76, 0.82], does: { swings: 4.3 }, goes: [0, 0.03] },
  ],
});

const plain: Box = [0.13, 0.54, 0.34, 0.78];
const herd: Box = [0.63, 0.66, 0.97, 0.86];
const plainUp: Box = [0.12, 0.56, 0.37, 0.71];
const herdUp: Box = [0.58, 0.64, 0.99, 0.75];
const meadow: Box = [0.2, 0.58, 0.42, 0.76];
const meadowUp: Box = [0.13, 0.585, 0.4, 0.66];
const field: Box = [0.3, 0.62, 0.75, 0.9];
const fieldUp: Box = [0.25, 0.66, 0.78, 0.8];

/** To the left with its head in the grass, and to the left with its head up. Whoever looks to the right is turned. */
const low: Marks = { head: [0.08, 0.72], neck: [0.28, 0.2] };
const high: Marks = { head: [0.1, 0.18], neck: [0.32, 0.36] };
const small = {
  low: { head: [0.1, 0.78], neck: [0.32, 0.36], much: 2 },
  high: { head: [0.1, 0.12], neck: [0.26, 0.5], much: 2 },
} as const;
const zebu: Marks = { head: [0.15, 0.62], neck: [0.33, 0.36] };
const bull: Marks = { head: [0.14, 0.32], neck: [0.32, 0.36] };
const brown: Marks = { head: [0.2, 0.7], neck: [0.36, 0.36] };
/** The boxes of those whose tails are large enough to be seen. */
const giraffes = [
  within(plain, [0.054, 0.1, 0.445, 0.94]),
  within(plain, [0.34, 0.185, 0.718, 0.94]),
] as const;
const giraffesUp = [
  within(plainUp, [0.078, 0.147, 0.572, 0.86]),
  within(plainUp, [0.4, 0.2, 0.83, 0.826]),
] as const;
const zebras = [
  within(herd, [0.044, 0.366, 0.335, 0.866]),
  within(herd, [0.495, 0.318, 0.7, 0.812]),
] as const;
const zebrasUp = [
  within(herdUp, [0.1, 0.34, 0.448, 0.84]),
  within(herdUp, [0.474, 0.297, 0.81, 0.88]),
] as const;
const zebus = [
  within(field, [0.13, 0.3, 0.4, 0.78]),
  within(field, [0.45, 0.2, 0.67, 0.7]),
  within(field, [0.66, 0.19, 0.89, 0.63]),
] as const;
const zebusUp = [
  within(fieldUp, [0.08, 0.26, 0.52, 0.92]),
  within(fieldUp, [0.56, 0.09, 0.94, 0.8]),
] as const;

export const beasts = {
  peru: {
    near: [alpaca],
    far: [
      turned(grazes(within(meadow, [0.12, 0.42, 0.235, 0.6]), small.low)),
      turned(grazes(within(meadow, [0.305, 0.5, 0.425, 0.69]), small.low)),
      turned(grazes(within(meadow, [0.44, 0.43, 0.545, 0.61]), small.low)),
      grazes(within(meadow, [0.63, 0.455, 0.745, 0.64]), small.low),
      turned(grazes(within(meadow, [0.55, 0.345, 0.64, 0.5]), small.low)),
      stands(within(meadow, [0.755, 0.31, 0.84, 0.52]), small.high),
      turned(stands(within(meadow, [0.45, 0.2, 0.535, 0.38]), small.high)),
    ],
    farUp: [
      turned(grazes(within(meadowUp, [0.135, 0.3, 0.235, 0.57]), small.low)),
      turned(grazes(within(meadowUp, [0.29, 0.41, 0.4, 0.74]), small.low)),
      turned(grazes(within(meadowUp, [0.41, 0.3, 0.495, 0.58]), small.low)),
      grazes(within(meadowUp, [0.58, 0.335, 0.68, 0.64]), small.low),
      turned(grazes(within(meadowUp, [0.5, 0.15, 0.585, 0.4]), small.low)),
      stands(within(meadowUp, [0.68, 0.12, 0.755, 0.41]), small.high),
    ],
  },
  iceland: { near: [pair] },
  greece: {
    near: [cat],
    far: [
      rocks([0.18, 0.77, 0.275, 0.85]),
      rocks([0.266, 0.745, 0.34, 0.81]),
      rocks([0.338, 0.71, 0.405, 0.775]),
      rocks([0.404, 0.7, 0.475, 0.765]),
    ],
    farUp: [
      rocks([0.06, 0.695, 0.19, 0.745]),
      rocks([0.19, 0.68, 0.29, 0.72]),
      rocks([0.28, 0.67, 0.375, 0.71]),
      rocks([0.37, 0.66, 0.47, 0.695]),
    ],
  },
  norway: { near: [puffin([0.875, 0.68, 0.95, 0.86])], far: [rocks([0.53, 0.8, 0.615, 0.895])] },
  japan: { far: [rocks([0.31, 0.71, 0.4, 0.785])], farUp: [rocks([0.19, 0.785, 0.465, 0.86])] },
  egypt: {
    far: [rocks([0.13, 0.59, 0.21, 0.79], 0.035), rocks([0.76, 0.61, 0.86, 0.86], 0.035)],
    farUp: [rocks([0.155, 0.595, 0.365, 0.775], 0.035)],
  },
  israel: {
    near: [lizard],
    far: [ibex([0.754, 0.463, 0.828, 0.612])],
    farUp: [ibex([0.748, 0.506, 0.871, 0.611])],
  },
  tanzania: {
    near: [hyrax],
    far: [
      giraffe(giraffes[0]),
      giraffe(giraffes[1]),
      giraffe(within(plain, [0.618, 0.46, 0.82, 0.92])),
      turned(giraffe(within(plain, [0.843, 0.484, 0.975, 0.863]))),
      grazes(zebras[0], low),
      stands(zebras[1], high),
      stands(within(herd, [0.36, 0.207, 0.535, 0.605]), { head: [0.1, 0.18], neck: [0.3, 0.4] }),
      turned(stands(within(herd, [0.68, 0.143, 0.805, 0.39]), high)),
      grazes(within(herd, [0.822, 0.24, 0.972, 0.51]), low),
      turned(elephant([0.597, 0.62, 0.618, 0.647])),
      elephant([0.626, 0.622, 0.648, 0.65]),
      elephant([0.439, 0.631, 0.453, 0.648]),
      tail(
        giraffes[0],
        [
          [0.07, 0.62],
          [0.04, 0.74],
          [0.02, 0.83],
        ],
        0.042,
      ),
      tail(
        giraffes[1],
        [
          [0.06, 0.62],
          [0.03, 0.73],
          [0.005, 0.81],
        ],
        0.042,
      ),
      tail(
        zebras[0],
        [
          [0.945, 0.35],
          [0.965, 0.5],
          [0.99, 0.68],
        ],
        0.085,
      ),
      tail(
        zebras[1],
        [
          [0.935, 0.42],
          [0.955, 0.56],
          [0.985, 0.7],
        ],
        0.085,
      ),
    ],
    farUp: [
      giraffe(giraffesUp[0]),
      giraffe(giraffesUp[1]),
      giraffe(within(plainUp, [0.68, 0.43, 0.937, 0.826])),
      grazes(zebrasUp[0], low),
      stands(zebrasUp[1], high),
      turned(stands(within(herdUp, [0.656, 0.165, 0.803, 0.395]), high)),
      grazes(within(herdUp, [0.8, 0.23, 0.97, 0.47]), low),
      tail(
        giraffesUp[0],
        [
          [0.05, 0.66],
          [0.03, 0.74],
          [0.01, 0.83],
        ],
        0.042,
      ),
      tail(
        giraffesUp[1],
        [
          [0.05, 0.62],
          [0.01, 0.72],
          [-0.015, 0.83],
        ],
        0.042,
      ),
      tail(
        zebrasUp[0],
        [
          [0.95, 0.35],
          [0.965, 0.5],
          [0.99, 0.68],
        ],
        0.085,
      ),
      tail(
        zebrasUp[1],
        [
          [0.95, 0.4],
          [0.965, 0.55],
          [0.985, 0.7],
        ],
        0.085,
      ),
    ],
  },
  canada: { near: [beaver] },
  usa: { near: [squirrel] },
  madagascar: {
    near: [sifaka],
    far: [
      turned(grazes(zebus[0], zebu)),
      turned(stands(zebus[1], bull)),
      grazes(zebus[2], brown),
      tail(
        zebus[0],
        [
          [0.085, 0.45],
          [0.075, 0.6],
          [0.055, 0.7],
          [0.045, 0.8],
        ],
        0.07,
      ),
      tail(
        zebus[1],
        [
          [0.105, 0.5],
          [0.1, 0.6],
          [0.08, 0.7],
          [0.07, 0.82],
        ],
        0.068,
      ),
      tail(
        zebus[2],
        [
          [0.935, 0.45],
          [0.945, 0.56],
          [0.955, 0.65],
          [0.965, 0.75],
        ],
        0.068,
      ),
    ],
    farUp: [
      turned(grazes(zebusUp[0], zebu)),
      turned(stands(zebusUp[1], bull)),
      tail(
        zebusUp[0],
        [
          [0.06, 0.45],
          [0.055, 0.6],
          [0.035, 0.7],
          [0.025, 0.8],
        ],
        0.07,
      ),
      tail(
        zebusUp[1],
        [
          [0.065, 0.5],
          [0.06, 0.62],
          [0.04, 0.72],
          [0.035, 0.83],
        ],
        0.068,
      ),
    ],
  },
} satisfies Record<string, { near?: Creature[]; far?: Creature[]; farUp?: Creature[] }>;
