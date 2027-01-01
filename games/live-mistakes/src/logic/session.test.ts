import { describe, expect, test } from "vitest";
import game from "../index";
import { Session, type Side, soFar, told } from "./index";

const pairs = game.packs[0]?.items ?? [];
/** Numbers as one wants them, and after them the last one again and again. */
const drawn = (...all: number[]) => {
  let i = 0;
  return () => all[Math.min(i++, all.length - 1)] ?? 0;
};
const begin = (saved?: unknown, random = drawn(0.3)) => {
  const seen = { moments: [] as string[], results: [] as unknown[] };
  const s = new Session({
    pairs,
    saved,
    random,
    now: () => 0,
    onMoment: (m) => seen.moments.push(m),
    onFinish: (r) => seen.results.push(r),
  });
  const other = (side: Side): Side => (side ? 0 : 1);
  const say = (side: Side) => {
    s.choose(side);
    s.said();
  };
  /** By ear: the right one, or the other. */
  const ear = (right = true) => {
    const at: Side = s.state.sides[0] === s.state.heard ? 0 : 1;
    s.choose(right ? at : other(at));
  };
  return { s, seen, say, ear, other };
};

describe("the mistake comes alive", () => {
  test("a wrong mouth says its word, it comes alive, one sees what changed, and puts it right", () => {
    const { s, say, other } = begin();
    const want = s.answer;
    s.choose(other(want));
    expect(s.state.step).toBe("says");
    s.said();
    expect([s.state.step, s.state.missed]).toEqual(["oops", true]);
    s.next();
    expect(s.state.step).toBe("see");
    // The one that was wrong isn't offered again, so one looks at the other.
    expect([s.can(want), s.can(other(want))]).toEqual([true, false]);
    s.choose(other(want));
    expect(s.state.step).toBe("see");
    say(want);
    expect(s.state.step).toBe("yes");
  });
  test("the right mouth at once goes on to the ear", () => {
    const { s, say, seen } = begin();
    say(s.answer);
    expect([s.state.step, s.state.missed]).toEqual(["yes", false]);
    s.next();
    expect([s.state.step, s.state.chosen]).toEqual(["ear", null]);
    expect(["want", "got"]).toContain(s.state.heard);
    expect(seen.moments).toEqual([]);
  });
  test("all the pairs to the end: what was told by ear is counted, and a mistake with the mouths isn't held against one", () => {
    const { s, say, ear, other, seen } = begin();
    pairs.forEach((_, i) => {
      if (i === 1) {
        say(other(s.answer));
        s.next();
      }
      say(s.answer);
      s.next();
      ear(i !== 2);
      expect([s.state.step, s.state.right]).toEqual(["told", i !== 2]);
      s.next();
    });
    expect(s.state.step).toBe("end");
    expect(seen.results).toEqual([{ correct: pairs.length - 1, total: pairs.length, durationMs: 0 }]);
    expect(new Set(seen.moments)).toEqual(new Set(pairs.map((p) => p.id)));
    s.next();
    expect([s.state.step, s.state.at]).toEqual(["ask", 0]);
  });
  test("nobody is stuck: in every step something leads on, and nothing does twice", () => {
    const { s, say, ear } = begin();
    const leads = () => s.chooses || ["says", "oops", "yes", "told", "end"].includes(s.state.step);
    for (let i = 0; i < 40; i++) {
      expect(leads()).toBe(true);
      const before = s.state;
      if (s.state.step === "ear") ear();
      else if (s.chooses) say(s.state.step === "see" ? s.answer : ((i % 2) as Side));
      else s.next();
      expect(s.state).not.toBe(before);
    }
    const { step } = s.state;
    s.said();
    expect(s.state.step).toBe(step);
  });
});

describe("the order", () => {
  test("another one every time, always with all of them", () => {
    const orders = [0.01, 0.4, 0.8].map((r) => begin(undefined, () => r).s.pairs.map((p) => p.id));
    expect(new Set(orders.map(String)).size).toBe(3);
    for (const o of orders) expect([...o].sort()).toEqual(pairs.map((p) => p.id).sort());
  });
  test("the word that she wants is on either side", () => {
    expect([0.2, 0.9].map((r) => begin(undefined, () => r).s.answer)).toEqual([0, 1]);
  });
  test("any pair can be begun from the menu, and one that isn't there changes nothing", () => {
    const { s } = begin();
    s.begin("coat-goat");
    expect([s.state.pair.id, s.state.step]).toEqual(["coat-goat", "ask"]);
    const was = s.state;
    s.begin("cat-dog");
    expect(s.state).toBe(was);
  });
});

describe("what waits for the next time", () => {
  test("nothing before something was done", () => {
    expect(begin().s.begun).toBeNull();
  });
  test("one comes back to the same pair in the same order, also in the round by ear", () => {
    const { s, say, ear } = begin();
    say(s.answer);
    s.next();
    const back = begin(s.begun, () => 0.9).s;
    expect(back.pairs.map((p) => p.id)).toEqual(s.pairs.map((p) => p.id));
    expect([back.state.at, back.state.step]).toEqual([0, "ear"]);
    ear();
    expect(s.begun).toMatchObject({ at: 1, ear: false });
  });
  test("whatever is old or broken only begins anew", () => {
    const order = pairs.map((p) => p.id);
    for (const saved of [
      "x",
      7,
      null,
      {},
      { order, at: 99 },
      { order, at: -1 },
      { order, at: 0.5 },
      { order: order.slice(1), at: 0 },
      { order: [...order.slice(1), order[1]], at: 0 },
      { order: [...order.slice(1), "cat-dog"], at: 0 },
    ])
      expect(begin(saved).s.state).toMatchObject({ at: 0, step: "ask" });
  });
});

test("a hint is only where one chooses, and goes away with the choice", () => {
  const { s, say } = begin();
  s.hint();
  expect(s.state.hint).toBe(true);
  say(s.answer);
  expect([s.state.hint, s.hints]).toEqual([false, false]);
  s.hint();
  expect(s.state.hint).toBe(false);
});

test("every step tells in one short title what it is about, and what is next to it", () => {
  const { s, say, ear, other } = begin();
  const titles = new Set<string>();
  const look = () => {
    const { title, more } = told(s.state);
    const all = title.map((t) => (typeof t === "string" ? t : s.state.pair[t.word].id)).join("");
    expect(all.length).toBeLessThan(40);
    expect(more.length).toBeGreaterThan(5);
    titles.add(`${s.state.step} ${all}`);
  };
  look();
  say(other(s.answer));
  look();
  s.next();
  look();
  say(s.answer);
  look();
  s.next();
  look();
  // The title doesn't tell which one was heard.
  expect(told(s.state).title.filter((t) => typeof t !== "string")).toHaveLength(2);
  ear(false);
  look();
  expect(titles.size).toBe(6);
});

test("whoever listens hears how it goes: each choice, and that a pair is over", () => {
  const { s, say, ear, other } = begin();
  say(other(s.answer));
  expect(soFar(s.state)).toMatchObject({ wrong: 1, right: 0, over: false, at: s.state.pair.id });
  s.next();
  expect(soFar(s.state).wrong).toBe(0);
  say(s.answer);
  expect(soFar(s.state)).toMatchObject({ wrong: 0, right: 1, over: false });
  s.next();
  ear(false);
  expect(soFar(s.state)).toMatchObject({ wrong: 1, right: 0, over: true });
});
