import { fromGround, GROUNDS, WHEEL } from "@brainy/world/town/plays";

type At = keyof typeof GROUNDS;
/** How far in front of each thing the circles lie. The one in the middle calls whoever passes. */
export const LINES: Readonly<Record<At, number>> = {
  barrels: 4.5,
  boards: 3.6,
  boats: 0,
  butterfly: 4.05,
  mosaic: 3.5,
  pies: 2.45,
  towers: 3.1,
  wall: 5.9,
};
/** Who is there already stays in it: so far to both sides, and from here to there in front of it. */
const STAYS: Readonly<Record<At, readonly [side: number, from: number, to: number]>> = {
  barrels: [4.2, 0.8, 8.4],
  boards: [4, 0.3, 6],
  boats: [4.9, -2, 2],
  butterfly: [4.2, -4, 6.2],
  mosaic: [3.6, -3, 5.6],
  pies: [4, 0.8, 6],
  towers: [3.6, 0.9, 4.9],
  wall: [4, 0.6, 8.6],
};
export type Holds = (x: number, z: number, on: boolean) => boolean;
const before =
  (at: At): Holds =>
  (x, z, on) => {
    const [a, b] = fromGround(GROUNDS[at], x, z);
    const [side, from, to] = STAYS[at];
    return on ? Math.abs(a) < side && b > from && b < to : Math.hypot(a, b - LINES[at]) < 1.1;
  };
/** In front of the fountain, and where one comes to the bridge. */
export const FRONT = [WHEEL.x, 9.45] as const;
export const SHORE = [-6.4, 5] as const;
/** Whether somebody is at one of them, by its name. */
export const holds = {
  barrels: before("barrels"),
  boards: before("boards"),
  boats: before("boats"),
  bridge: (x, z, on) =>
    on ? Math.abs(x) < 7.6 && Math.abs(z - SHORE[1]) < 2.4 : Math.hypot(x - SHORE[0], z - SHORE[1]) < 1.15,
  butterfly: before("butterfly"),
  fountain(x, z, on) {
    const far = Math.hypot(x - WHEEL.x, z - WHEEL.z);
    if (!on) return far < WHEEL.r || Math.hypot(x - FRONT[0], z - FRONT[1]) < 1.2;
    return far < 7.6 || (Math.abs(x - WHEEL.x) < 5.2 && z > WHEEL.z && z < 12);
  },
  mosaic: before("mosaic"),
  pies: before("pies"),
  towers: before("towers"),
  wall: before("wall"),
} satisfies Record<string, Holds>;
/** Whether somebody is at any of them. */
export const atAny: Holds = (x, z, on) => Object.values(holds).some((h) => h(x, z, on));
