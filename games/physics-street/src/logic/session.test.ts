import { describe, expect, test, vi } from "vitest";
import game from "../index";
import guide from "../packs/guide.json" with { type: "json" };
import { rolls } from "./cart";
import { solves } from "./fall";
import {
  type Act,
  DENSE,
  falls,
  flies,
  floats,
  layers,
  make,
  type Options,
  PULLS,
  Session,
  slips,
  type Trip,
} from "./index";
import { LOWER, MARKS, stops } from "./slope";

const rounds = game.packs[0]?.items ?? [];
const begin = (more: Partial<Options> = {}) => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  const s = new Session({ rounds, onFinish, onMoment, now: () => 0, chance: () => 0, ...more });
  const play = (...all: Act[]) => {
    for (const a of all) {
      s.act(a);
      s.shown();
    }
  };
  return { s, play, onFinish, onMoment };
};

/** What is right at the board, one round after the other. */
const slope = ["rubber", "coarse", "mid", "goes", "together", "rough"] as const;
/** And at the cart, where it depends on how it came out. */
const answer = ({ state }: Session) =>
  state.round.choices.find((c) => solves(state.round.id, c.act, state))?.act as Act;
const wrong = (s: Session) => s.state.round.choices.find((c) => c.act !== answer(s))?.act as Act;
/** Three worlds beside the ruler, each with the right mark, and then all of them together. */
const jumps = (s: Session) => {
  for (let i = 0; i < 3; i++) {
    if (i) s.next();
    s.act(s.state.round.choices[0]?.act as Act);
    for (let k = 0; k < 3 && !s.state.show; k++) {
      const { world, mark, step, n } = s.state.trip as Trip;
      const [over, under] = PULLS[world];
      s.mark(step === "share" ? over - n : step === "one" ? under - n : under - mark);
      if (step !== "guess") s.leap();
    }
    // Nothing stands over whoever jumps but what the jump is for.
    expect(s.told.more).toBe("");
    expect(s.told.title).toMatch(/^קופצים ובודקים/);
    s.shown();
  }
  s.next();
};
/** Somebody turns the wheel until the box slides. */
const up = (s: Session) => {
  for (let i = 0; i < 60 && !s.state.show; i++) s.turn(1);
  s.shown();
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
  test("what is lighter than as much water floats, whatever it weighs", () => {
    const all = Object.keys(DENSE) as (keyof typeof DENSE)[];
    expect(all.filter(floats)).toEqual(["apple", "ice", "candle"]);
    // The numbers that are written are the real ones, rounded.
    expect([DENSE.apple, DENSE.ice].map((d) => d.toFixed(1))).toEqual(["0.8", "0.9"]);
    expect(Math.round(DENSE.coin)).toBe(9);
  });
  test("what slides is held less than what stands, and so it goes on where it wouldn't begin", () => {
    for (const on of layers) expect(stops(on), on).toBeLessThan(slips(on));
    expect(LOWER).toBeLessThan(slips("wood"));
    expect(LOWER).toBeGreaterThan(stops("wood"));
    // Half of what presses on it: 26.6 degrees.
    expect(slips("wood")).toBeCloseTo(26.57, 1);
    expect([...layers].sort((a, b) => slips(a) - slips(b))[0]).toBe("ice");
    // Each of them leaves a mark of its own, apart from the two that are the same.
    expect(Math.abs(slips("coarse") - slips("rubber"))).toBeGreaterThan(5);
    expect(Object.values(MARKS).filter((m) => Math.abs(m - slips("wood")) < 5)).toEqual([MARKS.mid]);
  });
  test("the same air pushes the same cart equally far, and a heavier one less far", () => {
    const [empty, full] = [rolls({ stones: 0, big: true }), rolls({ stones: 6, big: true })];
    expect(empty.lasts).toBe(full.lasts);
    expect(full.far).toBeLessThan(empty.far / 2);
    expect(full.far).toBeGreaterThan(0.2);
    for (const r of [empty, full]) {
      // Always onwards, and slower and slower once the balloon is empty.
      const all = Array.from({ length: 41 }, (_, i) => r.at((r.stops * i) / 40));
      expect(all).toEqual([...all].sort((a, b) => a - b));
      expect(r.at(r.stops + 9)).toBe(r.far);
      expect(r.at(0)).toBe(0);
    }
  });
  test("every round has one answer, and every other choice is told why", () => {
    // The others are in made.test.ts, because each time they come out another way.
    for (const r of rounds.filter((r) => !make(r.id, () => 0) && r.id !== "leap")) {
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
  for (const a of [
    "together",
    "7",
    "apple",
    "floats",
    "leap",
    ...slope,
    "cart",
    "cart",
    "cart",
    "8",
  ] as const) {
    s.next();
    // The cart has a question of its own before its first step.
    if (s.state.opens) s.next();
    if (a === "leap") jumps(s);
    else play(a === "cart" ? answer(s) : a);
    // The board is turned up by hand.
    if (a === "mid") up(s);
  }
  expect(onMoment.mock.calls.flat()).toEqual(
    ["story", "first", "next", "float", "same", "leap", "layer", "grain", "tilt", "start", "load", "dare", "puff", "wall", "stones", "around"], // biome-ignore format: in a line
  );
  expect(onFinish).toHaveBeenCalledWith({ correct: 15, total: 15, durationMs: 0 });
  s.next();
  expect(s.state.opens).toBe(true);
});
test("whoever is surprised sees why, and tries it once more with two apples", () => {
  const { s, play, onFinish } = begin();
  s.begin("first");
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
  play("coin");
  s.next();
  play("sinks");
  s.begin("around");
  play("12", "5", "8");
  expect(onFinish).toHaveBeenCalledWith({ correct: 0, total: 15, durationMs: 0 });
});
test("a hint is small, and goes away with the next choice", () => {
  const { s, play } = begin();
  expect(s.hints).toBe(false);
  s.begin("next");
  s.hint();
  expect(s.told.more).toContain("בכמה 3 גדול");
  expect(s.hints).toBe(false);
  play("6");
  expect(s.hints).toBe(true);
});
test("what was reached waits, and whatever else was kept is no problem", () => {
  const { s, play } = begin();
  expect(s.begun).toBeNull();
  s.begin("first");
  play("iron");
  expect(s.begun).toEqual({ round: "twins", tried: [], first: { first: false } });
  s.begin("next");
  play("5");
  const kept = JSON.parse(JSON.stringify(s.begun));
  const again = begin({ saved: kept });
  expect(again.s.state).toMatchObject({ round: { id: "next" }, tried: ["5"], opens: false });
  for (const a of ["7", "apple", "sinks", "leap", "ice", "rubber"] as const) {
    if (a === "leap") again.s.begin("layer");
    else again.play(a);
    if (a === "leap") continue;
    again.s.next();
  }
  expect(again.s.begun).toMatchObject({ first: { next: false, float: true, same: false, layer: false } });
  again.s.begin("around");
  again.play("8");
  expect(again.onFinish).toHaveBeenCalledWith({ correct: 2, total: 15, durationMs: 0 });
  for (const saved of [null, 7, "x", {}, { round: "no" }, { round: "next", tried: 3, first: null }])
    expect(begin({ saved }).s.state.show).toBeNull();
});
test("what isn't there to choose does nothing, and neither does a choice while something falls", () => {
  const { s } = begin();
  s.begin("first");
  s.act("8");
  expect(s.state.show).toBeNull();
  s.act("iron");
  s.act("together");
  expect(s.state.picked).toBe("iron");
});
test("the guide is short enough to read", () => {
  for (const { say } of guide) expect(say.length).toBeLessThan(115);
});

test("the points at the sides open one at a time, show what helps next, and never say what floats", () => {
  const { s, play } = begin();
  expect(s.points).toEqual([]);
  s.begin("float");
  expect(s.points.map((p) => [p.id, p.side])).toEqual([
    ["push", "left"],
    ["air", "left"],
    ["fall", "left"],
    ["size", "right"],
    ["weight", "right"],
    ["shape", "right"],
  ]);
  const next = () => s.points.filter((p) => p.next).map((p) => p.id);
  expect(next()).toEqual(["push"]);
  s.point("push");
  expect(s.told.title).toBe("המים דוחפים למעלה");
  expect(next()).toEqual(["weight"]);
  s.point("air");
  expect(s.points.filter((p) => p.open).map((p) => p.id)).toEqual(["air"]);
  s.point("air");
  expect(s.told.title).toBe("מי יצוף?");
  for (const p of s.points) expect(`${p.title} ${p.more}`).not.toMatch(/התפוח (יצוף|צף)|המטבע (ישקע|שוקע)/);
  // While something falls there is nothing to read, and what was opened stays known.
  s.point("size");
  s.act("apple");
  expect(s.points).toEqual([]);
  expect(s.state.point).toBeNull();
  s.shown();
  s.next();
  expect(s.points.filter((p) => p.seen).map((p) => p.id)).toEqual(["push", "air", "size"]);
  play("floats");
  expect(s.told.title).toBe("נכון, הקרח צף");
});

test("first one sets a mark, then turns the board up by hand, and the box slides by itself", () => {
  const { s } = begin();
  s.begin("tilt");
  expect(s.turn(5)).toBe(0);
  s.act("high");
  expect(s.state).toMatchObject({ angle: 0, picked: "high", show: null, done: false });
  expect(s.told.more).toContain("מסובבים את הגלגל");
  expect(s.turn(-4)).toBe(0);
  expect(s.turn(10)).toBe(10);
  // Whoever thinks again sets another mark.
  s.let();
  expect(s.state).toMatchObject({ angle: null, picked: null });
  s.act("mid");
  expect(s.turn(20)).toBe(20);
  // The points at the sides are there meanwhile, and one may look at the two forces.
  s.point("pulls");
  expect(s.told.title).toBe("שני כוחות");
  s.turn(10);
  expect(s.state).toMatchObject({ angle: null, done: true, missed: false, show: { what: "raise" } });
  s.shown();
  expect(s.told.title).toBe("נכון, ממש ליד הסימן");
});
test("the points at the board are others, and none of them says what holds best", () => {
  const { s } = begin();
  s.begin("layer");
  expect(s.points.map((p) => [p.id, p.side])).toEqual([
    ["rub", "left"],
    ["pulls", "left"],
    ["begin", "left"],
    ["layers", "right"],
    ["angle", "right"],
    ["loads", "right"],
  ]);
  for (const r of rounds.filter((r) => ["layer", "grain", "tilt", "start", "load", "dare"].includes(r.id))) {
    const right = r.choices.find((c) => solves(r.id, c.act))?.word ?? "";
    for (const p of r.points ?? []) expect(`${p.title} ${p.more}`, `${r.id} ${p.id}`).not.toContain(right);
  }
});
test("the points at the cart are others too, and none of them says where it goes, or who wins", () => {
  const { s } = begin();
  s.begin("puff");
  expect(s.told.title).toBe("מה דוחף טיל למעלה?");
  expect(s.points).toEqual([]);
  s.next();
  expect(s.points.map((p) => [p.id, p.side])).toEqual([
    ["pair", "left"],
    ["gas", "left"],
    ["moves", "left"],
    ["aim", "right"],
    ["brick", "right"],
    ["mass", "right"],
  ]);
  for (const r of rounds.filter((r) => ["puff", "wall", "stones"].includes(r.id))) {
    const right = r.choices.find((c) => solves(r.id, c.act))?.word ?? "";
    for (const p of r.points ?? []) expect(`${p.title} ${p.more}`, `${r.id} ${p.id}`).not.toContain(right);
    expect(r.hint, r.id).not.toContain(right);
  }
});
test("another subject leads to the cart, and one's own place in the street waits", () => {
  const { s, play } = begin();
  s.begin("next");
  play("5");
  const mine = s.begun;
  s.visit("puff");
  expect(s.told.title).toBe("מהסירה אל העגלה");
  expect(s.begun).toEqual(mine);
  s.next();
  play(wrong(s));
  expect(s.begun).toMatchObject({ round: "next", tried: ["5"] });
  s.next();
  play(answer(s));
  s.next();
  play(answer(s));
  // After the last round of the cart one is where one was, and nothing of it is lost.
  s.next();
  expect(s.state).toMatchObject({ round: { id: "next" }, tried: ["5"], visits: false });
  expect(s.begun?.first).toEqual({ next: false, puff: false, wall: true, stones: true });
  // Whoever goes away in the middle and comes in by the gate is there too.
  s.visit("puff");
  s.visit("no such round");
  s.leave();
  expect(s.state.round.id).toBe("next");
});
test("whoever was nowhere in the street goes on to the moon after the cart", () => {
  const { s, play } = begin();
  s.visit("stones");
  expect(s.state.opens).toBe(false);
  expect(s.begun).toBeNull();
  play(answer(s));
  s.next();
  expect(s.state).toMatchObject({ round: { id: "around" }, visits: false });
  s.visit("puff");
  s.leave();
  expect(s.state.round.id).toBe("around");
});
