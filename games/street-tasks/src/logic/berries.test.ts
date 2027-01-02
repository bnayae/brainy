import { expect, test } from "vitest";
import pack from "../packs/times-berries.json";
import {
  Berries,
  isRight,
  keptOf,
  LEVELS,
  order,
  packed,
  pairOf,
  rightOf,
  stepsOf,
  sumOf,
  TRAY,
  worth,
} from "./berries";
import { berriesTask } from "./berries-item";

const all = pack.items.map((t) => berriesTask.parse(t));
const game = (t: (typeof all)[number]) =>
  new Berries({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });

test("each level has enough tasks, and exactly one of the three is right, not always in the same place", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(8);
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(3);
  }
  for (const t of all) {
    const [a = 0, b = 0] = t.parts;
    expect(new Set(t.offers).size, t.id).toBe(3);
    expect(t.offers.filter((n) => isRight(t, n)).length, t.id).toBe(1);
    // Each level is about one way, and the numbers fit it.
    if (t.ask === "both") expect(sumOf(t) <= TRAY && a !== b, t.id).toBe(true);
    if (t.ask === "ten") expect(a < TRAY && b < TRAY && sumOf(t) > TRAY, t.id).toBe(true);
    if (t.ask === "near") expect([8, 9], t.id).toContain(b % TRAY);
    if (t.ask !== "three") continue;
    const [one, other, rest] = pairOf(t);
    expect(new Set([one, other, rest]).size, t.id).toBe(3);
    expect((t.parts[one] ?? 0) + (t.parts[other] ?? 0), t.id).toBe(TRAY);
  }
});
test("no strawberry is lost: each is in a place or beside the box, and only what is right has neither too few nor too many", () => {
  for (const t of all) {
    t.parts.forEach((n, i) => void expect(order(t).filter((o) => o === i).length, t.id).toBe(n));
    for (const n of t.offers) {
      const { places, out } = packed(t, n);
      const lie = places.filter((p) => typeof p === "number").length;
      expect(lie + out, t.id).toBe(sumOf(t));
      expect(!out && !places.includes("empty"), t.id).toBe(isRight(t, n));
    }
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
    expect(reasons?.all.map(worth).filter((v) => v === sumOf(t)).length, `${t.id} ${reasons?.all}`).toBe(1);
    expect(worth(reasons?.all[reasons.right] ?? ""), t.id).toBe(sumOf(t));
    g.explain(reasons?.right ?? -1);
    expect(g.state.phase, t.id).toBe("done");
  }
});
