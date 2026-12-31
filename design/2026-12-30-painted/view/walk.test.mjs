// AREA=area.json node --test walk.test.mjs   Every door can be reached on foot from where the player starts, and nobody walks through a wall or a stall.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BODY, camera, clear, eyeAt, follow, height, round, stand, steer } from "./walk.js";

const { walk, doors, start: begin } = JSON.parse(readFileSync(process.env.AREA, "utf8"));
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
// a large area is looked at in as many places as a small one, further apart
const some = (n) => {
  const step = Math.max(n, Math.floor(seen.size / 1500));
  return [...seen].filter((_, i) => i % step === 0);
};
test("every door can be reached", () => {
  assert.ok(doors.length > 0);
  for (const [x, z, t] of doors) {
    // up to the door itself, or up to its step or its frame when it has one
    let near = 9;
    for (let i = Math.floor((x - 1.6) / G); i * G < x + 1.6; i++)
      for (let j = Math.floor((z - 1.6) / G); j * G < z + 1.6; j++)
        if (seen.has(`${i},${j}`))
          near = Math.min(near, Math.hypot(i * G - x - Math.sin(t) * BODY, j * G - z - Math.cos(t) * BODY));
    assert.ok(near < 1.1, `the door at ${x}, ${z} can't be reached: ${near.toFixed(2)} m`);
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
test("steps and bridges can be climbed, and end where they began", () => {
  for (const [x0, x1, z0, z1, rise, , count] of walk.arches ?? []) {
    const z = (z0 + z1) / 2;
    assert.ok(height(walk, (x0 + x1) / 2, z) > rise * 0.9);
    assert.ok(height(walk, x0 + 0.05, z) < 0.3 && height(walk, x1 - 0.05, z) < 0.3);
    // the ground is as flat as each stone step, so her feet are on it and not over it
    const deep = (x1 - x0) / count;
    for (let k = 0; k < count; k++)
      assert.equal(height(walk, x0 + (k + 0.05) * deep, z), height(walk, x0 + (k + 0.95) * deep, z));
    for (let x = x0 + 0.1; x < x1; x += 0.2)
      assert.ok(free(Math.round(x / G) * G, z), `the bridge is closed at ${x}`);
  }
  for (const [x, z, steps] of walk.rounds ?? [])
    assert.equal(height(walk, x, z + steps[0][0] - 0.1), steps[0][1]);
});
test("the camera always finds room to show her", () => {
  let near = 0,
    n = 0;
  for (const k of some(23)) {
    const [x, z] = k.split(",").map((v) => +v * G),
      y = height(walk, x, z);
    for (let a = 0; a < 6.28; a += 0.785) {
      n++;
      if (camera(walk, x, y, z, a + round(walk, x, y, z, a, 0.02, 5.2), 0.02, 5.2) < 1.2) near++;
    }
  }
  // and in the corners, where there are walls on two sides
  const [x0, x1, z0, z1] = walk.room;
  for (const cx of [x0, x1])
    for (const cz of [z0, z1]) {
      const [x, z] = stand(walk, cx, cz),
        y = height(walk, x, z);
      for (let a = 0; a < 6.28; a += 0.2) {
        n++;
        if (camera(walk, x, y, z, a + round(walk, x, y, z, a, 0.02, 5.2), 0.02, 5.2) < 1.2) near++;
      }
    }
  assert.ok(near / n < 0.004, `too close in ${near} of ${n}`);
});
test("turning all the way round never leaves the camera close to her for long", () => {
  const [x0, x1, z0, z1] = walk.room,
    spots = [[x0, z0], [x0, z1], [x1, z0], [x1, z1], ...doors];
  for (const [px, pz] of spots)
    for (const speed of [1.6, -1.6, 4.8]) {
      const [x, z] = stand(walk, px, pz),
        y = height(walk, x, z),
        eye = { back: 5.2, aside: 0, goal: 0 };
      let near = 0;
      for (let i = 0; i < 260; i++) {
        follow(walk, eye, x, y, z, (Math.max(0, i - 30) / 30) * speed, 0.02, 5.98, 1 / 30);
        near = i > 30 && eye.back < 1 ? near + 1 / 30 : 0;
        assert.ok(near < 0.75, `${near.toFixed(2)} s at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
});
test("the camera stays off her back when she walks into a wall", () => {
  const [bx, bz, byaw] = begin,
    dt = 1 / 30;
  for (const [sx, sy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ])
    for (const yaw of [byaw, byaw + 1.57, byaw + 3.14, byaw + 4.71, byaw + 0.6]) {
      const eye = { back: 5.2, aside: 0, goal: 0 };
      let [x, z] = [bx, bz],
        near = 0,
        lift = height(walk, x, z);
      for (let i = 0; i < 520; i++) {
        const to = steer(eye, sx, sy, yaw);
        [x, z] = stand(walk, x + Math.sin(to) * 5.2 * dt, z + Math.cos(to) * 5.2 * dt);
        lift += (height(walk, x, z) - lift) * (1 - Math.exp(-dt * 14));
        follow(walk, eye, x, lift, z, yaw, 0.02, 5.98, dt);
        near = eye.back < 1 ? near + dt : 0;
        assert.ok(near < 0.5, `${near.toFixed(2)} s at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
});
test("the camera never stands in anything, wherever she is and wherever she looks", () => {
  for (const k of some(19)) {
    const [x, z] = k.split(",").map((v) => +v * G),
      y = height(walk, x, z);
    for (let a = 0; a < 6.28; a += 0.52)
      for (const pitch of [-0.3, 0.02, 0.35]) {
        const d = camera(walk, x, y, z, a, pitch, 6),
          e = eyeAt(walk, x, y, z, a, pitch, d),
          under = walk.solids.filter((q) => !clear({ ...walk, solids: [q] }, x, y + 1.55, z));
        assert.ok(d < 0.1 || clear(walk, ...e, under), `the camera is in a wall: ${x} ${z} ${a} ${pitch}`);
      }
  }
});
test("she never stands in what stops the camera, unless it is only over her head", () => {
  for (const k of some(5)) {
    const [x, z] = k.split(",").map((v) => +v * G),
      y = height(walk, x, z),
      low = walk.solids.filter((q) => q[5] < 1);
    assert.ok(
      clear({ ...walk, room: [-1e3, 1e3, -1e3, 1e3], solids: low }, x, y + 1.55, z),
      `inside something at ${x}, ${z}`,
    );
  }
});
// what is under a point of a bridge, without the steps
const deck = ([x0, x1, z0, z1, rise, base], x, z) =>
  x > x0 && x < x1 && z > z0 && z < z1
    ? base + rise * Math.max(0, Math.sin((Math.PI * (x - x0)) / (x1 - x0))) ** 0.8
    : 0;
test("on a bridge and beside it the camera is always over the deck, and sees her", () => {
  for (const arch of walk.arches ?? []) {
    const [x0, x1, z0, z1] = arch,
      wide = 0.37 * walk.arches.length;
    for (let px = x0 - 7; px <= x1 + 7; px += wide)
      for (const pz of [(z0 + z1) / 2, z0 + 0.6, z1 - 0.6]) {
        const [x, z] = stand(walk, px, pz),
          y = height(walk, x, z);
        for (let a = 0; a < 6.28; a += 0.26)
          for (const pitch of [-0.55, -0.3, 0.02, 0.4]) {
            const yaw = a + round(walk, x, y, z, a, pitch, 5.98),
              e = eyeAt(walk, x, y, z, yaw, pitch, camera(walk, x, y, z, yaw, pitch, 5.98)),
              where = `she ${x.toFixed(2)}, ${z.toFixed(2)}, eye ${e.map((v) => v.toFixed(2))}, ${a.toFixed(2)} ${pitch}`;
            assert.ok(e[1] > deck(arch, e[0], e[2]) + 0.3, `under the deck: ${where}`);
            // from just over her shoes to the eye nothing of the deck is in the way
            for (let k = 0.1; k < 1; k += 0.05) {
              const at = [0, 1, 2].map((i) => [x, y + 0.3, z][i] * (1 - k) + e[i] * k);
              assert.ok(at[1] > deck(arch, at[0], at[2]), `the deck hides her: ${where}`);
            }
          }
      }
  }
});
test("she crosses every bridge both ways, and the picture never jumps", () => {
  const dt = 1 / 30;
  for (const [x0, x1, z0, z1] of walk.arches ?? [])
    for (const way of [1, -1])
      for (const pitch of [-0.55, -0.2, 0.02, 0.4]) {
        const yaw = -way * (Math.PI / 2),
          eye = { back: 5.2, aside: 0, goal: 0 },
          goal = way > 0 ? x1 : x0;
        let [x, z] = [way > 0 ? x0 - 0.6 : x1 + 0.6, (z0 + z1) / 2],
          lift = height(walk, x, z),
          last = null;
        for (let i = 0; i < 200 && (goal - x) * way > 0; i++) {
          [x, z] = stand(walk, x + way * 5.2 * dt, z);
          lift += (height(walk, x, z) - lift) * (1 - Math.exp(-dt * 14));
          follow(walk, eye, x, lift, z, yaw, pitch, 5.98, dt);
          const e = eyeAt(walk, x, lift, z, yaw + eye.aside, pitch, eye.back);
          if (last && i > 3) assert.ok(Math.abs(e[1] - last) < 0.25, `a jump of ${e[1] - last} at ${x}`);
          last = e[1];
        }
        assert.ok((goal - x) * way <= 0, `she stops at ${x}`);
      }
});
