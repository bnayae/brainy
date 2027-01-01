import * as T from "three";
import { MIDDLE } from "./ball";

/** From which side one looks at the globe: 0 is from z. */
export const SIDE = -0.55;
export const BACK = new T.Vector3(Math.sin(SIDE), 0, Math.cos(SIDE));
export const RIGHT = new T.Vector3(Math.cos(SIDE), 0, -Math.sin(SIDE));
const mix = T.MathUtils.lerp;

/**
 * Puts the eye where it stands: near while one looks for a country, further away when its landscape is there (`open`, from
 * 0 to 1). How near one came to the globe itself is added by the gaze (gaze.ts).
 */
export function stand(eye: T.PerspectiveCamera, aspect: number, open: number, sway: number) {
  const up = aspect < 1;
  // A very narrow picture still holds the whole globe.
  const far = (up ? mix(16, 21.5, open) : mix(13.2, 15.6, open)) * Math.max(1, 0.45 / aspect);
  eye.fov = up ? 50 : 40;
  eye.aspect = aspect;
  eye.near = 0.25;
  eye.far = 900;
  eye.position
    .copy(MIDDLE)
    .addScaledVector(BACK, far)
    .addScaledVector(RIGHT, sway * 1.6);
  eye.position.y = up ? 3.3 : 3.1;
  const at = MIDDLE.clone().addScaledVector(RIGHT, sway * 0.25);
  at.y = up ? mix(2.95, 3.75, open) : mix(4.12, 3.95, open);
  eye.lookAt(at);
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld(true);
}
