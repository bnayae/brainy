import { expect, test } from "vitest";
import pack from "../packs/times-apples.json";
import {
  Apples,
  after,
  checked,
  isRight,
  keptOf,
  LEVELS,
  leftOf,
  meant,
  rightOf,
  shows,
  stepsOf,
  sumOf,
  worth,
} from "./apples";
import { APPLES, applesTask } from "./apples-item";

const all = pack.items.map((t) => applesTask.parse(t));
const game = (t: (typeof all)[number]) =>
  new Apples({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });

test("each level has enough tasks, and exactly one of the three is right, not always in the same place", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(8);
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(3);
  }
  for (const t of all) {
    expect(new Set(t.offers).size, t.id).toBe(3);
    expect(t.offers.filter((n) => isRight(t, n)).length, t.id).toBe(1);
    // Each level is about one way, and the numbers fit it.
    if (t.ask === "take") expect(t.from, t.id).toBeLessThanOrEqual(10);
    if (t.ask === "ten") expect(t.from > 10 && leftOf(t) < 10, t.id).toBe(true);
    if (t.ask === "rows") expect(t.take % 10, t.id).toBe(0);
    if (t.ask === "near") expect([8, 9], t.id).toContain(t.take % 10);
  }
});
test("no apple is lost: what is left and what was taken are as many as there were", () => {
  for (const t of all) {
    const places = after(t);
    expect(places.length, t.id).toBe(t.from);
    expect(places.filter((p) => p === "fruit").length, t.id).toBe(leftOf(t));
    expect(places.filter((p) => p === "gone").length, t.id).toBe(t.take);
  }
});
test("what was said is checked by adding, and only what is right comes to as many as there were", () => {
  for (const t of all)
    for (const n of t.offers) {
      const { places, out } = checked(t, n);
      const lacks = places.filter((p) => p === "lacks").length;
      expect(places.length, t.id).toBe(t.from);
      expect(t.from - lacks + out, t.id).toBe(sumOf(t, n));
      expect(!lacks && !out, t.id).toBe(isRight(t, n));
      expect(out, t.id).toBeLessThanOrEqual(APPLES);
    }
});
test("only one of the three reasons shows it, and the two steps lead there", () => {
  for (const t of all) {
    const [a, b] = stepsOf(t);
    expect(a > 0 && b > 0, t.id).toBe(true);
    const g = game(t);
    g.choose(rightOf(t));
    const { reasons, phase } = g.state;
    expect(phase, t.id).toBe("why");
    expect(new Set(reasons?.all).size, t.id).toBe(3);
    expect(reasons?.all.map(worth).filter((v) => v === shows(t)).length, t.id).toBe(1);
    expect(worth(reasons?.all[reasons.right] ?? ""), t.id).toBe(shows(t));
    g.explain(reasons?.right ?? -1);
    expect(g.state.phase, t.id).toBe("done");
  }
});
test("a wrong one is checked and may be tried again in another way", () => {
  const [t] = all as [(typeof all)[number]];
  const g = game(t);
  const wrong = t.offers.findIndex((n) => n !== meant(t));
  g.choose(wrong);
  expect(g.state.phase).toBe("off");
  expect(g.can(wrong)).toBe(false);
  g.choose(rightOf(t));
  expect(g.state.phase).toBe("why");
});
