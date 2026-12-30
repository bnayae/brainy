import { expect, test } from "vitest";
import { height, kindOf, largest, measure, onBase, turned } from "./triangle";

test("the kind follows from the largest angle", () => {
  expect(kindOf([90, 40, 50])).toBe("right");
  expect(kindOf([28, 27, 125])).toBe("obtuse");
  expect(kindOf([62, 60, 58])).toBe("acute");
});

test.each([[[90, 40, 50]], [[45, 45, 90]], [[28, 27, 125]], [[62, 60, 58]]] as [[number, number, number]][])(
  "a triangle of %j is drawn with exactly these angles",
  (angles) => {
    for (const t of [onBase(angles, 4), turned(angles, 0, 3), turned(angles, 137, 3)])
      measure(t).forEach((a, i) => {
        expect(a).toBeCloseTo(angles[i] as number, 6);
      });
  },
);

test("turning never changes the largest angle, and the statue stands on the ground", () => {
  for (let turn = 0; turn < 360; turn += 23) {
    const t = turned([90, 35, 55], turn, 3);
    expect(largest(t).degrees).toBeCloseTo(90, 6);
    expect(Math.abs(largest(t).sweep)).toBeCloseTo(Math.PI / 2, 6);
    expect(Math.min(...t.map((p) => p[1]))).toBeCloseTo(0, 6);
  }
});

test("a roof is as high as its angles make it", () => {
  expect(height([45, 45, 90], 4)).toBeCloseTo(2, 6);
});
