import { expect, test } from "vitest";
import pack from "../packs/geo-hours.json";
import { clockAt, Hours, inDay, keptOf, LEVELS, linesOf, noonOf, offBy, rightOf, say, sunAt } from "./hours";
import { CITIES, hoursTask } from "./hours-item";
import { hours } from "./made/hours";
import { range } from "./made/kit";
import { chance } from "./made/seeds";

/** What stands in the pack, and what somebody meets who comes again and again. */
const all = [
  ...new Map(
    [...pack.items, ...range(1, 12).flatMap((seed) => hours(chance(seed)))].map((t) => [
      t.id,
      hoursTask.parse(t),
    ]),
  ).values(),
];

test("every task has one line that is right, and each level has enough of them", () => {
  for (let level = 0; level < LEVELS; level++)
    expect(all.filter((t) => t.level === level).length, `level ${level}`).toBeGreaterThan(5);
  for (const t of all) {
    expect(rightOf(t), t.id).toBeGreaterThanOrEqual(0);
    // From west to east, as they lie on the map, and all of them in one picture.
    const lines = linesOf(t);
    expect(
      [...lines].sort((a, b) => a - b),
      t.id,
    ).toEqual(lines);
    const seen = t.ask === "hour" ? [...lines, t.from] : lines;
    expect(Math.max(...seen) - Math.min(...seen), t.id).toBeLessThanOrEqual(t.ask === "hour" ? 195 : 180);
    if (t.ask === "hour")
      expect(
        lines.filter((l) => sunAt(t, l) === t.want),
        t.id,
      ).toHaveLength(1);
  }
});
test("the sun is at noon over its line, and to the east it is later", () => {
  const t = all.find((x) => x.id === "hours-0-12-18");
  if (!t) throw new Error("gone");
  expect(noonOf(t)).toBe(0);
  expect([-90, 0, 15, 90].map((l) => sunAt(t, l))).toEqual([6, 12, 13, 18]);
  expect(inDay(-3)).toBe(21);
  expect(inDay(24)).toBe(0);
});
test("the clock of a city isn't always with the sun", () => {
  const t = hoursTask.parse({ id: "x", level: 4, ask: "clock", offers: ["newYork", "london", "urumqi"] });
  expect([0, 1, 2].map((i) => clockAt(t, i))).toEqual([7, 12, 20]);
  expect(linesOf(t).map((l) => say(sunAt(t, l)))).toEqual(["7:05", "12:00", "17:50"]);
  expect(rightOf(t)).toBe(2);
  for (const c of all.filter((x) => x.ask === "clock")) {
    const off = [0, 1, 2].map((i) => offBy(c, i)).sort((a, b) => b - a);
    // Whoever looks sees which one it is.
    expect((off[0] ?? 0) - (off[1] ?? 0), c.id).toBeGreaterThan(0.6);
  }
  expect(Object.values(CITIES).every((c) => Math.abs(c.lon) <= 180)).toBe(true);
});
test("what is reckoned comes out, and only in one way", () => {
  const value = (r: string) => {
    const [, now = "0", sign, deg = "0", by = "1"] = /^=(\d+)([+−])(\d+):(\d+)$/.exec(r) ?? [];
    return Number(now) + (sign === "+" ? 1 : -1) * (Number(deg) / Number(by));
  };
  for (const t of all.filter((x) => x.level === 2 || x.level === 3)) {
    const game = new Hours({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });
    game.choose(rightOf(t));
    const { reasons, phase } = game.state;
    expect(phase, t.id).toBe("why");
    if (t.ask !== "hour" || !reasons) continue;
    expect(new Set(reasons.all).size, t.id).toBe(3);
    expect(
      reasons.all.filter((r) => value(r) === t.want),
      t.id,
    ).toEqual([reasons.all[reasons.right]]);
  }
});
test("a wrong line stays shut, and the way goes on to the end", () => {
  let kept: unknown = null;
  const game = new Hours({ tasks: all, kept: keptOf(null), keep: (k) => (kept = k), random: () => 0 });
  const wrong = [0, 1, 2].find((i) => i !== rightOf(game.state.task)) ?? 0;
  game.choose(wrong);
  expect(game.state.phase).toBe("off");
  expect(game.can(wrong)).toBe(false);
  game.choose(rightOf(game.state.task));
  game.explain(game.state.reasons?.right ?? -1);
  expect(game.state.phase).toBe("done");
  expect(kept).not.toBeNull();
  game.next();
  expect(game.state.phase).toBe("do");
});
