import { expect, it } from "vitest";
import { Treat } from "./treat";

// What the monkey has in its hand goes into its basket before the hand does something else, and comes back after that.

const STEP = 1 / 30;
const goes = (t: Treat, idle: boolean, seconds: number, uses = false) =>
  Array.from({ length: Math.round(seconds * 30) }, () => {
    t.step(STEP, idle, false, uses);
    return t.flown;
  });
it("throws it into the basket, and back to itself", () => {
  const t = new Treat();
  expect(goes(t, true, 1).every((k) => k === 0)).toBe(true);
  const away = goes(t, false, 2);
  expect(away.at(-1)).toBeNull();
  // It flies, and is never somewhere else all at once.
  const flies = away.filter((k) => k !== null);
  flies.forEach((k, i) => void (i && expect(k - (flies[i - 1] as number)).toBeLessThan(0.1)));
  expect(flies.length).toBeGreaterThan(15);
  const back = goes(t, true, 2);
  expect(back.slice(0, 10).every((k) => k === null)).toBe(true);
  expect(back.at(-1)).toBe(0);
  expect(t.lies).toBeGreaterThan(0);
});
it("doesn't throw what it is about to give away", () => {
  const t = new Treat();
  goes(t, true, 1);
  expect(goes(t, false, 1, true).filter((k) => k)).toEqual([]);
  expect(t.flown).toBeNull();
});
