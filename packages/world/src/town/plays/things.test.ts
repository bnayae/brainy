import * as T from "three";
import { expect, test } from "vitest";
import type { Stage } from "../live";
import { asideOf } from "./boards";
import { bright, flat, Many } from "./things";

const stage = { calm: true } as Stage;
const many = () => new Many(stage, flat(1, 1), bright(new T.Texture()), 4);
/** Whether one sees any of them from here, looking along -z. */
const sees = (m: Many, x: number, z: number) => {
  const eye = new T.PerspectiveCamera(50, 1, 0.1, 100);
  eye.position.set(x, 0, z);
  eye.updateMatrixWorld();
  const view = new T.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  return new T.Frustum().setFromProjectionMatrix(view).intersectsObject(m.mesh);
};

test("many of one thing are drawn only where one of them is", () => {
  const m = many();
  expect(m.mesh.frustumCulled).toBe(true);
  m.put(1, { x: 20, y: 0, z: -5 });
  m.step(0.1);
  expect(sees(m, 20, 0)).toBe(true);
  // Those that aren't there don't make it reach back to the middle of the street.
  expect(sees(m, 0, 0)).toBe(false);
});

test("what goes somewhere else is seen there, and no more where it was", () => {
  const m = many();
  m.put(0, { x: 0, y: 0, z: -5 });
  m.step(0.1);
  expect(sees(m, 0, 0)).toBe(true);
  m.send(0, { x: 30, y: 0, z: -5 });
  m.step(1);
  expect(sees(m, 0, 0)).toBe(false);
  expect(sees(m, 30, 0)).toBe(true);
});

test("the name of a board that waits is written where nobody who stands in a circle hides it", () => {
  for (const [middle, wide] of [
    [0, 5.6],
    [-1.4, 2.8],
  ] as const) {
    const x = middle + asideOf(middle, wide);
    for (const pad of [-1.7, 0, 1.7]) expect(Math.abs(x - pad)).toBeGreaterThan(0.6);
    expect(Math.abs(x - middle)).toBeLessThan(wide / 2 - 0.35);
  }
  // On a small one there is no room but in the middle.
  expect(asideOf(-2.3, 0.9)).toBe(0);
  expect(asideOf(-1.75, 2.1)).toBe(0);
});
