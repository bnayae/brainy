import type { Build } from "./form";
import type { Ride } from "./soar";

/** Colours of a bird. */
export interface Coat {
  /** Its line of ink, where the one of all drawings would be too hard on it. */
  ink?: string;
  /** Its back and belly, and its wing above: the small feathers, and the long ones behind them. */
  back: string;
  belly: string;
  above: string;
  behind: string;
  below: string;
  /** The long feathers at the end of its wings, and its tail. */
  ends: string;
  /** From 0 to 1: how much the inner ones of them have the colour of the wing instead. */
  inner: number;
  tail: string;
  collar: string;
  /** The top of its head, and around its eye. */
  crown: string;
  /** At the neck, and towards the beak. */
  head: readonly [neck: string, face: string];
  beak: string;
  leg: string;
  eye: string;
  /** A patch behind the front edge, under the wing: how broad at the body and at the hand, in parts of the wing. */
  patch: { color: string; root: number; hand: number };
  /** A band over the wing: from and to, from its front edge (0) to its back (1), and how far out it goes. */
  band: { color: string; from: number; to: number; out: number };
}
export interface Bird {
  build: Build;
  coat: Coat;
  ride: Ride;
}

const VULTURE: Build = {
  arm: [0.2, 0.31, 0.14],
  ahead: [0.22, -0.1, -0.3],
  broad: [0.37, 0.05, 0.17],
  arms: 14,
  fingers: {
    long: [0.33, 0.385, 0.405, 0.4, 0.37, 0.33, 0.29, 0.255, 0.23],
    wide: 0.064,
    fan: 1.02,
    narrow: 0.5,
  },
  tail: { long: 0.33, wide: 0.066, many: 12, fan: 0.66, from: -0.235 },
  body: [
    [-0.32, 0.006, 0.02, 0.008],
    [-0.26, 0.002, 0.046, 0.026],
    [-0.18, -0.006, 0.06, 0.046],
    [-0.1, -0.02, 0.073, 0.068],
    [-0.02, -0.032, 0.086, 0.091],
    [0.06, -0.032, 0.093, 0.103],
    [0.125, -0.014, 0.085, 0.088],
    [0.175, 0.004, 0.06, 0.06],
    [0.215, 0.014, 0.038, 0.038],
  ],
  collar: [
    [0.15, 0, 0.066, 0.062],
    [0.18, 0.01, 0.056, 0.054],
    [0.21, 0.016, 0.044, 0.043],
    [0.232, 0.018, 0.033, 0.033],
  ],
  ruff: { many: 54, long: 0.064, wide: 0.0165, out: 0.9 },
  head: [
    [0.205, 0.014, 0.031, 0.032],
    [0.238, 0.018, 0.0305, 0.032],
    [0.266, 0.022, 0.037, 0.039],
    [0.296, 0.023, 0.04, 0.041],
    [0.322, 0.017, 0.031, 0.032],
    [0.342, 0.01, 0.019, 0.021],
  ],
  beak: [
    [0.33, 0.01, 0.0165, 0.0185],
    [0.354, 0.008, 0.0145, 0.0172],
    [0.379, 0.001, 0.01, 0.0128],
    [0.394, -0.015, 0.003, 0.004],
  ],
  leg: [
    [-0.285, -0.051, 0.004, 0.003],
    [-0.25, -0.056, 0.013, 0.007],
    [-0.19, -0.064, 0.008, 0.007],
    [-0.13, -0.07, 0.011, 0.01],
  ],
  neck: [0.2, 0.014, 0],
  root: [0.078, 0.029, 0.022],
};
/** It soars for a very long time with its wings nearly flat and still, and beats them slowly and deep. */
const SOARS: Ride = {
  wide: 1.5,
  deep: 3.1,
  round: 17,
  leans: 0.44,
  rests: 23,
  beats: 2,
  beat: 1.55,
  rise: [0.11, -0.075, 0.09],
  deepens: 1,
  curl: 0.56,
};
const NONE = { color: "#000000", from: 2, to: 2, out: 0 } as const;

/**
 * The birds that fly in our places. Each is built as it is: a new one is added here, and nowhere a drawing that is moved.
 * How they look and fly: nps.gov/pinn (condor viewing tips), mbr-pwrc.usgs.gov (California condor).
 */
export const birds = {
  /** The California condor: black, with a long white patch under each wing, and a bare head in orange. */
  condor: {
    build: VULTURE,
    ride: SOARS,
    coat: {
      back: "#2a272e",
      belly: "#2a272e",
      above: "#2a272e",
      behind: "#4b3e38",
      below: "#54413a",
      ends: "#3d3232",
      inner: 0,
      tail: "#332f38",
      collar: "#1c191f",
      crown: "#2b1d1c",
      head: ["#d98a86", "#e8862c"],
      beak: "#e9dfc8",
      leg: "#bca59e",
      eye: "#380407",
      patch: { color: "#e0d2a8", root: 1, hand: 0.68 },
      band: { color: "#8d837d", from: 0.9, to: 1, out: 0.5 },
    },
  },
  /** The Andean condor: black, with a white collar, and white over the back half of its wings. */
  andes: {
    build: VULTURE,
    ride: SOARS,
    coat: {
      back: "#2a272e",
      belly: "#2a272e",
      above: "#2a272e",
      behind: "#e4e1df",
      below: "#2c282f",
      ends: "#2b272e",
      inner: 0,
      tail: "#2b272e",
      collar: "#f5f1ec",
      crown: "#3a2b2b",
      head: ["#9a5a50", "#6d4745"],
      beak: "#e4d9bf",
      leg: "#6f6667",
      eye: "#38201c",
      patch: { color: "#000000", root: 0, hand: 0 },
      band: { color: "#eeebe8", from: 0.6, to: 1, out: 0.88 },
    },
  },
  /** A golden eagle: brown, with gold at its neck. It holds its wings a little up, and has a longer tail. */
  eagle: {
    build: {
      ...VULTURE,
      broad: [0.32, 0.07, 0.14],
      fingers: {
        long: [0.31, 0.375, 0.4, 0.39, 0.35, 0.3, 0.255, 0.23, 0.21],
        wide: 0.062,
        fan: 1.05,
        narrow: 0.52,
      },
      tail: { long: 0.38, wide: 0.07, many: 12, fan: 0.5, from: -0.22 },
      collar: [
        [0.13, -0.004, 0.072, 0.07],
        [0.165, 0.006, 0.063, 0.061],
        [0.2, 0.014, 0.052, 0.05],
        [0.225, 0.017, 0.045, 0.043],
      ],
      ruff: { many: 42, long: 0.07, wide: 0.018, out: 0.2 },
      head: [
        [0.19, 0.012, 0.047, 0.045],
        [0.225, 0.018, 0.0465, 0.045],
        [0.255, 0.021, 0.046, 0.045],
        [0.282, 0.019, 0.04, 0.039],
        [0.304, 0.012, 0.028, 0.028],
        [0.318, 0.006, 0.017, 0.018],
      ],
      beak: [
        [0.306, 0.008, 0.0165, 0.0195],
        [0.328, 0.006, 0.0135, 0.0165],
        [0.348, -0.002, 0.009, 0.0115],
        [0.358, -0.017, 0.002, 0.003],
      ],
    },
    ride: { ...SOARS, rise: [0.17, -0.06, 0.08], rests: 19, beats: 4, beat: 0.8, deepens: 0.85 },
    coat: {
      back: "#57402f",
      belly: "#4a3527",
      above: "#7a5b3e",
      behind: "#4c392b",
      below: "#5a4230",
      ends: "#3a2c24",
      inner: 0,
      tail: "#54402f",
      collar: "#a87a42",
      crown: "#8f6636",
      head: ["#b98745", "#7d5a38"],
      beak: "#3b3637",
      leg: "#d9a83c",
      eye: "#3a1d08",
      patch: { color: "#7a5c40", root: 1, hand: 0.68 },
      band: NONE,
    },
  },
  /** A gull: long narrow wings that are bent at the wrist and end in a black point. It beats them, and then glides. */
  gull: {
    build: {
      arm: [0.19, 0.29, 0.19],
      ahead: [0.42, -0.24, -0.5],
      broad: [0.225, 0.025, 0.08],
      arms: 14,
      fingers: {
        long: [0.37, 0.355, 0.325, 0.29, 0.255, 0.225, 0.2, 0.18, 0.165],
        wide: 0.05,
        fan: 0.98,
        narrow: 0.95,
      },
      tail: { long: 0.25, wide: 0.07, many: 12, fan: 0.45, from: -0.29 },
      ruff: { many: 0, long: 0, wide: 0, out: 0 },
      body: [
        [-0.37, 0.004, 0.012, 0.01],
        [-0.3, 0, 0.045, 0.036],
        [-0.2, -0.008, 0.08, 0.068],
        [-0.08, -0.018, 0.106, 0.094],
        [0.04, -0.02, 0.113, 0.103],
        [0.14, -0.012, 0.102, 0.093],
        [0.22, 0.004, 0.08, 0.075],
        [0.27, 0.014, 0.066, 0.064],
      ],
      collar: [
        [0.24, 0.01, 0.07, 0.067],
        [0.265, 0.014, 0.0685, 0.066],
        [0.29, 0.018, 0.064, 0.062],
        [0.31, 0.02, 0.055, 0.054],
      ],
      head: [
        [0.28, 0.018, 0.06, 0.058],
        [0.31, 0.021, 0.062, 0.061],
        [0.34, 0.023, 0.061, 0.06],
        [0.37, 0.021, 0.052, 0.051],
        [0.395, 0.015, 0.035, 0.035],
        [0.41, 0.01, 0.018, 0.02],
      ],
      beak: [
        [0.4, 0.008, 0.0165, 0.02],
        [0.43, 0.005, 0.013, 0.016],
        [0.465, 0, 0.01, 0.0145],
        [0.485, -0.012, 0.003, 0.004],
      ],
      leg: [
        [-0.37, -0.034, 0.006, 0.003],
        [-0.33, -0.04, 0.016, 0.006],
        [-0.27, -0.052, 0.008, 0.007],
        [-0.2, -0.066, 0.011, 0.01],
      ],
      neck: [0.26, 0.014, 0],
      root: [0.1, 0.03, 0.03],
    },
    ride: {
      wide: 1.5,
      deep: 2,
      round: 11,
      leans: 0.36,
      rests: 6.5,
      beats: 6,
      beat: 0.52,
      rise: [0.34, -0.3, -0.1],
      deepens: 0.78,
      curl: 0.12,
    },
    coat: {
      ink: "#515c72",
      back: "#a9b4c4",
      belly: "#f7f5f2",
      above: "#a9b4c4",
      behind: "#b9c2cf",
      below: "#eceae8",
      ends: "#33323a",
      inner: 1,
      tail: "#f7f5f2",
      collar: "#f7f5f2",
      crown: "#e9e6e4",
      head: ["#fbf9f6", "#fbf9f6"],
      beak: "#f0b32e",
      leg: "#e7a08f",
      eye: "#26201c",
      patch: { color: "#000000", root: 0, hand: 0 },
      band: NONE,
    },
  },
} satisfies Record<string, Bird>;
export type BirdKind = keyof typeof birds;
