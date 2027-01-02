import { expect, test } from "vitest";
import pack from "../packs/geometry-doors.json";
import { angleOf, around, Doors, isPolygon, isRight, keptOf, LEVELS, rightOf, sidesOf, sumOf } from "./doors";
import { type Corner, DOORS, type Door, doorsTask, outlineOf } from "./doors-item";
import { gates } from "./made";
import { chance } from "./made/seeds";

const all = [...pack.items, ...gates(chance(3))].map((t) => doorsTask.parse(t));
const names = Object.keys(DOORS) as Door[];
/** What each corner measures inside, in degrees. */
const angles = (corners: readonly Corner[]) =>
  corners.map(([x, y], i) => {
    const [a, b] = corners.at(i - 1) as Corner;
    const [p, q] = corners[(i + 1) % corners.length] as Corner;
    const turn = Math.atan2(b - y, a - x) - Math.atan2(q - y, p - x);
    return ((turn * 180) / Math.PI + 720) % 360;
  });

test("each level has enough tasks, and exactly one of the three doors is right, not always in the same place", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(8);
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(3);
  }
  for (const t of all) expect(t.doors.filter((d) => isRight(t, d)).length, t.id).toBe(1);
});
test("a door stands on a side on the ground, one finds room in it, and no two of its sides lie on one line", () => {
  for (const name of names) {
    const { corners } = outlineOf(name);
    const [[x0, y0], [x1, y1]] = corners as readonly [Corner, Corner];
    expect(
      [y0, y1].map((y) => Math.abs(y) < 1e-9),
      name,
    ).toEqual([true, true]);
    expect(x1 - x0, name).toBeGreaterThan(0.9);
    for (const [x, y] of corners) {
      expect(Math.abs(x), name).toBeLessThan(1.151);
      expect(y, name).toBeLessThan(2.951);
    }
    expect(Math.max(...corners.map(([, y]) => y)), name).toBeGreaterThan(1.95);
    // One would count such a side as part of the next one.
    for (const a of angles(corners)) expect(Math.abs(a - 180), name).toBeGreaterThan(9);
  }
});
test("the angles that are told are those of the doors themselves", () => {
  for (const name of names)
    expect(
      angles(outlineOf(name).corners).reduce((a, b) => a + b, 0),
      name,
    ).toBeCloseTo(sumOf(sidesOf(name)), 6);
  for (const n of [3, 4, 5, 6, 8] as const)
    for (const a of angles(outlineOf(`even${n}`).corners)) expect(a, `${n}`).toBeCloseTo(angleOf(n), 6);
  expect([3, 4, 5, 6, 8].map(around)).toEqual([
    { many: 6, left: 0 },
    { many: 4, left: 0 },
    { many: 3, left: 36 },
    { many: 3, left: 0 },
    { many: 2, left: 90 },
  ]);
});
test("where one cuts it into triangles from one corner, all of it lies before that corner", () => {
  for (const t of all)
    if (t.ask === "angles")
      for (const d of t.doors) {
        expect(isPolygon(d), d).toBe(true);
        for (const a of angles(outlineOf(d).corners)) expect(a, d).toBeLessThan(180);
      }
});
test("only one of the three reasons shows it", () => {
  const value = (r: string) => {
    const [, a = 0, b = 0] = /^=(\d+)×(\d+)°$/.exec(r) ?? [];
    return +a * +b;
  };
  for (const t of all) {
    const game = new Doors({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });
    game.choose(rightOf(t));
    const { reasons, phase } = game.state;
    expect(phase, t.id).toBe("why");
    expect(new Set(reasons?.all).size, t.id).toBe(3);
    const right = reasons?.all[reasons.right];
    if (t.ask === "angles" || t.ask === "floor")
      expect(
        reasons?.all.filter((r) => value(r) === (t.ask === "floor" ? 360 : sumOf(t.n))),
        t.id,
      ).toEqual([right]);
    if (t.ask === "sides") expect(right).toBe(`#${t.n}`);
  }
});

test("one meets three other shapes by their names before one counts, also when all of it goes well", () => {
  for (let seed = 1; seed < 30; seed++) {
    let n = seed * 7919;
    const random = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    const game = new Doors({ tasks: all, kept: keptOf(null), keep() {}, random });
    const met: number[] = [];
    while (game.state.task.ask === "name" && met.length < 9) {
      const { task } = game.state;
      met.push(task.n);
      game.choose(rightOf(task));
      game.explain(game.state.reasons?.right ?? -1);
      game.next();
    }
    expect(met.length).toBe(3);
    expect(new Set(met).size).toBe(3);
  }
});
