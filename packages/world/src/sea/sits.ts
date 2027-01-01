import type { Bend } from "../characters/motion";

/** The bottom of the boat, where the shoes are, and how big somebody is next to it. */
export const FLOOR = -0.11;
export const SIZE = 0.9;
/** How high the hips are: from 0, standing, to 1, on the bench at the helm. `high`: where they are when one stands. */
export const seated = (high: number, k: number) => high + (0.4 - high) * k;

/** How one sits at the helm, as much as `k`. `lean`: how much the boat leans. `helm`: how much one turns it. */
export function sits(bend: Bend, k: number, t: number, lean = 0, helm = 0) {
  bend("LeftUpLeg", -74, 10, 3, k);
  bend("RightUpLeg", -80, -10, -3, k);
  bend("LeftLeg", 62, 0, 0, k);
  bend("RightLeg", 74, 0, 0, k);
  bend("LeftFoot", 8, 0, 0, k);
  // Against the side that goes down.
  bend("Spine", 5, 0, lean * 14, k);
  bend("Spine1", 3 + Math.sin(t * 1.7), 0, lean * 10, k);
  bend("Neck", -4, 0, -lean * 12, k);
  // The left hand is on the helm behind.
  bend("LeftArm", 30, 0, -14 + helm * 10, k);
  bend("LeftForeArm", -46, 0, 0, k);
  bend("RightArm", -30, 0, 8, k);
  bend("RightForeArm", -48, 0, 0, k);
}
