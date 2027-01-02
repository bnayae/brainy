import { describe, expect, test } from "vitest";
import { type Journey, journeys, KNOTS, knotsOf, peopleOf } from "./data";
import { type Part, Path } from "./path";

const ids = (p: Path) => p.ways().map((w) => w.id);
const calls = (p: Path) =>
  p
    .ways()
    .filter((w) => w.next)
    .map((w) => w.id);
const path = () =>
  new Path(["flag", "proud", "history"], { proud: ["a", "b", "c"], history: ["x", "y", "z"] });

describe("what opens after a country", () => {
  test("each part wakes the next one, and only one new thing calls", () => {
    const p = path();
    expect(ids(p)).toEqual(["flag"]);
    expect(p.open("history")).toBe(false);
    expect(p.open("flag")).toBe(true);
    expect(ids(p)).toEqual(["proud"]);
    p.open("proud");
    // First one sees what is here.
    expect(ids(p)).toEqual(["a", "b", "c"]);
    expect(calls(p)).toEqual(["a"]);
    p.open("b");
    expect(p.thing).toBe("b");
    expect(ids(p)).toEqual(["a", "b", "c", "history"]);
    expect(calls(p)).toEqual(["history"]);
    p.open("history");
    expect(p.thing).toBe(null);
    p.open("x");
    expect(ids(p)).toEqual(["x", "y", "z"]);
    expect(calls(p)).toEqual([]);
  });
  test("one goes back from everywhere, and goes on where one was", () => {
    const p = path();
    p.open("flag");
    expect(p.back()).toBe(true);
    // What was opened stays there, and only what comes after it calls.
    expect(ids(p)).toEqual(["flag", "proud"]);
    expect(calls(p)).toEqual(["proud"]);
    expect(p.back()).toBe(false);
    for (const id of ["proud", "c", "history"]) p.open(id);
    p.back();
    // Whoever has seen all of it may go wherever they like, and nothing calls.
    expect(ids(p)).toEqual(["flag", "proud", "history"]);
    expect(calls(p)).toEqual([]);
  });
  test("a country may have less", () => {
    const p = new Path(["flag"], {});
    p.open("flag");
    expect(ids(p)).toEqual([]);
    p.back();
    expect(ids(p)).toEqual(["flag"]);
    expect(new Path([], {}).ways()).toEqual([]);
  });
});

describe("what is told about the countries", () => {
  const all = Object.entries(journeys) as [string, Journey][];
  test.each(all)("%s: every sentence is short, and says where it was checked", (_, j) => {
    const facts = [j.capital, j.people, ...j.proud, ...j.history];
    for (const f of facts) expect(f.source).toMatch(/^https:\/\//);
    for (const f of [j.capital, ...j.proud, ...j.history]) {
      expect(f.title.length).toBeLessThan(30);
      expect(f.text.length).toBeLessThan(95);
    }
    const ids = [...j.proud, ...j.history].map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const parts: readonly Part[] = ["flag", "proud", "history"];
    for (const id of ids) expect(parts).not.toContain(id);
    expect(j.people.year).toBeGreaterThan(2020);
  });
  test("the people stand for ten million each, and the last one for what is over", () => {
    expect(peopleOf(34.2)).toEqual([1, 1, 1, 0.4]);
    expect(peopleOf(10.3)).toEqual([1]);
    expect(peopleOf(0.4)).toEqual([0.04]);
  });
  test("whoever counts the knots reads the year", () => {
    expect(knotsOf(1824)).toEqual([1, 8, 2, 4]);
    expect(knotsOf(600)).toEqual([6, 0, 0]);
    for (const t of journeys.PE?.history ?? []) {
      const n = knotsOf(t.knots ?? 0);
      expect(n.reduce((sum, d, i) => sum + d * 10 ** (n.length - 1 - i), 0)).toBe(t.knots);
      expect(n.length).toBeLessThanOrEqual(KNOTS);
    }
  });
});
