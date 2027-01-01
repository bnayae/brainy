import * as T from "three";
import { expect, test } from "vitest";
import { boxOf, cornersOf, reflected } from "./reflected";

const box = (x: number, z: number, size = 1, [low, high] = [0, 2]) =>
  new T.Box3(new T.Vector3(x - size, low, z - size), new T.Vector3(x + size, high, z + size));

const around = ({ min, max }: T.Box3, wave = 0.007) => ({
  corners: [min.x, max.x].flatMap((x) => [min.z, max.z].map((z) => ({ x, z }))),
  wave: { side: wave, up: wave },
});
const canal = around(new T.Box3(new T.Vector3(-30, 0, -12), new T.Vector3(30, 0, -10)));
const pool = around(box(8, -12, 2));
const eye = { at: { x: 0, y: 3, z: 0 }, to: { x: 0, z: -1 } };

test("what stands behind the water is seen in it, and what stands before it isn't", () => {
  expect(reflected(canal, box(0, -14), eye)).toBe(true);
  expect(reflected(canal, box(0, -11), eye)).toBe(true);
  expect(reflected(canal, box(0, -5), eye)).toBe(false);
  // From the other side it is the other way round.
  const back = { at: { x: 0, y: 3, z: -24 }, to: { x: 0, z: 1 } };
  expect(reflected(canal, box(0, -17), back)).toBe(false);
  expect(reflected(canal, box(0, -5), back)).toBe(true);
});

test("a pool shows only what is on its side", () => {
  expect(reflected(pool, box(14, -20), eye)).toBe(true);
  expect(reflected(pool, box(-6, -20), eye)).toBe(false);
});

test("beside a canal that runs along the street only what is across it is seen in it", () => {
  const along = around(new T.Box3(new T.Vector3(-4, 0, -90), new T.Vector3(4, 0, 20)));
  const walks = { ...eye, at: { x: 7, y: 2, z: 19 } };
  expect(reflected(along, box(-6, -8), walks)).toBe(true);
  expect(reflected(along, box(7, -8), walks)).toBe(false);
  expect(reflected(along, box(16, -8), walks)).toBe(false);
});

test("what lies on the ground isn't seen in water, and what is high is seen only from farther away", () => {
  expect(reflected(canal, box(0, -14, 1, [0, 0.05]), eye)).toBe(false);
  expect(reflected(canal, box(0, -14, 1, [9, 11]), eye)).toBe(false);
  expect(reflected(canal, box(0, -70, 1, [9, 11]), eye)).toBe(true);
});

test("a canal far away is only a thin line, and no single thing is seen in it", () => {
  const far = { ...eye, at: { x: 0, y: 2, z: 30 } };
  expect(reflected(canal, box(0, -14), far)).toBe(false);
  expect(reflected(canal, box(0, -14), { ...far, at: { x: 0, y: 2, z: 2 } })).toBe(true);
});

test("when one stands in the middle of it, everything is drawn", () => {
  const over = { at: { x: 0, y: 3, z: -11 }, to: { x: 0, z: -1 } };
  expect(reflected(canal, box(0, -14), over)).toBe(true);
  expect(reflected(canal, box(0, -11), over)).toBe(true);
  const beside = { at: { x: 0, y: 3, z: 20 }, to: { x: 0, z: 1 } };
  expect(reflected(canal, box(0, -14), beside)).toBe(false);
});

test("it agrees with the light itself: whatever a light from the water reaches is drawn", () => {
  let n = 7;
  const random = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
  for (let i = 0; i < 4000; i++) {
    const at = { x: random() * 40 - 20, y: 1 + random() * 8, z: random() * 40 - 20 };
    const turn = random() * 7;
    const to = { x: Math.sin(turn), z: Math.cos(turn) };
    const wet = box(random() * 40 - 20, random() * 40 - 20, 1 + random() * 5, [0, 0]);
    const from = {
      x: wet.min.x + random() * (wet.max.x - wet.min.x),
      z: wet.min.z + random() * (wet.max.z - wet.min.z),
    };
    // Only water that is before the eye, and wide enough for a thing to be seen in it.
    if ((from.x - at.x) * to.x + (from.z - at.z) * to.z < 0.5) continue;
    if (Math.hypot(from.x - at.x, from.z - at.z) > 2.5 * at.y) continue;
    const on = 1 + random() * 3;
    const point = new T.Vector3(at.x + (from.x - at.x) * on, at.y * (on - 1), at.z + (from.z - at.z) * on);
    if (point.y < 0.2) continue;
    const thing = new T.Box3().setFromCenterAndSize(
      point,
      new T.Vector3(random() * 3, random() * 0.3, random() * 3),
    );
    expect(reflected(around(wet, 0), thing, { at, to }), `${i}`).toBe(true);
  }
});

test("a box stands around many of one thing, and only the water that is drawn counts", () => {
  const many = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 2);
  many.setMatrixAt(0, new T.Matrix4().makeTranslation(4, 0, 0));
  many.setMatrixAt(1, new T.Matrix4().makeTranslation(-4, 0, 0));
  expect(boxOf(many)?.max.x).toBeCloseTo(4.5);
  many.setMatrixAt(0, new T.Matrix4().makeTranslation(9, 0, 0));
  many.instanceMatrix.needsUpdate = true;
  expect(boxOf(many)?.max.x).toBeCloseTo(9.5);
  const moved = new T.Mesh(new T.BoxGeometry(1, 1, 1));
  moved.frustumCulled = false;
  expect(boxOf(moved)).toBeNull();
  const water = new T.Mesh(new T.PlaneGeometry(2, 2, 2, 1));
  water.geometry.setIndex([0, 3, 1]);
  expect(Math.max(...cornersOf(water).map((p) => p.x))).toBeCloseTo(0);
});
