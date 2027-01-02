import { type Keep, Lately } from "@brainy/game-sdk";
import { describe, expect, test } from "vitest";
import game from "../index";
import guide from "../packs/guide.json";
import {
  breathAt,
  type Cross,
  caughtAt,
  downAt,
  type Feed,
  gapsOf,
  joined,
  makes,
  named,
  nextAfter,
  Session,
  soFar,
  wholeOf,
} from "./index";

const rounds = game.packs[0]?.items ?? [];
const DT = 0.05;
/** Chances that are the same every time. */
const chance = (seed: number) => {
  let n = seed * 7919 + 1;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
/** As it is written in the pack, so that a test can count with it. */
const written = { fed: [], made: rounds };
const begin = (saved: unknown = { round: "three-heads", ...written }, random = chance(1), keep?: Keep) => {
  const seen = { moments: [] as string[], results: [] as { correct: number; total: number }[] };
  const s = new Session({
    rounds,
    saved,
    onMoment: (m) => seen.moments.push(m),
    onFinish: (r) => seen.results.push(r),
    now: () => 0,
    keep,
    random,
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
    const { s } = begin({ ...written, round: "three-heads", fed: [1] });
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
    const { s, wait } = begin({ ...written, round: "first-way" });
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
    const { s, wait } = begin({ ...written, round: "first-way" });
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
  // From the beginning it is another sea.
  expect(s.state.at).toBe(0);
  expect(named((s.state.round as Feed).order)).not.toBe(named((rounds[0] as Feed).order));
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
  expect(s.begun).toMatchObject({ round: "other-order", fed: [] });
  // Whatever was made up is the same when one comes back.
  const back = begin(JSON.parse(JSON.stringify(s.begun)), chance(77)).s;
  expect(back.rounds).toEqual(s.rounds);
  expect(begin({ round: "two-gulps", fed: "x" }).s.state.at).toBe(4);
  // Who ate before it was made up anew isn't known any more.
  expect(begin({ round: "three-heads", fed: [0, 1, 2] }).s.state.fed).toEqual([]);
  for (const odd of [null, 7, { round: "gone" }, { fed: [1] }, { made: [1, 2] }])
    expect(begin(odd).s.state.at).toBe(0);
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

describe("what is made up", () => {
  const sea = (seed: number) => {
    const random = chance(seed);
    const all = joined(rounds, makes(rounds, new Lately(undefined, 8), random));
    if (!all) throw new Error(`${seed} can't be played`);
    return all;
  };
  test("in hundreds of seas each head eats once, and the second order has one that comes more often", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 600; seed++) {
      const [one, two] = sea(seed) as [Feed, Feed];
      expect(new Set([...one.order, ...two.order]).size).toBe(6);
      expect([one.order.length, two.order.length, new Set(two.order).size]).toEqual([3, 4, 3]);
      // It is said that a fish flies for nearly two seconds.
      for (const { flight } of [one, two]) {
        expect(flight).toBeGreaterThanOrEqual(1.5);
        expect(flight).toBeLessThan(2);
      }
      orders.add(named(one.order));
    }
    // Three of six, and each three in two orders.
    expect(orders.size).toBe(40);
  });
  test("there is always one quiet time that our way fits into, and it is seen on the clock", () => {
    const where = new Set<number>();
    for (let seed = 1; seed <= 600; seed++) {
      const [first, longer, twice] = sea(seed).slice(2) as [Cross, Cross, Cross];
      for (const r of [first, longer, twice]) {
        const room = gapsOf(r.beats).filter((g) => g > r.crossing);
        expect(room.length, `${seed} ${r.id}`).toBe(1);
        expect(room[0]).toBeGreaterThanOrEqual(r.crossing + 0.9);
        // Not every moment is right, or nobody would have to think.
        expect(((room[0] ?? 0) - r.crossing) / wholeOf(r.beats), `${seed} ${r.id}`).toBeLessThan(0.4);
      }
      // What is said there is so: a longer way, a shorter round, and only both quiet times together are enough.
      expect(longer.crossing).toBeGreaterThan(first.crossing);
      expect(wholeOf(longer.beats)).toBeLessThan(wholeOf(first.beats));
      expect(longer.beats[0]?.long).toBeLessThan(first.beats[0]?.long ?? 0);
      for (const b of longer.beats) expect(b.long).toBeLessThan(longer.crossing);
      expect(first.beats.map((b) => b.does)).toEqual(["swallows", "rests", "blows"]);
      const gaps = gapsOf(twice.beats);
      expect(gaps).toHaveLength(2);
      where.add(gaps.indexOf(Math.max(...gaps)));
    }
    expect(where.size).toBe(2);
  });
  test("somebody who looks gets through any sea", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { s, feeds, passes, seen } = begin(null, chance(seed));
      for (const r of s.rounds) {
        if (r.kind === "feed") feeds();
        else passes();
        expect(s.state.done, `${seed} ${r.id}`).toBe(true);
        s.next();
      }
      expect(seen.results).toHaveLength(1);
    }
  });
  test("none of the last orders comes again, also in the next visit", () => {
    for (let seed = 1; seed <= 40; seed++) {
      let kept: unknown;
      const keep = {
        read: () => kept,
        write: (v: unknown) => {
          kept = JSON.parse(JSON.stringify(v));
        },
      };
      const random = chance(seed);
      const seen: string[] = [];
      for (let visit = 0; visit < 12; visit++) {
        const { s } = begin(null, random, keep);
        const order = named((s.state.round as Feed).order);
        expect(seen.slice(-8)).not.toContain(order);
        seen.push(order);
      }
    }
  });
});
