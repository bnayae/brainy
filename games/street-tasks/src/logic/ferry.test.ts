import { expect, test } from "vitest";
import pack from "../packs/harbour-ferry.json";
import { answerOf, comes, Ferry, keptOf, LEVELS, loaded, parted, rightOf } from "./ferry";
import { FERRY, ferryTask } from "./ferry-item";
import { ferries } from "./made";
import { chance } from "./made/seeds";

const all = [...pack.items.map((t) => ferryTask.parse(t)), ...ferries(chance(3))];

test("each level has enough tasks, and exactly one of the three is right, not always in the same place", () => {
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(8);
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(3);
  }
  for (const t of all) {
    expect(t.offers.filter((n) => n === answerOf(t)).length, t.id).toBe(1);
    expect(new Set(t.offers).size, t.id).toBe(3);
  }
});
test("whoever always adds one more boat is wrong at times, and the same numbers come with another answer", () => {
  const boats = all.filter((t) => t.ask === "boats");
  expect(boats.filter((t) => !parted(t).left).length).toBeGreaterThan(3);
  const same = new Set(
    all.filter((t) => t.things === 13 && t.each === 4).map((t) => `${t.ask} ${answerOf(t)}`),
  );
  expect([...same].sort()).toEqual(["boats 4", "full 3", "last 1", "rope 3"]);
});
test("no barrel is lost, and no boat takes more than it can", () => {
  for (const t of all)
    for (const n of t.offers) {
      const { boats, quay } = loaded(t, n);
      expect(boats.reduce((a, b) => a + b, 0) + quay, `${t.id} ${n}`).toBe(t.things);
      expect(Math.max(...boats), t.id).toBeLessThanOrEqual(t.each);
      expect(boats.length, t.id).toBeLessThanOrEqual(FERRY.boats);
    }
});
test("only one of the three reasons shows it", () => {
  for (const t of all) {
    const g = new Ferry({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });
    g.choose(rightOf(t));
    const { reasons, phase } = g.state;
    expect(phase, t.id).toBe("why");
    expect(new Set(reasons?.all).size, t.id).toBe(3);
    const right = reasons?.all[reasons.right];
    if (t.ask === "full" || t.ask === "rope") {
      expect(right).toBe("short");
      continue;
    }
    // Where no barrel is left the sum is the one of the barrels, and otherwise that of the answer.
    const meant = t.ask === "boats" && !parted(t).left ? t.things : answerOf(t);
    expect(
      reasons?.all.filter((r) => comes(r) === meant),
      t.id,
    ).toEqual([right]);
  }
});
