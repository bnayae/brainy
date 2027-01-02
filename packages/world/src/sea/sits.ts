import type { Bend } from "../characters/motion";

/** The bottom of the boat, where the shoes are, and how big somebody is next to it. */
export const FLOOR = -0.11;
export const SIZE = 0.9;
/** How high the hips are: from 0, standing, to 1, on the bench at the helm. `high`: where they are when one stands. */
export const seated = (high: number, k: number) => high + (0.52 - high) * k;

/** How one sits at the helm, as much as `k`. `lean`: how much the boat leans. `helm`: how much one turns it. */
export function sits(bend: Bend, k: number, t: number, lean = 0, helm = 0) {
  // The knees come down over the edge of the bench, and the shoes stand on the boards.
  bend("LeftUpLeg", -78, 4, 2, k);
  bend("RightUpLeg", -72, -4, -2, k);
  bend("LeftLeg", 104, 0, 0, k);
  bend("RightLeg", 92, 0, 0, k);
  bend("LeftFoot", -14, 0, 0, k);
  bend("RightFoot", -10, 0, 0, k);
  // Against the side that goes down.
  bend("Spine", 9, 0, -lean * 10, k);
  bend("Spine1", 7 + Math.sin(t * 1.7), 0, -lean * 8, k);
  bend("Neck", -11, 0, lean * 5, k);
  // The right hand is on the helm, and the left one on a rope.
  bend("RightArm", 12, 0, 16 + helm * 12, k);
  bend("RightForeArm", -52, 0, 0, k);
  bend("LeftArm", -16, 0, -4, k);
  bend("LeftForeArm", -40, 0, 0, k);
}
