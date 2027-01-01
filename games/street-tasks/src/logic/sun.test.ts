import { expect, test } from "vitest";
import pack from "../packs/garden-sun.json";
import { Shade, SUN_HINTS, VIEWS } from "./sun";
import { sunTask } from "./sun-item";

const task = sunTask.parse(pack.items[0]);
const at = (view: number, amount: number) => {
  const s = new Shade(task, () => amount / 100);
  s.open();
  s.look(view);
  return s;
};

test("under a strong sun much melanin is in balance, and under a weak one little is", () => {
  const strong = [0, 30, 70, 85, 100].map((a) => at(1, a).says);
  const weak = [0, 30, 55, 90, 100].map((a) => at(2, a).says);
  expect(strong).toEqual(["much", "much", "both", "both", "both"]);
  expect(weak).toEqual(["both", "both", "both", "little", "little"]);
});

test("there is a balance under every sun, and both needs are met in it", () => {
  for (const view of [1, 2]) {
    const all = Array.from({ length: 101 }, (_, a) => at(view, a)).filter((s) => s.says === "both");
    expect(all.length).toBeGreaterThan(25);
    for (const s of all) expect(s.needs).toEqual({ vitamin: 1, folic: 1 });
  }
});

test("the amount ends at nothing and at all of it, and says how much it changed", () => {
  const s = at(0, 95);
  expect([s.turn(10), s.state.amount, s.turn(1), s.turn(-10)]).toEqual([5, 100, 0, -10]);
});

test("while the amount is set one looks at the same thing, and whoever leaves is done with it", () => {
  const s = at(1, 50);
  s.press();
  s.look(2);
  expect(s.state.view).toBe("strong");
  s.leave();
  s.look(2);
  expect(s.state).toMatchObject({ view: "weak", sets: false });
});

test("no amount is the one that one always begins with", () => {
  const s = new Shade(task);
  const seen = new Set(Array.from({ length: 40 }, () => (s.open(), s.state.amount)));
  expect(seen.size).toBeGreaterThan(10);
  expect(VIEWS).toContain(s.state.view);
});

test("the help goes round", () => {
  const s = at(0, 50);
  for (let i = 0; i <= SUN_HINTS; i++) s.hint();
  expect(s.state.hints).toBe(1);
});
