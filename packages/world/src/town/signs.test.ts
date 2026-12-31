import { PerspectiveCamera, Vector3 } from "three";
import { expect, test } from "vitest";
import type { PlaceData } from "./data";
import { pointedAt, type Sign } from "./signs";

const sign = (to: string, z: number): Sign => ({
  to,
  at: new Vector3(0, 3.6, z),
  turn: 0,
  wide: 2.4,
  high: 0.8,
  gate: true,
});
const data = { hole: { reach: [1.2], middle: 1.9 }, walk: { solids: [] } } as unknown as PlaceData;

test("the ring that one has just come out of, right before the eye, isn't what a finger points at", () => {
  const eye = new PerspectiveCamera(66, 360 / 780, 0.1, 900);
  eye.position.set(0, 2, 10);
  eye.lookAt(0, 2, 0);
  eye.updateMatrixWorld();
  const at = (signs: Sign[]) => pointedAt(signs, data, eye, [180, 390], [360, 780])?.to;
  expect(at([sign("behind", 8.4)])).toBeUndefined();
  expect(at([sign("behind", 8.4), sign("ahead", 0)])).toBe("ahead");
});
