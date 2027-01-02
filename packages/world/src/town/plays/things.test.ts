import * as T from "three";
import { expect, test } from "vitest";
import type { Stage } from "../live";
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
