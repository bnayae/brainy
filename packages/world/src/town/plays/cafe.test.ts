import { PerspectiveCamera, Vector3 } from "three";
import { expect, test } from "vitest";
import { RADIUS } from "../../street/circles";
import { cafeAt, cafeShot, LINES, NUMBERS, SMALL } from "./cafe";

test("no two circles meet", () => {
  const far = (all: typeof NUMBERS) =>
    Math.hypot(...[0, 1].map((k) => (all[0]?.[k] ?? 0) - (all[1]?.[k] ?? 0)));
  expect(far(NUMBERS)).toBeGreaterThan(2 * RADIUS * SMALL);
  expect(far(LINES)).toBeGreaterThan(2 * RADIUS * 1.25);
});
test("wherever one stands at the board, all the circles are whole in the picture, and so is the board", () => {
  const edges = [
    ...NUMBERS.map((at) => [at, RADIUS * SMALL] as const),
    ...LINES.map((at) => [at, RADIUS * 1.25] as const),
  ].flatMap(([[x, z], r]) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [x + Math.cos(k * 0.785) * r, 0, z + Math.sin(k * 0.785) * r]),
  );
  const board = [-1.75, 1.75].flatMap((a) => [0.8, 5.4].map((y) => [cafeAt(a, 0)[0], y, cafeAt(a, 0)[1]]));
  // The Galaxy A16 upright, a narrower phone, on its side, and a desk.
  for (const aspect of [360 / 780, 320 / 740, 780 / 360, 16 / 9])
    for (const right of [-3, -1.7, 0, 1.7, 3])
      for (const near of [1.4, 2.75, 4.5]) {
        const [x, z] = cafeAt(right, near);
        const { from, to, fov } = cafeShot(x, z, aspect);
        const cam = new PerspectiveCamera(fov, aspect);
        cam.position.set(...from);
        cam.lookAt(...to);
        cam.updateMatrixWorld(true);
        for (const p of [...edges, ...board]) {
          const v = new Vector3(...(p as [number, number, number])).project(cam);
          expect(Math.abs(v.x), `${aspect} ${right} ${p}`).toBeLessThan(0.985);
          expect(Math.abs(v.y), `${aspect} ${right} ${p}`).toBeLessThan(1);
        }
      }
});
