import { expect, test } from "vitest";
import { Explained, HOMES, POINTS, STEPS } from "./plants";

const opened = () => {
  const e = new Explained();
  e.start();
  return e;
};
test("one goes on only after the guess, and a wrong one may be followed by another", () => {
  const e = opened();
  expect(e.state.step).toBe("home");
  e.next();
  expect(e.state.step).toBe("home");
  expect(e.pick(0)).toBe(false);
  expect(e.state).toMatchObject({ tried: [0], last: 0, found: false });
  expect(e.can(0)).toBe(false);
  expect(e.pick(2)).toBe(true);
  expect(HOMES[2].plant).toBe("cactus");
  e.next();
  expect(e.state).toMatchObject({ step: "dark", last: null, tried: [] });
});
test("every step can be reached, forth and back, and it ends at the ways on", () => {
  const e = opened();
  const seen: string[] = [];
  for (let i = 0; i < 9; i++) {
    const { step } = e.state;
    if (seen.at(-1) !== step) seen.push(step);
    if (e.asks) e.pick(step === "home" ? 2 : 1);
    e.next();
  }
  expect(seen).toEqual([...STEPS, "on"]);
  while (!e.first) e.back();
  // What was found isn't asked again.
  expect(e.state).toMatchObject({ step: "home", found: true });
  e.next();
  expect(e.state.step).toBe("dark");
});
test("a point belongs to its step, stops the guess while it is open, and closes by the same press", () => {
  const e = opened();
  e.press("soil");
  expect(e.state.point).toBeNull();
  for (const p of POINTS.home) {
    e.press(p);
    expect(e.state.point).toBe(p);
  }
  expect(e.can(2)).toBe(false);
  e.press("root");
  expect(e.state.point).toBeNull();
  expect(e.state.seen.size).toBe(POINTS.home.length);
  expect(e.can(2)).toBe(true);
});
test("a hint opens one point after the other, and never picks", () => {
  const e = opened();
  for (const p of POINTS.home) {
    e.hint();
    expect(e.state.point).toBe(p);
  }
  e.hint();
  expect(e.state).toMatchObject({ point: POINTS.home[0], found: false, tried: [] });
  e.shut();
  e.pick(2);
  e.hint();
  expect(e.state.point).toBeNull();
});
test("whoever closes it can open it again, and nothing happens while it is closed", () => {
  const e = opened();
  e.pick(2);
  e.next();
  e.close();
  e.next();
  e.press("sun");
  expect(e.open).toBe(false);
  expect(e.pick(1)).toBe(false);
  e.start();
  expect(e.state).toMatchObject({ step: "home", found: true, point: null });
});
