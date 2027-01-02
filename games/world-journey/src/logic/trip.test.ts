import { expect, it } from "vitest";
import journeys from "../packs/journeys.json";
import {
  type Aim,
  aimAt,
  aims,
  backTo,
  choices,
  daysOf,
  daysSoFar,
  fromSaved,
  go,
  isOver,
  type Land,
  lands,
  lateBy,
  newTrip,
  type Plan,
  places,
  plan,
  roads,
  shortcuts,
  shownKm,
  spanOf,
  speeds,
  type Trip,
  toSave,
  type Vehicle,
} from ".";

// The whole journeys. What is played now is one leg of them (session.test.ts).
const plans = journeys.items.map((p) => plan.parse(p));
const named = (id: string) => plans.find((p) => p.id === id) as Plan;
/** Plays a journey to its end: `take` picks one of the vehicles that pass. */
function play(of: Plan, take: (t: Trip) => Vehicle, order?: Land[]): Trip {
  let t = newTrip(of);
  for (let step = 0; !isOver(t); step++) {
    expect(step).toBeLessThan(60);
    const open = aims(t);
    t = t.aim ? t : aimAt(t, order?.find((l) => open.includes(l)) ?? (open[0] as Aim));
    expect(choices(t).length).toBeGreaterThan(0);
    t = go(t, take(t));
  }
  return t;
}
/** Takes one vehicle wherever there are several, and otherwise the one there is. */
const fond = (of: Vehicle) => (t: Trip) =>
  (choices(t).find((c) => c.by === of) ?? choices(t)[0])?.by as Vehicle;

it("has one line for every way, and every place is reached", () => {
  const ways = roads.map((r) => [r.by, ...[...r.ends].sort()].join(" "));
  expect(new Set(ways).size).toBe(ways.length);
  const reached = new Set(roads.flatMap((r) => r.ends));
  expect([...reached].sort()).toEqual(Object.keys(places).sort());
});

it("is never shorter than a straight line over the globe", () => {
  const rad = Math.PI / 180;
  for (const r of roads) {
    const [[a, b], [c, d]] = r.ends.map((p) => places[p].at) as unknown as [
      [number, number],
      [number, number],
    ];
    const turn =
      Math.sin(b * rad) * Math.sin(d * rad) + Math.cos(b * rad) * Math.cos(d * rad) * Math.cos((a - c) * rad);
    expect(r.km, r.ends.join(" to ")).toBeGreaterThan(6371 * Math.acos(turn));
  }
});

it("counts days that a child can count: a round length, and whole days", () => {
  for (const r of roads) {
    expect(shownKm(r) % 500).toBe(0);
    expect(Math.abs(shownKm(r) - r.km)).toBeLessThanOrEqual(250);
    expect(daysOf(r)).toBe(Math.ceil(shownKm(r) / speeds[r.by]));
  }
  expect(daysOf({ by: "train", km: 1400 })).toBe(2);
  expect(shownKm({ km: 40 })).toBe(500);
});

it("can meet the goal of every journey, and the goal is not for free in the harder ones", () => {
  expect(plans.length).toBe(5);
  for (const p of plans) expect(spanOf(p).fewest, p.id).toBeLessThanOrEqual(p.goal);
  for (const p of plans.filter((q) => q.order === "free"))
    expect(spanOf(p).most, p.id).toBeGreaterThan(p.goal);
  expect(plan.safeParse({ ...named("eighty"), goal: spanOf(named("eighty")).fewest - 1 }).success).toBe(
    false,
  );
});

it("always arrives, from every country to every other, whatever is chosen", () => {
  const all = Object.keys(lands) as Land[];
  const reach = (t: Trip, deep = 0): void => {
    expect(deep).toBeLessThan(10);
    if (!t.aim) return;
    const on = choices(t);
    expect(on.length, `${t.at} to ${t.aim}`).toBeGreaterThan(0);
    for (const c of on) reach(go(t, c.by), deep + 1);
  };
  for (const from of Object.keys(places) as (keyof typeof places)[])
    for (const land of all.filter((l) => lands[l] !== from))
      reach(aimAt(newTrip({ ...named("first"), home: from, lands: [land] }), land));
});

it("offers only what passes there", () => {
  const sea = aimAt({ ...newTrip(named("my-order")), at: "yokohama" }, "PE");
  expect(choices(sea).map((c) => c.by)).toEqual(["ship"]);
  const coast = { ...newTrip(named("eighty")), at: "san-francisco", seen: ["EG", "JP"] } as Trip;
  const on = choices(aimAt(coast, "IS"));
  expect(on.map((c) => [c.by, c.to])).toEqual([
    ["ship", "halifax"],
    ["train", "halifax"],
    ["car", "halifax"],
  ]);
  // What isn't offered changes nothing.
  expect(go(sea, "train")).toBe(sea);
  expect(choices(newTrip(named("first")))).toEqual([]);
});

it("lets the vehicle across America decide whether one is back in time", () => {
  const [ship, train, car] = (["ship", "train", "car"] as const).map((v) =>
    // In Europe the train is taken each time, so that only America differs.
    play(named("eighty"), (t) => fond(t.at === "san-francisco" ? v : "train")(t)),
  ) as [Trip, Trip, Trip];
  expect(daysSoFar(train)).toBe(spanOf(named("eighty")).fewest);
  expect(lateBy(train)).toBe(0);
  expect(daysSoFar(car)).toBeGreaterThan(daysSoFar(train));
  expect(daysSoFar(ship)).toBeGreaterThan(daysSoFar(car));
  // Who is late has made the whole journey all the same.
  expect(lateBy(ship)).toBeGreaterThan(0);
  expect(ship.seen).toEqual(named("eighty").lands);
  const [only, ...more] = shortcuts(ship);
  expect(more).toEqual([]);
  expect(only).toEqual({
    leg: ship.legs.findIndex((l) => l.from === "san-francisco"),
    by: "train",
    saves: daysSoFar(ship) - daysSoFar(train),
  });
  expect(shortcuts(train)).toEqual([]);
});

it("goes back to a leg and keeps what was before it", () => {
  const whole = play(named("eighty"), fond("ship"));
  const leg = whole.legs.findIndex((l) => l.from === "san-francisco");
  const back = backTo(whole, leg);
  expect(back.legs).toEqual(whole.legs.slice(0, leg));
  expect([back.at, back.aim, back.seen]).toEqual(["san-francisco", "IS", ["EG", "JP"]]);
  expect(choices(back).length).toBe(3);
  expect(backTo(whole, 99)).toBe(whole);
});

it("asks for the countries in their order, or lets the player decide", () => {
  const given = newTrip(named("eighty"));
  expect(aims(given)).toEqual(["EG"]);
  expect(aimAt(given, "JP").aim).toBeNull();
  const free = newTrip(named("long"));
  expect(aims(free)).toEqual(named("long").lands);
  expect(aimAt(aimAt(free, "JP"), "IS").aim).toBe("IS");
  // Egypt is on the way to Japan, so it was visited too, and isn't asked for again.
  const passed = go(aimAt(free, "JP"), "ship");
  expect([passed.seen, passed.aim]).toEqual([["EG"], "JP"]);
  const done = play(named("first"), fond("train"));
  expect([done.at, aims(done), done.legs.at(-1)?.aim]).toEqual(["haifa", [], "home"]);
});

it("lets the order decide, even when the right vehicle is taken every time", () => {
  const p = named("my-order");
  const inOrder = (...of: Land[]) => spanOf({ ...p, order: "given", lands: of }).fewest;
  expect(inOrder("BR", "PE", "IS")).toBe(spanOf(p).fewest);
  // To Iceland and back to South America again.
  expect(inOrder("BR", "IS", "PE")).toBe(spanOf(p).most);
});

it("goes on from what was kept, in every point of the way", () => {
  const p = named("all-six");
  const whole = play(p, fond("car"));
  for (let n = 0; n < whole.legs.length; n++) {
    const then = backTo(whole, n);
    expect(fromSaved(p, JSON.parse(JSON.stringify(toSave(then))))).toEqual(then);
  }
  expect(fromSaved(p, toSave(whole))).toEqual(whole);
  for (const bad of [
    null,
    {},
    { ...toSave(whole), plan: "first" },
    { plan: p.id, aim: null, legs: [{ aim: "JP", by: "train" }] },
  ])
    expect(fromSaved(p, bad)).toBeNull();
});

it("refuses a journey that can't be", () => {
  const good = named("first");
  expect(plan.safeParse(good).success).toBe(true);
  for (const bad of [
    { home: "atlantis" },
    { home: "port-said" },
    { lands: ["EG", "EG"] },
    { lands: ["XX"] },
    { lands: [] },
    { goal: 1 },
  ])
    expect(plan.safeParse({ ...good, ...bad }).success, JSON.stringify(bad)).toBe(false);
});
