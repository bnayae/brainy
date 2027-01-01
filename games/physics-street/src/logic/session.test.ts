import { describe, expect, test, vi } from "vitest";
import game from "../index";
import guide from "../packs/guide.json" with { type: "json" };
import { solves } from "./fall";
import { type Act, falls, flies, type Options, Session } from "./index";

const rounds = game.packs[0]?.items ?? [];
const begin = (more: Partial<Options> = {}) => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  const s = new Session({ rounds, onFinish, onMoment, now: () => 0, ...more });
  const play = (...all: Act[]) => {
    for (const a of all) {
      s.act(a);
      s.shown();
    }
  };
  return { s, play, onFinish, onMoment };
};

describe("the physics", () => {
  test("every moment adds two, and together they are the squares", () => {
    expect([1, 2, 3, 4].map(falls)).toEqual([1, 3, 5, 7]);
    for (const n of [1, 2, 3, 4, 5])
      expect(Array.from({ length: n }, (_, i) => falls(i + 1)).reduce((a, b) => a + b)).toBe(n * n);
  });
  test("five lands, eight goes around and twelve leaves", () => {
    expect([5, 8, 12].map(flies)).toEqual(["lands", "circles", "leaves"]);
  });
  test("every round has one answer, and every other choice is told why", () => {
    for (const r of rounds) {
      expect(r.choices.filter((c) => solves(r.id, c.act)).length, r.id).toBe(1);
      for (const { act } of r.choices)
        if (!solves(r.id, act)) expect(r.tells[act], `${r.id} ${act}`).toBeTruthy();
    }
  });
});

test("whoever knows everything gets to the moon without the twins", () => {
  const { s, play, onFinish, onMoment } = begin();
  expect(s.told.title).toBe("למה הירח לא נופל?");
  play("under");
  expect(s.state.picked).toBeNull();
  s.next();
  play("under");
  expect(s.told.title).toBe("ככה מספרים על ניוטון");
  for (const a of ["together", "7", "8"] as const) {
    s.next();
    play(a);
  }
  expect(onMoment.mock.calls.flat()).toEqual(["story", "first", "next", "around"]);
  expect(onFinish).toHaveBeenCalledWith({ correct: 3, total: 3, durationMs: 0 });
  s.next();
  expect(s.state.opens).toBe(true);
});
test("whoever is surprised sees why, and tries it once more with two apples", () => {
  const { s, play, onFinish } = begin();
  s.begin(1);
  s.act("iron");
  // While it falls nothing is given away.
  expect(s.told.title).toBe("מי ינחת ראשון?");
  s.shown();
  expect(s.told.title).toBe("הפתעה: הם נחתו יחד");
  s.next();
  expect(s.state.round.id).toBe("twins");
  play("two");
  s.next();
  play("5", "6");
  expect(s.state.tried).toEqual(["5", "6"]);
  expect(s.state.done).toBe(false);
  expect(s.told.more).toContain("עם 6");
  play("7");
  s.next();
  play("12", "5", "8");
  expect(onFinish).toHaveBeenCalledWith({ correct: 0, total: 3, durationMs: 0 });
});
test("a hint is small, and goes away with the next choice", () => {
  const { s, play } = begin();
  expect(s.hints).toBe(false);
  s.begin(3);
  s.hint();
  expect(s.told.more).toContain("בכמה 3 גדול");
  expect(s.hints).toBe(false);
  play("6");
  expect(s.hints).toBe(true);
});
test("what was reached waits, and whatever else was kept is no problem", () => {
  const { s, play } = begin();
  expect(s.begun).toBeNull();
  s.begin(1);
  play("iron");
  expect(s.begun).toEqual({ round: "twins", tried: [], first: { first: false } });
  s.begin(3);
  play("5");
  const kept = JSON.parse(JSON.stringify(s.begun));
  const again = begin({ saved: kept });
  expect(again.s.state).toMatchObject({ round: { id: "next" }, tried: ["5"], opens: false });
  again.play("7");
  again.s.next();
  again.play("8");
  expect(again.onFinish).toHaveBeenCalledWith({ correct: 1, total: 3, durationMs: 0 });
  for (const saved of [null, 7, "x", {}, { round: "no" }, { round: "next", tried: 3, first: null }])
    expect(begin({ saved }).s.state.show).toBeNull();
});
test("what isn't there to choose does nothing, and neither does a choice while something falls", () => {
  const { s } = begin();
  s.begin(1);
  s.act("8");
  expect(s.state.show).toBeNull();
  s.act("iron");
  s.act("together");
  expect(s.state.picked).toBe("iron");
});
test("the guide is short enough to read", () => {
  for (const { say } of guide) expect(say.length).toBeLessThan(115);
});
