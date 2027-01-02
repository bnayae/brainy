import { expect, test, vi } from "vitest";
import game from "..";
import { homeBy, type Point, Session, secondsOf, speeds, type Vehicle } from ".";

const [plan] = game.packs[0]?.items ?? [];
const start = (more = {}) => {
  const onFinish = vi.fn();
  return {
    onFinish,
    s: new Session({ plans: plan ? [plan] : [], onFinish, onMoment: vi.fn(), now: () => 0, ...more }),
  };
};
/** All of the leg: one chooses, counts the days, and comes to Iceland. */
const goes = (s: Session, by: Vehicle, days = 7) => {
  if (s.state.phase === "opens") s.next();
  s.ride(by);
  s.arrive();
  s.next();
  s.count(days - s.state.days);
  s.ride("ship");
  s.arrive();
  s.next();
};

test("one begins in San Francisco on day 49, and has until day 69 to be home in time", () => {
  const { s } = start();
  expect(s.state.trip.at).toBe("san-francisco");
  expect(s.state.trip.legs.reduce((sum, l) => sum + l.days, 0)).toBe(49);
  expect(s.latest).toBe(69);
  expect(s.stickers).toEqual(["EG", "JP"]);
  s.next();
  expect(s.state.choices.map((c) => c.by)).toEqual(["ship", "train", "car"]);
  expect(new Set(s.state.choices.map((c) => c.to))).toEqual(new Set(["halifax"]));
});

test("each way comes out as it is drawn, and another one is tried from the same place", () => {
  const { s, onFinish } = start();
  goes(s, "ship");
  expect([s.state.phase, s.home, s.why]).toEqual(["over", 88, null]);
  expect(onFinish).toHaveBeenLastCalledWith(expect.objectContaining({ correct: 1, total: 2 }));
  expect(s.stickers).toEqual(["EG", "JP", "IS"]);
  s.other();
  expect([s.state.phase, s.state.trip.at]).toEqual(["choose", "san-francisco"]);
  // Whoever got there has been there, also while another way is tried.
  expect(s.stickers).toEqual(["EG", "JP", "IS"]);
  // What was tried is still known there.
  expect(s.state.tried).toEqual([{ by: "ship", days: 21, home: 88 }]);
  goes(s, "car");
  expect(s.home).toBe(82);
  s.other();
  goes(s, "train");
  expect([s.home, s.why]).toEqual([74, { by: "train", times: 2 }]);
  expect(s.state.tried.map((t) => t.by)).toEqual(["ship", "car", "train"]);
});

test("the days go by evenly, and nothing takes long", () => {
  const { s } = start();
  s.next();
  s.ride("train");
  for (let i = 0; i < 10; i++) s.tick(0.1);
  const { ride } = s.state;
  expect(ride?.gone).toBeCloseTo(7 / secondsOf(7));
  for (let i = 0; i < 200; i++) s.tick(0.1);
  expect([s.state.phase, s.state.trip.at]).toEqual(["came", "halifax"]);
  for (let days = 1; days < 60; days++) expect(secondsOf(days)).toBeLessThanOrEqual(12);
});

test("whoever counts wrongly comes there too, and the ring doesn't begin at the answer", () => {
  const { s } = start();
  s.next();
  s.ride("train");
  s.arrive();
  s.next();
  expect([s.state.phase, s.state.choices.length]).toEqual(["count", 1]);
  expect(s.state.days).not.toBe(s.state.choices[0]?.days);
  // Iceland has no sticker before one is there.
  expect(s.stickers).toEqual(["EG", "JP"]);
  expect(s.count(-5)).toBe(0);
  expect(s.count(3)).toBe(3);
  s.ride("ship");
  s.arrive();
  expect([s.state.trip.at, s.state.missed, s.counted]).toEqual(["reykjavik", true, true]);
  expect(s.stickers).toEqual(["EG", "JP", "IS"]);
  s.next();
  expect(homeBy(s.state.trip)).toBe(74);
});

test("an explanation stops nothing for good, and what was found out stays", () => {
  const { s } = start();
  expect(s.points).toEqual([]);
  s.next();
  for (const p of ["speed", "sea", "days"] as Point[]) s.point(p);
  expect([s.state.point, s.state.seen]).toEqual(["days", ["speed", "sea", "days"]]);
  s.point("days");
  expect(s.state.point).toBeNull();
  s.point("speed");
  s.ride("ship");
  expect(s.state.point).toBeNull();
});

test("help shows another one: another vehicle wins there, and another number of days comes out", () => {
  const { s } = start();
  s.next();
  const own = s.state.choices.map((c) => c.days);
  const ends = new Set<string>();
  for (let i = 0; i < 4; i++) {
    s.shows("open");
    const other = s.example.now?.other;
    ends.add(other?.id ?? "");
    expect(other?.ways.at(-1)?.by).not.toBe("train");
    expect(other?.ways.every((w) => w.days === Math.ceil(w.km / speeds[w.by]))).toBe(true);
    for (let k = 0; k < 3; k++) s.shows("on");
    expect(s.example.on).toBe(false);
  }
  expect(ends.size).toBeGreaterThan(0);
  expect([s.state.phase, s.state.choices.map((c) => c.days)]).toEqual(["choose", own]);
  s.ride("train");
  s.arrive();
  s.next();
  for (let i = 0; i < 4; i++) {
    s.shows("open");
    expect(s.example.now?.other.ways.map((w) => w.by)).toEqual(["ship"]);
    expect(s.example.now?.other.ways[0]?.days).not.toBe(7);
    // Nobody sets off in the middle of it.
    s.ride("ship");
    expect(s.state.phase).toBe("count");
    s.shows("close");
  }
  s.hint();
  s.hint();
  s.hint();
  expect([s.state.hints, s.hints]).toEqual([2, false]);
});

test("whoever leaves comes back to the same point, and what doesn't fit begins again", () => {
  const { s } = start();
  expect(s.begun).toBeNull();
  goes(s, "ship");
  s.other();
  const again = start({ saved: JSON.parse(JSON.stringify(s.begun)) }).s;
  expect(again.state).toMatchObject({ phase: "choose", tried: s.state.tried, fork: s.state.fork });
  expect(again.stickers).toEqual(["EG", "JP", "IS"]);
  s.ride("train");
  s.arrive();
  const then = start({ saved: JSON.parse(JSON.stringify(s.begun)) }).s;
  expect([then.state.phase, then.state.trip.at, then.state.tried.length]).toEqual(["count", "halifax", 2]);
  for (const saved of [
    3,
    "x",
    {},
    { trip: { plan: "america", legs: [], aim: null } },
    { trip: null, fork: 9 },
  ])
    expect(start({ saved }).s.state.phase).toBe("opens");
  s.restart();
  expect([s.state.phase, s.state.tried]).toEqual(["opens", []]);
});
