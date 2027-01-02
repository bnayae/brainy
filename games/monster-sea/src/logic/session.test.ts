import { describe, expect, test } from "vitest";
import game from "../index";
import guide from "../packs/guide.json";
import {
  breathAt,
  type Cross,
  caughtAt,
  downAt,
  type Feed,
  nextAfter,
  Session,
  soFar,
  wholeOf,
} from "./index";

const rounds = game.packs[0]?.items ?? [];
const DT = 0.05;
const begin = (saved?: unknown) => {
  const seen = { moments: [] as string[], results: [] as { correct: number; total: number }[] };
  const s = new Session({
    rounds,
    saved,
    onMoment: (m) => seen.moments.push(m),
    onFinish: (r) => seen.results.push(r),
    now: () => 0,
  });
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) s.tick(DT);
  };
  /** Somebody who found the order: looks who comes next, and throws to that one. */
  const feeds = () => {
    for (let i = 0; i < 400 && !s.state.done; i++) {
      const r = s.state.round as Feed;
      const land = downAt(r, s.time + r.flight);
      if (!s.state.fed.includes(land) && nextAfter(r, s.time) === land) {
        s.mark(land);
        s.throws();
      }
      wait(0.2);
    }
  };
  /** Somebody who sees where the way fits. */
  const passes = () => {
    const r = s.state.round as Cross;
    const whole = wholeOf(r.beats);
    if (!s.state.clock) {
      // The first time at the worst moment.
      while (caughtAt(r.beats, s.time, r.crossing) === null) wait(DT);
      s.go();
      wait(r.crossing + 1);
      expect(s.state.phase).toBe("caught");
      s.back();
    }
    let to = 0;
    while (caughtAt(r.beats, to, r.crossing) !== null) to += 0.1;
    s.turn((to + 0.15) / whole - s.state.arc);
    s.go();
    wait(whole + r.crossing + 1);
  };
  return { s, seen, wait, feeds, passes };
};

describe("her heads", () => {
  test("come down in an order that comes again", () => {
    const r = rounds[1] as Feed;
    const one = r.order.map((_, i) => downAt(r, (i + 0.5) * r.beat));
    expect(one).toEqual(r.order);
    expect(downAt(r, (r.order.length + 0.5) * r.beat)).toBe(r.order[0]);
  });
  test("whoever throws to the one that is down now is late, and is told so", () => {
    const { s, wait } = begin();
    wait(0.6);
    s.mark(s.down as number);
    expect(s.throws()).toEqual({ head: 0, hit: false });
    expect(s.ready).toBe(false);
    wait(2);
    expect(s.state.missed).toBe("late");
    expect(s.told).toBe((rounds[0] as Feed).tells.late);
    expect(s.state.fed).toEqual([]);
    s.hint();
    expect(s.told).toBe(rounds[0]?.hints.late);
  });
  test("whoever knows who comes next feeds them all", () => {
    const { s, feeds, seen } = begin();
    feeds();
    expect(s.state.done).toBe(true);
    expect([...s.state.fed].sort()).toEqual([0, 1, 2]);
    expect(seen.moments).toEqual(["three-heads"]);
    s.next();
    expect(s.state.round.id).toBe("other-order");
    expect(s.state.fed).toEqual([0, 1, 2]);
    feeds();
    expect([...s.state.fed].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });
  test("one goes from one hungry head to the next, and never to one that has eaten", () => {
    const { s } = begin({ round: "three-heads", fed: [1] });
    expect(s.state.fed).toEqual([1]);
    s.mark(0);
    s.step(1);
    expect(s.state.mark).toBe(2);
    s.step(1);
    expect(s.state.mark).toBe(0);
    s.mark(1);
    expect(s.ready).toBe(false);
  });
});

describe("past the whirlpool", () => {
  test("a way is caught at the first moment that she swallows", () => {
    const beats = (rounds[2] as Cross).beats;
    expect(caughtAt(beats, 1, 4)).toBe(0);
    expect(caughtAt(beats, 5, 4)).toBe(null);
    expect(caughtAt(beats, 9, 4)).toBe(3);
    expect(caughtAt(beats, 9 + 12 * 3, 2.9)).toBe(null);
    expect(breathAt(beats, 12 + 6).does).toBe("rests");
  });
  test("the first time is a guess without a clock. Then one sees where the way touched, and turns it", () => {
    const { s, wait } = begin({ round: "first-way", fed: [] });
    expect(s.state.fed).toEqual([0, 1, 2, 3, 4, 5]);
    expect(s.state.clock).toBe(false);
    s.turn(0.3);
    expect(s.state.arc).toBe(0);
    wait(9);
    s.go();
    expect(s.state.phase).toBe("goes");
    expect(s.caught).toBeCloseTo(3, 1);
    wait(3.2);
    expect(s.state.phase).toBe("caught");
    s.back();
    expect(s.state.clock).toBe(true);
    expect(s.state.arc).toBeCloseTo(9 / 12, 2);
    // Onto the quiet water, and there it waits for its time.
    s.turn(5.2 / 12 - s.state.arc);
    s.go();
    expect(s.state.phase).toBe("waits");
    wait(3);
    expect(s.state.phase).toBe("waits");
    wait(12);
    expect(s.state.done).toBe(true);
  });
  test("whoever steers by hand isn't led any more, and may be taken, or pass", () => {
    const { s, wait } = begin({ round: "first-way" });
    wait(5.5);
    s.go();
    s.hand();
    wait(8);
    expect([s.state.phase, s.state.done]).toEqual(["plans", false]);
    s.taken();
    expect(s.state.missed).toBe("caught");
    s.back();
    s.passed();
    expect(s.state.done).toBe(true);
  });
  test("every round can be passed, and not from every moment", () => {
    for (const r of rounds) {
      if (r.kind !== "cross") continue;
      const whole = wholeOf(r.beats);
      const good = Array.from({ length: 100 }, (_, i) =>
        caughtAt(r.beats, (i / 100) * whole, r.crossing),
      ).filter((c) => c === null).length;
      expect(good).toBeGreaterThan(3);
      expect(good).toBeLessThan(45);
    }
  });
});

test("all of it, from the first head to the open sea", () => {
  const { s, seen, feeds, passes } = begin();
  for (const r of rounds) {
    expect(s.state.round.id).toBe(r.id);
    if (r.kind === "feed") feeds();
    else passes();
    expect(s.state.done).toBe(true);
    s.next();
  }
  expect(seen.moments).toEqual(rounds.map((r) => r.id));
  expect(seen.results).toEqual([{ correct: 5, total: 5, durationMs: 0 }]);
  expect(s.state.at).toBe(0);
});
test("while something is explained everything waits", () => {
  const { s, wait } = begin();
  wait(1);
  s.point("order");
  expect(s.still).toBe(true);
  wait(5);
  expect(s.time).toBeCloseTo(1, 5);
  s.point("order");
  expect([s.still, s.state.seen]).toEqual([false, ["order"]]);
  s.point("nothing like it");
  expect(s.state.point).toBe(null);
});
test("what waits in the middle comes back, and what is old or strange does no harm", () => {
  const { s, feeds } = begin();
  expect(s.begun).toBe(null);
  feeds();
  expect(s.begun).toEqual({ round: "other-order", fed: [] });
  expect(begin({ round: "two-gulps", fed: "x" }).s.state.at).toBe(4);
  for (const odd of [null, 7, { round: "gone" }, { fed: [1] }]) expect(begin(odd).s.state.at).toBe(0);
});
test("every line is there, and the guide has its signs", () => {
  for (const r of rounds) {
    expect(r.hints.start).toBeTruthy();
    for (const w of r.kind === "feed" ? ["late", "other", "carried"] : ["caught"])
      expect(r.hints[w]).toBeTruthy();
  }
  expect(guide.every((g) => g.say.length > 20 && g.sign)).toBe(true);
});

test("whoever listens hears how it goes: each head that has eaten, each miss, and that a round is over", () => {
  const { s, feeds, wait } = begin();
  expect(soFar(s.state)).toMatchObject({ wrong: 0, right: 0, over: false });
  wait(0.6);
  s.mark(s.down as number);
  s.throws();
  wait(2);
  expect(soFar(s.state).wrong).toBe(1);
  feeds();
  expect(soFar(s.state)).toMatchObject({ over: true, at: s.state.round.id });
  expect(soFar(s.state).right).toBeGreaterThan(1);
});
