import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { type Crossing, Crossings, farFrom, Glance, REACH, towards } from "./crossings";
import { type Body, rayOf, touched } from "./signs";
import type { Walk } from "./walk";

const ring = (to: string, x: number, z = 0, more: Partial<Crossing> = {}): Crossing => ({
  to,
  x,
  z,
  turn: 0,
  wide: 1.8,
  deep: 0.24,
  light: "along",
  ...more,
});
const round = (to: string, x: number, z = 0): Crossing =>
  ring(to, x, z, { wide: 1, deep: 1, light: "around" });

describe("what somebody is at", () => {
  test("is open from as far away on every side, however it is turned", () => {
    for (const turn of [0, 0.7, 2.4]) {
      const c = ring("a", 5, 5, { turn });
      const [s, k] = [Math.sin(turn), Math.cos(turn)];
      // Before it, behind it, and at both of its ends.
      for (const [a, b] of [
        [0, 2.24],
        [0, -2.24],
        [3.8, 0],
        [-3.8, 0],
      ] as const)
        expect(farFrom(c, 5 + a * k + b * s, 5 - a * s + b * k)).toBeCloseTo(2, 5);
    }
  });
  test("is told once for each time one comes, and stays until one has really gone", () => {
    const all = new Crossings([round("a", 0)]);
    expect(all.step(0, 9)).toBeUndefined();
    expect(all.step(0, 1 + REACH - 0.1)).toMatchObject({ to: { to: "a" }, met: false });
    expect(all.step(0, 1 + REACH + 0.3)).toBeUndefined();
    expect(all.chosen?.to).toBe("a");
    expect(all.step(0, 1 + REACH + 0.8)).toBeNull();
    expect(all.step(0, 2)).toMatchObject({ met: false });
  });
  test("is the nearest of several, and doesn't jump between two that are as far away", () => {
    const all = new Crossings([round("a", -2.5), round("b", 2.5)]);
    all.step(-0.5, 2);
    expect(all.chosen?.to).toBe("a");
    expect(all.near.map((c) => c.to).sort()).toEqual(["a", "b"]);
    expect(all.step(0.1, 2)).toBeUndefined();
    expect(all.step(1.5, 2)).toMatchObject({ to: { to: "b" }, met: false });
    // It was looked at already, so nobody turns to it once more.
    expect(all.step(-1.5, 2)).toMatchObject({ to: { to: "a" }, met: true });
  });
  test("is the one that somebody stands before, not the one they came past", () => {
    // Two doors of the yard of chalk, as they stand there.
    const past = ring("geometry", 2.95, -5.7, { turn: -0.78, wide: 1.65, deep: 0.1 });
    const here = ring("fractions", 1.75, -11.4, { turn: -0.16, wide: 1.45, deep: 0.1 });
    const all = new Crossings([past, here]);
    all.step(1, -5.5);
    expect(all.chosen?.to).toBe("geometry");
    all.step(1.44, -9.2);
    expect(all.chosen?.to).toBe("fractions");
  });
  test("in a place to choose from, the button means one of them from far away", () => {
    const all = new Crossings([-6, -2, 2, 6].map((x) => ring(`${x}`, x, 0, { calls: 17, wide: 1 })));
    all.step(0, 12);
    // From left to right, and then round again.
    const order = all.near.map((c) => c.to);
    const first = order.indexOf("-6");
    expect([...order.slice(first), ...order.slice(0, first)]).toEqual(["-6", "-2", "2", "6"]);
    while (all.chosen?.to !== "6") all.next();
    expect(all.step(0, 8)).toBeUndefined();
    // Whoever walks up to another one after all wants that one.
    expect(all.step(-6, 1)).toMatchObject({ to: { to: "-6" } });
    expect(all.step(-2, 1)).toMatchObject({ to: { to: "-2" } });
  });
  test("a secret has no door while somebody finds out what opens it", () => {
    const all = new Crossings([round("a", 0), round("b", 3)]);
    all.skip = "a";
    // The other one is no way past what is asked, until somebody goes right up to it.
    all.step(0, 2);
    expect([all.chosen, all.near.length]).toEqual([null, 0]);
    all.step(1.5, 0.5);
    expect([all.chosen?.to, all.near.length]).toEqual(["b", 1]);
    all.skip = null;
    all.choose("a");
    all.step(1, 2);
    expect([all.chosen?.to, all.near.length]).toEqual(["a", 2]);
  });
  test("goes round with the arrow, and what was chosen stays while one is near it", () => {
    const all = new Crossings([round("a", -3), round("b", 0, -3), round("c", 3)]);
    all.step(0, 0.5);
    const seen = [0, 1, 2].map(() => all.next()?.to);
    expect([...seen].sort()).toEqual(["a", "b", "c"]);
    expect(all.next()?.to).toBe(seen[0]);
    while (all.chosen?.to !== "c") all.next();
    all.step(-1, 0.5);
    expect(all.chosen?.to).toBe("c");
    all.step(-9, 0.5);
    expect(all.chosen?.to).not.toBe("c");
  });
});

describe("how one looks at it", () => {
  const c = round("a", 4, 0);
  /** So many seconds of it. Gives how far the picture turned. */
  const look = (g: Glance, seconds: number, from: number, walks: boolean) => {
    let yaw = from;
    for (let t = 0; t < seconds; t += 1 / 30) yaw += g.step(1 / 30, yaw, 0, 0, walks);
    return yaw - from;
  };
  const side = towards(c, 0, 0);
  test("whoever stands there sees it in the middle, and only once", () => {
    const g = new Glance();
    g.at(c, 0, 0, 0);
    expect(look(g, 3, 0, false)).toBeCloseTo(side, 1);
    expect(g.to).toBeNull();
    expect(look(g, 3, 0, false)).toBe(0);
  });
  test("whoever runs past turns the head a little, and looks ahead again", () => {
    const g = new Glance();
    g.at(c, 0, 0, 0);
    const there = look(g, 2, 0, true);
    expect(there).toBeGreaterThan(0.3);
    expect(there).toBeLessThan(0.45);
    g.at(null, 0, 0, 0);
    expect(there + look(g, 3, there, true)).toBeCloseTo(0, 2);
  });
  test("whoever looked and goes on is let go at once", () => {
    const g = new Glance();
    g.at(c, 0, 0, 0);
    look(g, 0.3, 0, false);
    expect(look(g, 2, 0.5, true)).toBe(0);
  });
  test("what is behind isn't looked at, unless the arrow asks for it", () => {
    const g = new Glance();
    g.at(c, 0, 0, -Math.PI / 2);
    expect(g.to).toBeNull();
    expect(look(g, 2, -Math.PI / 2, false)).toBe(0);
    g.ask(c);
    expect(Math.abs(look(g, 3, -Math.PI / 2, true))).toBeCloseTo(Math.PI, 1);
  });
});

describe("what a finger touches", () => {
  const eye = new PerspectiveCamera(66, 360 / 780, 0.1, 900);
  eye.position.set(0, 2, 12);
  eye.lookAt(0, 1, 0);
  eye.updateMatrixWorld();
  const at = (x: number, y: number, z: number) => {
    const p = new Vector3(x, y, z).project(eye);
    return rayOf(eye, (p.x + 1) / 2, (1 - p.y) / 2);
  };
  const body: Body = { to: "a", x: 0, z: 0, turn: 0, wide: 1, deep: 0.5, high: 2.5 };
  const walk = (solids: Walk["solids"], posts: Walk["posts"] = []) => ({ solids, posts }) as unknown as Walk;
  test("is what one goes through, also where that stops one", () => {
    expect(touched(at(0, 1, 0), walk([[0, 0, 0, 1, 0.5, 0, 2.5]]), [body])).toBe(body);
    expect(touched(at(0, 1, 0), walk([[0, 6, 0, 1, 0.5, 0, 2.5]]), [body])).toEqual({ x: 0, z: 6 });
    // A house stands before it.
    expect(touched(at(0, 1, 0), walk([[0, 6, 0, 6, 0.5, 0, 9]]), [body])).toBeNull();
  });
  test("is a thing in the street, and neither the ground nor the sky", () => {
    const all = walk([], [[1, 3, 0.2]]);
    expect(touched(at(1, 1.5, 3), all, [])).toEqual({ x: 1, z: 3 });
    expect(touched(at(1, 0, 7), all, [])).toBeNull();
    expect(touched(at(-1, 9, 0), all, [])).toBeNull();
  });
});
test("whoever is on the way to one of them is at no other", () => {
  const all = new Crossings([round("a", -2), round("b", 2)]);
  all.only = "b";
  expect(all.step(-4, 1)).toBeUndefined();
  expect(all.step(0, 1)).toMatchObject({ to: { to: "b" } });
  expect(all.near).toHaveLength(1);
});
