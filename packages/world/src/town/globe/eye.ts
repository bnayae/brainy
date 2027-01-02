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

/** Where one chooses among other countries, before the globe: in steps of the picture, which is so high (see landscape.ts). */
export const ROWS = {
  up: { x: [-34, 50, 134], y: 556, high: 780, aspect: 0.46 },
  wide: { x: [-16, 92, 200], y: 322, high: 360, aspect: 2.16 },
} as const;
/** The same places on the ground. They are always there, also while the picture is turned round. */
const places = (["up", "wide"] as const).map((which) => {
  const { x, y, high, aspect } = ROWS[which];
  const eye = new T.PerspectiveCamera();
  stand(eye, aspect, 1, 0);
  const tan = Math.tan((eye.fov * T.MathUtils.DEG2RAD) / 2) * (2 / high);
  return x.map((a) => {
    const way = new T.Vector3(a * tan, (high / 2 - y) * tan, -1).transformDirection(eye.matrixWorld);
    return eye.position.clone().addScaledVector(way, -eye.position.y / way.y);
  });
});
/** Whoever went there to choose is still at the globe. */
export const inRoom = (x: number, z: number) =>
  places.some((row) =>
    row.some((p, i) => {
      const q = row[i + 1] ?? p;
      const [u, v] = [q.x - p.x, q.z - p.z];
      const t = T.MathUtils.clamp(((x - p.x) * u + (z - p.z) * v) / (u * u + v * v || 1), 0, 1);
      return Math.hypot(p.x + u * t - x, p.z + v * t - z) < 1.9;
    }),
  );
