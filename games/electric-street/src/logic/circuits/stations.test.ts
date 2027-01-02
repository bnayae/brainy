import { describe, expect, it } from "vitest";
import { say } from "./numbers";
import { STATIONS, type Station, type Try, tryOut } from "./stations";

const station = (id: string) => STATIONS.find((s) => s.id === id) as Station;
const go = (id: string, set: Try, lit = false) => tryOut(station(id), set, lit);
/** Every way to fill the gaps, each part both ways round, and also with a gap left empty. */
function* ways(s: Station): Generator<Try> {
  const choices = [undefined, ...Object.keys(s.parts).flatMap((part) => [{ part }, { part, turned: true }])];
  const fill = function* (i: number, set: Try): Generator<Try> {
    const gap = s.gaps[i];
    if (!gap) yield set;
    else for (const c of choices) yield* fill(i + 1, c ? { ...set, [gap.id]: c } : set);
  };
  yield* fill(0, {});
}
const right: Record<string, Try> = {
  close: { gap: { part: "copper" } },
  push: { row: { part: "one" } },
  same: { after: { part: "meter" } },
  guard: { gap: { part: "r3" } },
  string: { way: { part: "own" } },
  oneway: { side: { part: "r200" }, gap: { part: "diode" } },
  dusk: { eye: { part: "sensor" }, door: { part: "transistor" } },
};

describe.each(STATIONS)("$id", (s) => {
  it("can be solved, and not by doing nothing", () => {
    expect(tryOut(s, right[s.id] as Try).works).toBe(true);
    expect(tryOut(s, {}).works).toBe(false);
  });
  it("lets every try happen, and comes to rest", () => {
    for (const set of ways(s))
      for (const lit of [false, true]) expect(tryOut(s, set, lit).moments.at(-1)?.burnt).toEqual([]);
  });
  it("can be got wrong, when there is more than one thing to carry", () => {
    const tries = [...ways(s)].filter((set) => Object.keys(set).length === s.gaps.length);
    if (Object.keys(s.parts).length > 1) expect(tries.some((set) => !tryOut(s, set).works)).toBe(true);
  });
  it("says first what is made and what for, gives each step its reason, and names it at the end", () => {
    for (const text of [s.makes, s.for, s.made, s.because, ...s.steps.flatMap((p) => [p.do, p.why])])
      expect(text.length).toBeGreaterThan(8);
    expect(s.makes).toMatch(/^(בונים|מדליקים|מגלים|מחזקים) /);
    expect(s.made).toMatch(/^(בנית|גילית|חיזקת) /);
  });
  it("stands only on what came before it", () => {
    const before = STATIONS.slice(0, STATIONS.indexOf(s)).map((q) => q.id);
    for (const need of s.needs) expect(before).toContain(need);
  });
});

it("shows only whole numbers and simple fractions where numbers are shown", () => {
  for (const id of ["close", "push", "same", "guard", "string"])
    for (const set of ways(station(id)))
      for (const now of go(id, set).moments)
        if (!now.short)
          for (const n of [...Object.values(now.amps), ...Object.values(now.volts)])
            expect(say(n)).not.toBe(null);
});

describe("what a wrong try shows", () => {
  it("wood and glass keep the bakery dark", () => {
    expect(go("close", { gap: { part: "wood" } }).moments[0]?.amps.lamp).toBe(0);
    expect(go("close", { gap: { part: "glass" } }).moments[0]?.amps.lamp).toBe(0);
  });
  it("one cell is dim, two are right and three burn the lamp", () => {
    expect(["none", "one", "two"].map((part) => go("push", { row: { part } }).moments[0]?.amps.lamp)).toEqual(
      [1, 2, 3],
    );
    expect(go("push", { row: { part: "two" } }).moments[0]?.burnt).toEqual(["lamp"]);
  });
  it("the clock: 1 ohm burns it, 3 is right and 9 leaves it dim", () => {
    expect(["r1", "r3", "r9"].map((part) => go("guard", { gap: { part } }).moments[0]?.amps.lamp)).toEqual([
      3, 2, 1,
    ]);
  });
  it("a diode that is turned stops everything, and an arrow without a resistor burns", () => {
    const side = { part: "r200" };
    expect(go("oneway", { side, gap: { part: "diode", turned: true } }).moments[0]?.amps.arrow).toBe(0);
    expect(go("oneway", { side: { part: "copper" }, gap: { part: "diode" } }).moments[0]?.burnt).toContain(
      "arrow",
    );
  });
  it("the diode and the resistor may change places, and the arrow still shines", () => {
    expect(go("oneway", { side: { part: "diode" }, gap: { part: "r200" } }).works).toBe(true);
    expect(go("oneway", { side: { part: "r200" }, gap: { part: "r200" } }).works).toBe(false);
  });
  it("the lamp of the stairs: on by night, off by day, and copper instead of the gate leaves it on all day", () => {
    const set = right.dusk as Try;
    expect(go("dusk", set, true).moments[0]?.amps.lamp).toBe(0);
    expect(go("dusk", set, true).works).toBe(true);
    const always = { eye: { part: "sensor" }, door: { part: "copper" } };
    expect(go("dusk", always, true).moments[0]?.amps.lamp).toBeCloseTo(1 / 50, 5);
    expect(go("dusk", always).works).toBe(false);
  });
});
