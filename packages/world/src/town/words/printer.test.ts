import * as T from "three";
import { expect, test } from "vitest";
import { from, looks, NAMED, NEXT, PRESS, ROW, SHEET_AT } from "./printer";

/** Where something is on an upright phone, in its dots. */
const [WIDTH, HEIGHT] = [360, 780];
const seen = (near: boolean, [x, z]: readonly [number, number], y = 0) => {
  const { at, to, fov } = looks(near, true);
  const cam = new T.PerspectiveCamera(fov, WIDTH / HEIGHT, 0.1, 99);
  cam.position.set(...at);
  cam.lookAt(...to);
  cam.updateMatrixWorld();
  const p = new T.Vector3(x, y, z).project(cam);
  return { x: ((p.x + 1) / 2) * WIDTH, y: ((1 - p.y) / 2) * HEIGHT };
};
/** The run button with its arrows begins here, and the stick and the big button are lower. */
const CONTROLS = 590;

test("upright, the circles and both lines of their words are over the stick and the buttons", () => {
  for (const i of [-1, 0, 1]) {
    const circle = seen(false, from(i * NEXT, ROW));
    expect(circle.x).toBeGreaterThan(45);
    expect(circle.x).toBeLessThan(WIDTH - 45);
    // Two lines of words, and their middle is there.
    expect(seen(false, from(i * NEXT, NAMED)).y + 20).toBeLessThan(CONTROLS);
  }
});

test("upright, whoever arrives stands over the buttons, and under the sheet", () => {
  for (const near of [true, false]) {
    expect(seen(near, PRESS).y).toBeLessThan(640);
    expect(seen(near, PRESS, 1.7).y).toBeGreaterThan(seen(near, from(0, SHEET_AT), 0.82).y - 1);
    // The sheet begins under three lines of words, and is as wide as the phone allows.
    expect(seen(near, from(0, SHEET_AT), 4.62).y).toBeGreaterThan(160);
    for (const u of [-2.09, 2.09]) {
      const { x } = seen(near, from(u, SHEET_AT), 2.7);
      expect(x).toBeGreaterThan(20);
      expect(x).toBeLessThan(WIDTH - 20);
    }
  }
});
