import { expect, test } from "vitest";
import { beasts } from "./beasts";
import { sailing } from "./felucca";
import { lands } from "./lands";
import { blink, type Creature, type Habit, habit, Living } from "./living";

const all = Object.entries(beasts).flatMap(([land, where]) =>
  Object.entries(where).flatMap(([which, own]) =>
    (own as Creature[]).map((c, i) => [`${land} ${which} ${i}`, c] as const),
  ),
);
const habits: Habit[] = [
  { looks: 3, takes: 0.5 },
  { looks: 1.2, takes: 0.1 },
  { swings: 3, after: 0.4 },
  { times: 4, round: 5, part: 0.5 },
];

test("a habit stays between -1 and 1, does something, and never jumps", () => {
  for (const h of habits)
    for (let seed = 1; seed < 30; seed++) {
      let was = habit(h, 0, seed);
      let [least, most, step] = [was, was, 0];
      for (let t = 0.005; t < 40; t += 0.005) {
        const v = habit(h, t, seed);
        step = Math.max(step, Math.abs(v - was));
        [least, most, was] = [Math.min(least, v), Math.max(most, v), v];
      }
      expect(Math.max(-least, most)).toBeLessThanOrEqual(1);
      expect(step).toBeLessThan(0.16);
      expect(most - least).toBeGreaterThan(0.6);
    }
});
test("eyes are open most of the time, and shut all the way", () => {
  const shut = Array.from({ length: 6000 }, (_, i) => blink([4, 0.25], i * 0.01, 3));
  expect(Math.max(...shut)).toBe(1);
  expect(shut.filter((k) => k > 0).length / shut.length).toBeLessThan(0.1);
});
test.each(all)("%s has joints of its own, each in its own time, and stays in its painting", (_, c) => {
  const [l, t, r, b] = c.in;
  expect(l).toBeGreaterThanOrEqual(0);
  expect(t).toBeGreaterThanOrEqual(0);
  expect(r).toBeLessThanOrEqual(1);
  expect(b).toBeLessThanOrEqual(1);
  expect(c.joints.length).toBeGreaterThan(1);
  // Nothing is a card: no two joints move in the same way.
  const ways = c.joints.map((o) => JSON.stringify([o.does, o.to, o.turns, o.goes]));
  expect(new Set(ways).size).toBe(ways.length);
  for (const o of c.joints) expect(Math.abs(o.turns ?? 0)).toBeLessThan(0.5);
});
test("an animal does the same in both halves of its painting, and is only there where it is seen", () => {
  const own: Creature[] = beasts.tanzania.far;
  const [whole, right] = [new Living(own, 1.8), new Living(own, 1.8, [0.5, 1])];
  for (const l of [whole, right]) l.step(12.3);
  const joints = (c: Creature) => c.joints.length * 4;
  const before = own.slice(0, 4).reduce((n, c) => n + joints(c), 0);
  const zebra = own[4] as Creature;
  expect([...right.uniforms.joints.value.slice(0, joints(zebra))]).toEqual([
    ...whole.uniforms.joints.value.slice(before, before + joints(zebra)),
  ]);
  expect(new Living(beasts.usa.near, 1.7, [0.5, 1]).uniforms.joints.value).toHaveLength(4);
});
test("whoever is cut out has the picture of what is behind it", () => {
  for (const land of lands)
    for (const b of [...(land.landscape?.boards.up ?? []), ...(land.landscape?.boards.wide ?? [])])
      if (b.lives?.some((c) => c.cut)) expect(b.cuts, land.id).toBeTruthy();
});
test("the boat turns round where its way ends, leans with the wind, and never jumps", () => {
  const way = { wide: 1.6, deep: 0.8, seconds: 70 };
  let was = sailing(way, 0);
  let [left, right, turned] = [0, 0, 0];
  for (let t = 0.05; t < 75; t += 0.05) {
    const s = sailing(way, t);
    expect(Math.hypot(s.at[0] - was.at[0], s.at[2] - was.at[2])).toBeLessThan(0.02);
    const by = Math.atan2(Math.sin(s.way - was.way), Math.cos(s.way - was.way));
    expect(Math.abs(by)).toBeLessThan(0.02);
    expect(Math.abs(s.lee - was.lee)).toBeLessThan(0.06);
    expect(Math.abs(s.lee)).toBeLessThanOrEqual(1);
    turned += by;
    [left, right, was] = [Math.min(left, s.lee), Math.max(right, s.lee), s];
  }
  expect(Math.abs(turned)).toBeGreaterThan(6);
  expect(left).toBeLessThan(-0.7);
  expect(right).toBeGreaterThan(0.7);
});
