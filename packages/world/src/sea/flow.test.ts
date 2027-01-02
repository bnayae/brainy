import { describe, expect, test } from "vitest";
import { type Flat, leaves, type Sheet, type Thread, thread } from "./flow";

const RAD = Math.PI / 180;
/** A sail at the mast, out to the right by so many degrees, with a belly. Ahead is less z. */
const cloth = (out: number, at = -0.7, long = 2): Flat[] =>
  Array.from({ length: 7 }, (_, i) => {
    const [u, a] = [i / 6, out * RAD];
    const belly = 0.9 * u * (1 - u);
    return {
      x: Math.sin(a) * u * long + Math.cos(a) * belly,
      z: at + Math.cos(a) * u * long - Math.sin(a) * belly,
    };
  });
const wayOf = (from: number) => ({ x: Math.sin(from * RAD), z: Math.cos(from * RAD) });
const all = (from: number, sheets: Sheet[]) => {
  const w = wayOf(from);
  return Array.from({ length: 31 }, (_, i) => {
    const s = (i - 15) * 0.2;
    return { s, t: thread({ x: 0.5 - w.x * 6 - w.z * s, z: -w.z * 6 + w.x * s }, w, sheets) };
  });
};
const places = ({ at }: Thread) =>
  Array.from({ length: at.length / 2 }, (_, i) => ({ x: at[i * 2] as number, z: at[i * 2 + 1] as number }));
/** How it goes at its end, in parts of the wind. */
const ends = (t: Thread) => {
  const p = places(t);
  const [a, b] = [p.at(-6), p.at(-2)] as [Flat, Flat];
  const k = 4 * ((6.2 * 2.1) / 84);
  return { x: (b.x - a.x) / k, z: (b.z - a.z) / k };
};
const crosses = (t: Thread, line: Flat[]) => {
  const p = places(t);
  const side = (a: Flat, b: Flat, c: Flat) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  for (let i = 0; i + 1 < p.length; i++)
    for (let j = 0; j + 1 < line.length; j++) {
      const [a, b, c, d] = [p[i], p[i + 1], line[j], line[j + 1]] as [Flat, Flat, Flat, Flat];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
    }
  return false;
};
const sheet = (out: number, from: number, on: number, aside: number): Sheet => ({
  line: cloth(out),
  out: leaves({ on, aside }, { from: from * RAD, turn: 0, lee: 1 }),
  turns: 1,
});

describe("the wind at a sail", () => {
  const poses = [
    { from: 90, out: 46, on: 0.55, aside: 0.37 },
    { from: 60, out: 24, on: 0.43, aside: 0.64 },
    { from: 45, out: 16, on: 0.32, aside: 0.69 },
    { from: 120, out: 72, on: 0.5, aside: 0.1 },
    { from: 180, out: 88, on: 0.36, aside: 0 },
    { from: 90, out: 12, on: 0.25, aside: 0.55 },
  ];
  test.each(poses)("never goes through it, from $from with the sail at $out", ({ from, out, on, aside }) => {
    const s = sheet(out, from, on, aside);
    const threads = all(from, [s]);
    expect(threads.filter(({ t }) => t.met).length).toBeGreaterThan(3);
    for (const { t, s: at } of threads) expect(crosses(t, s.line as Flat[]), `thread ${at}`).toBe(false);
  });
  test("what misses the sail goes on straight", () => {
    const missed = all(90, [sheet(46, 90, 0.55, 0.37)]).filter(({ t }) => !t.met);
    expect(missed.length).toBeGreaterThan(10);
    for (const { t } of missed) {
      const e = ends(t);
      expect(e.x).toBeCloseTo(1, 2);
      expect(e.z).toBeCloseTo(0, 2);
      expect(Math.max(...t.turned)).toBe(0);
    }
  });
  test("from the side it leaves to the stern, by as much as the boat is pushed on", () => {
    for (const { t } of all(90, [sheet(46, 90, 0.55, 0.37)]).filter((i) => i.t.met)) {
      expect(ends(t).z).toBeCloseTo(0.55, 1);
      expect(ends(t).x).toBeCloseTo(0.63, 1);
    }
  });
  test("from behind it is slowed and goes round both edges, and never back", () => {
    const met = all(180, [sheet(88, 180, 0.36, 0)]).filter(({ t }) => t.met);
    const sides = new Set<number>();
    for (const { t } of met) {
      expect(ends(t).z).toBeCloseTo(-0.64, 1);
      sides.add(Math.sign((places(t).at(-1) as Flat).x - 1));
    }
    expect(sides.size).toBe(2);
  });
  test("a loose sail doesn't turn it", () => {
    for (const { t } of all(90, [{ ...sheet(88, 90, 0, 0), turns: 0 }])) expect(ends(t).z).toBeCloseTo(0, 1);
  });
  test("one sail after the other", () => {
    const sheets = [
      { ...sheet(16, 45, 0.32, 0.69), line: cloth(16, -3, 1.8) },
      sheet(16, 45, 0.32, 0.69),
    ];
    for (const { t } of all(45, sheets))
      for (const { line } of sheets) expect(crosses(t, line as Flat[])).toBe(false);
  });
});
