// node --test walk.test.mjs STREET.json   Every door can be reached on foot from where the player starts, and nobody walks through a wall or a stall.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BODY, stand } from "./walk.js";

const { walk, doors, begin = [1.2, 7] } = JSON.parse(readFileSync(process.env.STREET, "utf8"));
const G = 0.2,
  free = (x, z) => {
    const [a, b] = stand(walk, x, z);
    return Math.hypot(a - x, b - z) < 1e-6;
  };
const seen = new Set(),
  todo = [[Math.round(begin[0] / G), Math.round(begin[1] / G)]];
while (todo.length) {
  const [i, j] = todo.pop(),
    k = `${i},${j}`;
  if (seen.has(k) || !free(i * G, j * G)) continue;
  seen.add(k);
  todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
}
test("every door can be reached", () => {
  assert.ok(doors.length > 0);
  for (const [x, z, t] of doors) {
    const near = [...seen].some((k) => {
      const [i, j] = k.split(",").map(Number);
      return Math.hypot(i * G - x - Math.sin(t) * BODY, j * G - z - Math.cos(t) * BODY) < 0.45;
    });
    assert.ok(near, `the door at ${x}, ${z} can't be reached`);
  }
});
test("nobody ends up inside anything", () => {
  for (const k of seen) {
    const [i, j] = k.split(",").map(Number),
      x = i * G,
      z = j * G;
    assert.ok(x >= walk.room[0] + BODY - 1e-6 && x <= walk.room[1] - BODY + 1e-6);
    assert.ok(z >= walk.room[2] + BODY - 1e-6 && z <= walk.room[3] - BODY + 1e-6);
  }
  for (const [x, z] of walk.boxes) assert.ok(!free(x, z));
  for (const [x, z] of walk.posts) assert.ok(!free(x, z));
});
