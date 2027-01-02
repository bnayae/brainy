import { expect, test, vi } from "vitest";
import game from "../index";
import words from "../packs/words.json";
import { type Event, moments, Session, soFar } from "./index";

const journeys = game.packs[0]?.items ?? [];
const make = (more = {}) => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  return { s: new Session({ journeys, onFinish, onMoment, now: () => 5, ...more }), onFinish, onMoment };
};
const way: Event[] = [
  { kind: "part", id: "trunk" },
  { kind: "fork", id: "trunk" },
  { kind: "part", id: "near" },
  { kind: "fork", id: "near" },
  { kind: "part", id: "small" },
  { kind: "part", id: "venule" },
  { kind: "beside", yes: true },
  { kind: "doing", doing: "hold" },
  { kind: "open", much: 1 },
  { kind: "doing", doing: "through" },
  { kind: "doing", doing: "out" },
];

test("the whole way: at every moment there is one thing to do, and it is told", () => {
  const { s, onFinish, onMoment } = make();
  const seen = way.map((e) => {
    s.on(e);
    return s.state.moment;
  });
  expect(seen).toEqual([
    "swim",
    "first",
    "nearer",
    "second",
    "narrow",
    "place",
    "beside",
    "hold",
    "hold",
    "through",
    "out",
  ]);
  expect(onFinish).toHaveBeenCalledExactlyOnceWith({ correct: 2, total: 2, durationMs: 0 });
  expect(onMoment).toHaveBeenCalledExactlyOnceWith("arrived");
  for (const m of moments) expect(words[m].title.length).toBeGreaterThan(3);
});

test("a wrong turn brings one back to the same fork, and counts once", () => {
  const { s, onFinish } = make();
  for (const e of [
    ...way.slice(0, 2),
    { kind: "part", id: "nearNot" },
    { kind: "doing", doing: "round" },
    { kind: "again", id: "trunk" },
  ] as Event[])
    s.on(e);
  expect(s.state.moment).toBe("first");
  s.on({ kind: "part", id: "nearNot" });
  expect(s.state.moment).toBe("lost");
  for (const e of way.slice(2)) s.on(e);
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, total: 2 }));
});

test("whoever swims past the gap comes to it again", () => {
  const { s } = make();
  for (const e of way.slice(0, 7)) s.on(e);
  s.on({ kind: "beside", yes: false });
  expect(s.state.moment).toBe("place");
  s.on({ kind: "doing", doing: "round" });
  expect(s.state.moment).toBe("missed");
  s.on({ kind: "again", id: "venule" });
  s.on({ kind: "beside", yes: true });
  expect(s.state.moment).toBe("beside");
});

test("the next journey turns elsewhere, and what was reached waits", () => {
  const { s } = make();
  expect(s.begun).toBeNull();
  for (const e of way.slice(0, 5)) s.on(e);
  const { journey } = s.state;
  expect(s.begun).toEqual({ journey: journey.id, from: "near" });
  expect(make({ saved: s.begun }).s.state).toMatchObject({ journey, part: "near", moment: "nearer" });
  for (const e of way.slice(5)) s.on(e);
  expect(s.begun).toBeNull();
  const old = s.state.journey.turns;
  s.next();
  expect(s.state).toMatchObject({ at: 1, moment: "swim", missed: [] });
  expect(s.state.journey.turns).not.toEqual(old);
  for (const saved of [
    null,
    7,
    { at: 0, from: "near" },
    { journey: "gone" },
    { journey: journey.id, from: "moon" },
  ])
    expect(make({ saved }).s.state.moment).toBe("swim");
});

test("they come by chance, and neither of the last two comes again, also in the next visit", () => {
  const firsts = new Set<string>();
  for (let seed = 1; seed < 100; seed++) {
    let n = seed * 7919;
    const random = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    let kept: unknown;
    const keep = {
      read: () => kept,
      write: (v: unknown) => {
        kept = JSON.parse(JSON.stringify(v));
      },
    };
    const seen: string[] = [];
    for (let visit = 0; visit < 3; visit++) {
      const { s } = make({ keep, random });
      for (let i = 0; i < 3; i++) {
        seen.push(s.state.journey.id);
        for (const e of way) s.on(e);
        s.next();
      }
      // It had begun already, so it was there as well.
      seen.push(s.state.journey.id);
    }
    firsts.add(seen[0] as string);
    seen.forEach((id, i) => void expect(seen.slice(Math.max(0, i - 2), i)).not.toContain(id));
  }
  expect(firsts.size).toBe(journeys.length);
});

test("a hint only where one chooses", () => {
  const { s } = make();
  s.hint();
  expect(s.state.hint).toBe(false);
  s.on({ kind: "fork", id: "trunk" });
  s.hint();
  expect(s.state.hint).toBe(true);
  expect(s.hints).toBe(false);
});

test("whoever listens hears how it goes: each part of the way, each wrong turn, and the end", () => {
  const { s } = make();
  const seen = way.map((e) => {
    s.on(e);
    return soFar(s.state);
  });
  expect(seen.map((x) => x.right)).toEqual([0, 0, 1, 1, 2, 3, 3, 3, 3, 3, 4]);
  expect(seen.map((x) => x.over).indexOf(true)).toBe(way.length - 1);
  const { s: lost } = make();
  const wrong = (["nearNot", "trunk", "nearNot"] as const).map((id) => {
    lost.on({ kind: "part", id });
    return soFar(lost.state).wrong;
  });
  expect(wrong).toEqual([1, 0, 1]);
});
