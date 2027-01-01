import { expect, test } from "vitest";
import { plants } from "../logic";
import { pictureOf, plantsWords, pointsOf } from "./plants-words";

/** All that one may come to: every step, every wrong choice, and every point that is open. */
function everything() {
  const all: plants.PlantsState[] = [];
  const e = new plants.Explained();
  e.start();
  const keep = () => void all.push({ ...e.state, seen: new Set(e.state.seen) });
  for (let i = 0; i < 6; i++) {
    const { step } = e.state;
    keep();
    if (plants.isGuess(step)) {
      for (const p of plants.POINTS[step]) {
        e.press(p);
        keep();
      }
      e.shut();
      for (const pick of step === "home" ? [0, 1, 2] : [0, 2, 1]) {
        e.pick(pick);
        keep();
      }
    }
    e.next();
  }
  return all;
}
test("whatever one opens, it says something short, and a narrow phone has room for it", () => {
  const all = everything();
  expect(new Set(all.map((s) => s.step)).size).toBe(6);
  for (const s of all) {
    const { name, text } = plantsWords(s);
    expect(name.length, name).toBeGreaterThan(5);
    expect(name.length, name).toBeLessThan(33);
    expect(text.length, text).toBeLessThan(42);
    expect(JSON.stringify(pictureOf(s))).not.toContain("undefined");
  }
});
test("the points are there as long as one guesses, and none of them names the answer", () => {
  for (const s of everything()) {
    const points = pointsOf(s);
    expect(!!points).toBe(plants.isGuess(s.step) && !s.found);
    if (!s.point) continue;
    const { name, text } = plantsWords(s);
    expect(`${name} ${text}`).not.toMatch(/קקטוס|27/);
    expect(points?.filter((p) => p.open).map((p) => p.id)).toEqual([s.point]);
  }
});
