import type { Shot, View } from "../town/live";
import { PLAN } from "./place";

type P = [number, number, number];
const shot = (from: P, to: P, fov: number): Shot => ({ from, to, fov });
const both = (wide: Shot, tall: Shot, more: Omit<View, "wide" | "tall"> = {}): View => ({
  wide,
  tall,
  ...more,
});
const { lift, tunnels } = PLAN;

/** From where one sees a tunnel, with whoever holds the cage before it. */
const before = (i: number): View => {
  const { x, z } = tunnels[i] as (typeof tunnels)[number];
  return both(
    shot([x - 0.75, 1.4, z + 3.88], [x + 0.3, 1.28, z + 1], 42),
    shot([x - 0.5, 1.4, z + 4.03], [x + 0.12, 1.3, z + 1], 50),
    { stand: { wide: [x + 0.5, z + 1.7, Math.PI + 1.05], tall: [x + 0.48, z + 1.7, Math.PI + 1.05] } },
  );
};

/** What the camera looks at. In a tall picture the words are over the upper fifth, and the controls over the lower one. */
export const views = {
  /** All of the hall: the shaft with the light of day, both arches, and the circles in front. */
  hall: both(shot([0.5, 2.9, 8.3], [0.45, 1.95, -5], 52), shot([0.35, 2.75, 8.5], [0.28, 2.15, -6], 62), {
    free: true,
    circles: true,
  }),
  /** It begins with those who wait for air. */
  opens: both(
    shot([3.0, 1.7, -9.3], [4.1, 1.42, -13.2], 46),
    shot([2.85, 1.75, -8.5], [3.98, 1.58, -13.2], 54),
  ),
  /** Under the shaft, where the feather falls. */
  shaft: both(
    shot([0.9, 1.7, 2.1], [-2.5, 2.2, -3.6], 50),
    shot([-0.4, 1.55, 3.0], [-2.75, 2.35, -3.6], 60),
    {
      stand: { wide: [-1.35, -2.1, Math.PI + 0.95], tall: [-1.75, -1.75, Math.PI + 0.7] },
    },
  ),
  /** Both ways at once. */
  arches: both(shot([0.7, 2.7, 1.9], [0.8, 1.9, -8], 60), shot([1.5, 2.3, 7.1], [1.3, 2.95, -6], 58), {
    stand: { wide: [-1.9, -0.6, Math.PI - 0.5], tall: [0.72, 1.7, Math.PI - 0.1] },
  }),
  /** The fire behind one arch, and the day that comes down the shaft. */
  both: both(shot([1.9, 2.4, 6.4], [-0.9, 2.1, -6], 56), shot([1.3, 2.3, 7.0], [-1.15, 2.35, -6], 62), {
    stand: { wide: [0.9, 1.4, Math.PI + 0.25], tall: [0.55, 1.5, Math.PI + 0.3] },
  }),
  /** The door that one pushes. */
  door: both(shot([3.3, 2.0, -3.7], [0.3, 1.3, -7.2], 50), shot([2.9, 2.05, -2.9], [0.55, 1.5, -7.2], 58)),
  /** Through the long arch, to those who dig: all four places, two below and two above, and each with its lantern. */
  crew: both(
    shot([3.5, 1.3, -9.0], [3.9, 1.98, -13.6], 59),
    shot([3.45, 1.0, -9.1], [3.88, 1.55, -13.6], 76),
    {
      stand: { wide: [1.9, -5.7, Math.PI - 0.5], tall: [1.9, -5.7, Math.PI - 0.5] },
    },
  ),
  /** The fire that is under the shaft of this hall now. */
  hearth: both(shot([1.0, 2.0, 2.4], [-2.2, 2.1, -3.8], 52), shot([-0.5, 1.9, 4.2], [-2.3, 2.7, -3.9], 62), {
    stand: { wide: [-0.4, -0.9, Math.PI + 0.7], tall: [-0.9, -0.2, Math.PI + 0.55] },
  }),
  toLift: both(shot([2.2, 2.2, 5.4], [6, 1.5, 2.2], 52), shot([0.2, 2.3, 4.6], [4.73, 1.7, 2.5], 60), {
    free: true,
    circles: true,
  }),
  liftAir: both(
    shot([lift.air.x - 4.7, 1.9, lift.air.z + 0.25], [lift.air.x, 1.62, lift.air.z], 46),
    shot([lift.air.x - 4.5, 1.85, lift.air.z + 0.2], [lift.air.x, 1.72, lift.air.z], 58),
    {
      stand: {
        wide: [lift.air.x - 0.25, lift.air.z, -Math.PI / 2],
        tall: [lift.air.x - 0.25, lift.air.z, -Math.PI / 2],
      },
    },
  ),
  liftSong: both(
    shot([lift.song.x + 4.7, 1.9, lift.song.z - 0.25], [lift.song.x, 1.62, lift.song.z], 46),
    shot([lift.song.x + 4.5, 1.85, lift.song.z - 0.2], [lift.song.x, 1.72, lift.song.z], 58),
    {
      stand: {
        wide: [lift.song.x + 0.25, lift.song.z, Math.PI / 2],
        tall: [lift.song.x + 0.25, lift.song.z, Math.PI / 2],
      },
    },
  ),
  song: both(shot([0.1, 2.7, 7.4], [0.05, 1.75, -5], 52), shot([0.05, 2.75, 8.3], [0, 2.1, -5.5], 62), {
    free: true,
    circles: true,
  }),
  songOpens: both(shot([-2.6, 1.9, 6.4], [0.6, 2.1, -5], 54), shot([-1.3, 1.8, 6.8], [0.2, 2.6, -5], 62)),
  /** The stone that her cage stands on. */
  table: both(shot([0.25, 1.8, 3.6], [0, 1.0, -0.6], 44), shot([0.1, 2.0, 4.0], [0, 1.08, -0.9], 53), {
    free: true,
    circles: true,
  }),
  /** She on the stone, in the middle, and the circles before her. */
  poor: both(shot([0.05, 2.2, 5.4], [0, 1.15, -1.5], 50), shot([0.03, 2.15, 7.25], [0, 1.78, -3], 58), {
    free: true,
    circles: true,
  }),
  /** Close to her on the stone, while one tries to help her. */
  helps: both(
    shot([0.7, 1.75, 1.85], [-0.15, 1.15, -0.9], 42),
    shot([0.42, 1.78, 1.95], [-0.1, 1.22, -0.9], 50),
    {
      stand: { wide: [-0.85, 0.05, Math.PI - 0.95], tall: [-0.72, 0.12, Math.PI - 0.85] },
    },
  ),
  take: both(
    shot([1.1, 1.5, 1.7], [-0.35, 1.15, -0.3], 44),
    shot([0.85, 1.5, 2.1], [-0.24, 1.24, -0.3], 50),
    {
      stand: { wide: [-0.85, 0.05, Math.PI - 0.95], tall: [-0.72, 0.12, Math.PI - 0.85] },
    },
  ),
  /** The same on the other side, where the gas hides in the left one, and both sides, where it is in the middle. */
  right: both(shot([1.3, 2.4, 1.6], [1.45, 1.35, -5.6], 52), shot([1.8, 2.6, 4.5], [1.83, 1.72, -5.8], 58), {
    free: true,
    circles: true,
  }),
  sides: both(shot([0, 2.5, 3.6], [0, 1.5, -5.6], 54), shot([0.14, 2.75, 8.0], [0.16, 2.07, -5.6], 63), {
    free: true,
    circles: true,
  }),
  /** The two tunnels where one listens, with a circle before each. */
  tunnels: both(
    shot([-1.3, 2.4, 1.6], [-1.45, 1.35, -5.6], 52),
    shot([-1.5, 2.5, 2.9], [-1.52, 1.55, -5.8], 58),
    {
      free: true,
      circles: true,
    },
  ),
  first: before(0),
  second: before(1),
  third: before(2),
  /** Close to her, back in the hall where the air is good. */
  near: both(shot([0.55, 1.08, 3.5], [0.1, 1.05, 1.2], 42), shot([0.3, 1.04, 3.5], [0.09, 1.16, 1.2], 54), {
    stand: { wide: [0.35, 1.0, 0.45], tall: [0.3, 1.0, 0.45] },
  }),
  /** All three tunnels, for the doors and the wind. */
  doors: both(shot([0, 2.5, 4.2], [0.4, 1.65, -6], 56), shot([0.1, 2.75, 7.9], [0.35, 2.05, -6], 62), {
    stand: { wide: [-1.9, 1.2, Math.PI - 0.35], tall: [-1.0, 3.1, Math.PI - 0.5] },
  }),
  /** The same, where the gas hides in the left one. */
  doorsLeft: both(shot([0, 2.5, 4.2], [-0.4, 1.65, -6], 56), shot([-0.1, 2.75, 7.9], [-0.35, 2.05, -6], 62), {
    stand: { wide: [1.9, 1.2, Math.PI + 0.35], tall: [0.5, 2.7, Math.PI + 0.5] },
  }),
} satisfies Record<string, View>;
export type ViewName = keyof typeof views;
/** Before each tunnel, from left to right. */
export const fronts = ["first", "second", "third"] as const;
