import { expect, test, vi } from "vitest";
import {
  another,
  arrived,
  begin,
  choices,
  daysSoFar,
  fromSaved,
  go,
  homeBy,
  made,
  type Plan,
  roads,
  Session,
  shownKm,
  speeds,
  type Trip,
  toSave,
} from ".";

/** Chance that comes out the same every time. */
function chance(seed: number) {
  let at = seed;
  return () => {
    at = (at * 1664525 + 1013904223) % 4294967296;
    return at / 4294967296;
  };
}
const plans = made().map((m) => m.plan);
const first = (t: Trip) => choices(t).sort((a, b) => a.days - b.days);

test("each of them can be met by one vehicle, and not by every one", () => {
  expect(plans.length).toBeGreaterThan(100);
  expect(new Set(plans.map((p) => p.id)).size).toBe(plans.length);
  for (const p of plans) {
    const t = begin(p);
    const all = first(t);
    expect(all.length, p.id).toBeGreaterThan(1);
    const homes = all.map((c) => homeBy(go(t, c.by)));
    expect(homes[0], p.id).toBeLessThanOrEqual(p.goal);
    expect(homes.at(-1), p.id).toBeGreaterThan(p.goal);
    // One is plainly in front, and nobody waits for very long.
    expect((all[1]?.days ?? 0) - (all[0]?.days ?? 0), p.id).toBeGreaterThan(1);
    expect(all.at(-1)?.days, p.id).toBeLessThanOrEqual(30);
  }
});

test("the lengths are those of the table, and only the speed is of the weather", () => {
  for (const p of plans) {
    const t = begin(p);
    for (const c of choices(t)) {
      const r = roads.find((x) => x.by === c.by && x.ends.includes(t.at) && x.ends.includes(c.to));
      expect(c.km).toBe(shownKm(r as (typeof roads)[number]));
      const w = p.leg?.weather.find((x) => x.by === c.by);
      expect(c.speed).toBe(w?.speed ?? speeds[c.by]);
      // So that it can be worked out without a pen.
      expect(c.speed % 250).toBe(0);
    }
    const then = go(t, first(t)[0]?.by ?? "ship");
    const [on, ...more] = choices(then);
    expect([more.length, on?.speed, arrived(then)]).toEqual([0, speeds[on?.by ?? "ship"], false]);
    expect(arrived(go(then, on?.by ?? "ship"))).toBe(true);
  }
});

test("it is never twice between the same places, and another one is in front where it can be", () => {
  const random = chance(7);
  const forks = new Set<string>();
  const fronts = new Set<string>();
  let was: Plan | null = null;
  let front = "";
  let same = 0;
  for (let i = 0; i < 300; i++) {
    const p = another(was, random);
    const m = made().find((x) => x.plan.id === p.id);
    expect(m?.fork).not.toBe(made().find((x) => x.plan.id === was?.id)?.fork ?? "san-francisco halifax");
    forks.add(m?.fork ?? "");
    fronts.add(m?.best ?? "");
    if (m?.best === front) same++;
    front = m?.best ?? "";
    was = p;
  }
  expect(forks.size).toBe(3);
  expect([...fronts].sort()).toEqual(["car", "ship", "train"]);
  expect(same).toBeLessThan(30);
});

test("one that waits in the middle is found again, and tried another way", () => {
  for (const p of plans) {
    const t = begin(p);
    const then = go(t, choices(t)[0]?.by ?? "ship");
    const back = fromSaved(p, JSON.parse(JSON.stringify(toSave(then))));
    expect([back?.at, back && daysSoFar(back)], p.id).toEqual([then.at, daysSoFar(then)]);
  }
  const s = new Session({
    plans: [plans[0] as Plan],
    onFinish: vi.fn(),
    onMoment: vi.fn(),
    random: chance(3),
  });
  s.restart();
  const { id } = s.plan;
  expect(s.plan.leg).toBeTruthy();
  s.next();
  s.ride(s.state.choices[0]?.by ?? "ship");
  s.arrive();
  s.next();
  const again = new Session({
    plans: [plans[1] as Plan],
    onFinish: vi.fn(),
    onMoment: vi.fn(),
    saved: JSON.parse(JSON.stringify(s.begun)),
  });
  expect([again.plan.id, again.state.phase, again.state.tried.length]).toEqual([id, "count", 1]);
});
