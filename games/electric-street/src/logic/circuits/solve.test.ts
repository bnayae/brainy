import { describe, expect, it } from "vitest";
import { clean, say } from "./numbers";
import type { Element } from "./parts";
import { settle, solve } from "./solve";

const cell = (id: string, from: string, to: string, volts = 3): Element => ({
  id,
  from,
  to,
  kind: "cell",
  volts,
});
const r = (id: string, from: string, to: string, ohms: number): Element => ({
  id,
  from,
  to,
  kind: "resistor",
  ohms,
});
const wire = (id: string, from: string, to: string): Element => ({ id, from, to, kind: "wire" });
const lamp = (id: string, from: string, to: string): Element => ({
  id,
  from,
  to,
  kind: "lamp",
  ohms: 3,
  good: 2,
  most: 5 / 2,
});
const led = (id: string, from: string, to: string): Element => ({
  id,
  from,
  to,
  kind: "led",
  drop: 2,
  good: 1 / 50,
  most: 1 / 40,
});

describe("Ohm's law, as the child finds it", () => {
  it.each([
    [6, 1, 6],
    [6, 2, 3],
    [6, 3, 2],
    [6, 4, 3 / 2],
    [12, 3, 4],
    [3, 6, 1 / 2],
  ])("%d volts over %d ohms give %d amps", (volts, ohms, amps) => {
    expect(solve([cell("c", "m", "p", volts), r("r", "p", "m", ohms)]).amps.r).toBe(amps);
  });
  it("gives the current its direction", () => {
    const { amps, volts } = solve([cell("c", "m", "p", 6), r("r", "m", "p", 3)]);
    expect([amps.r, amps.c, volts.r, volts.c]).toEqual([-2, 2, -6, -6]);
  });
});

describe("in a row and side by side", () => {
  it("in a row: one current everywhere, and the push is shared", () => {
    const s = solve([cell("c", "m", "p", 12), r("a", "p", "x", 2), r("b", "x", "m", 4)]);
    expect([s.amps.a, s.amps.b, s.volts.a, s.volts.b]).toEqual([2, 2, 4, 8]);
  });
  it("side by side: one push for each, and the currents add up", () => {
    const s = solve([cell("c", "m", "p", 6), r("a", "p", "m", 2), r("b", "p", "m", 6)]);
    expect([s.amps.a, s.amps.b, s.amps.c, s.volts.a, s.volts.b]).toEqual([3, 1, 4, 6, 6]);
  });
  it("cells in a row add their push, and one that is turned takes it away", () => {
    expect(solve([cell("c", "m", "x"), cell("d", "x", "p"), r("r", "p", "m", 3)]).amps.r).toBe(2);
    expect(solve([cell("c", "m", "x"), cell("d", "p", "x"), r("r", "p", "m", 3)]).amps.r).toBe(0);
  });
  it("a bridge that is in balance carries nothing across", () => {
    const s = solve([
      cell("c", "m", "p", 6),
      r("a", "p", "x", 1),
      r("b", "x", "m", 2),
      r("d", "p", "y", 2),
      r("e", "y", "m", 4),
      r("across", "x", "y", 5),
    ]);
    expect(s.amps.across).toBe(0);
  });
});

describe("open and short", () => {
  it("an open circuit: no current, and the whole push stands at the gap", () => {
    const s = solve([
      cell("c", "m", "p", 6),
      lamp("l", "p", "x"),
      { id: "wood", from: "x", to: "m", kind: "block" },
    ]);
    expect([s.amps.l, s.amps.wood, s.volts.wood, s.short]).toEqual([0, 0, 6, false]);
  });
  it("one wire is not enough", () => {
    expect(solve([cell("c", "m", "p", 6), lamp("l", "p", "x")]).amps.l).toBe(0);
  });
  it("a switch opens and shuts", () => {
    const at = (shut: boolean) =>
      solve([
        cell("c", "m", "p", 6),
        lamp("l", "p", "x"),
        { id: "s", from: "x", to: "m", kind: "switch", shut },
      ]).amps.l;
    expect([at(true), at(false)]).toEqual([2, 0]);
  });
  it("copper from the plus to the minus is a short circuit, and the lamp beside it stays dark", () => {
    const s = solve([cell("c", "m", "p", 6), lamp("l", "p", "m"), wire("w", "p", "m")]);
    expect(s.short).toBe(true);
    expect(s.amps.l).toBeLessThan(1e-3);
  });
  it("pieces that hang loose, or nothing at all, are quiet", () => {
    expect(solve([]).short).toBe(false);
    expect(solve([cell("c", "m", "p"), r("r", "q", "z", 3), lamp("l", "z", "q")]).amps).toEqual({
      c: 0,
      r: 0,
      l: 0,
    });
  });
});

describe("one way", () => {
  const with_ = (e: Element) => solve([cell("c", "m", "p", 6), r("r", "p", "x", 200), e]);
  it("an LED shines one way only, and keeps its 2 volts", () => {
    const s = with_(led("d", "x", "m"));
    expect([s.amps.d, s.volts.d, s.volts.r]).toEqual([1 / 50, 2, 4]);
    expect(with_(led("d", "m", "x")).amps.d).toBe(0);
  });
  it("without a resistor it burns, and then the circuit is open", () => {
    const moments = settle([cell("c", "m", "p", 6), led("d", "p", "m")]);
    expect(moments.map((m) => m.burnt)).toEqual([["d"], []]);
    expect(moments[1]?.amps.c).toBe(0);
  });
  it("a push that is too small doesn't open it", () => {
    expect(solve([cell("c", "m", "p", 1), r("r", "p", "x", 200), led("d", "x", "m")]).amps.d).toBe(0);
  });
  it("four diodes turn a push from either side the same way", () => {
    const d = (id: string, from: string, to: string): Element => ({ id, from, to, kind: "diode", drop: 1 });
    const four = (from: string, to: string) =>
      solve([
        cell("c", from, to, 8),
        d("d1", "a", "p"),
        d("d2", "b", "p"),
        d("d3", "m", "a"),
        d("d4", "m", "b"),
        r("r", "p", "m", 3),
      ]).amps.r;
    expect([four("a", "b"), four("b", "a")]).toEqual([2, 2]);
  });
});

describe("a transistor", () => {
  const night = (ohms: number, gain = 100, load = 150): Element[] => [
    cell("c", "m", "p", 6),
    r("bias", "p", "g", 10_000),
    { id: "eye", from: "g", to: "m", kind: "sensor", light: 1_000, dark: ohms, lit: false },
    { id: "lamp", from: "p", to: "x", kind: "led", drop: 3, good: 1 / 50, most: 1 / 40, ohms: load },
    { id: "t", from: "x", to: "m", kind: "transistor", base: "g", gain },
  ];
  it("a small current at its side opens it for a strong one", () => {
    const { amps } = solve(night(1_000_000));
    expect(amps.lamp).toBeCloseTo(1 / 50, 5);
    expect((amps.lamp as number) / (amps.bias as number)).toBeGreaterThan(30);
  });
  it("is shut while there is light, because the small current goes past it", () => {
    expect(solve(night(1_000)).amps.lamp).toBe(0);
  });
  it("lets through no more than its gain", () => {
    const { amps } = solve(night(1e9, 10));
    expect(amps.lamp as number).toBeCloseTo(10 * (amps.bias as number), 4);
  });
  it("without a base current nothing passes", () => {
    expect(
      solve([
        cell("c", "m", "p", 6),
        lamp("l", "p", "x"),
        { id: "t", from: "x", to: "m", kind: "transistor", base: "g", gain: 100 },
      ]).amps.l,
    ).toBe(0);
  });
});

it("burns what gets too much, one moment after another", () => {
  const moments = settle([cell("c", "m", "p", 12), r("r", "p", "x", 1), lamp("l", "x", "m")]);
  expect(moments.map((m) => m.amps.l)).toEqual([3, 0]);
  expect(moments[0]?.burnt).toEqual(["l"]);
});

it("keeps both laws of Kirchhoff in 300 circuits that fell together by chance", () => {
  let seed = 7;
  const dice = (n: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % n;
  };
  for (let round = 0; round < 300; round++) {
    const parts = Array.from({ length: 4 + dice(9) }, (_, i): Element => {
      const from = dice(6);
      const ends = { id: `e${i}`, from: `n${from}`, to: `n${(from + 1 + dice(5)) % 6}` };
      const what = dice(7);
      if (what === 0) return { ...ends, kind: "cell", volts: 3 * (1 + dice(3)) };
      if (what === 1) return { ...ends, kind: "diode", drop: 1 };
      return { ...ends, kind: "resistor", ohms: 1 + dice(9) };
    }).slice(0, 12);
    if (parts.filter((e) => e.kind === "diode").length > 4) continue;
    const s = solve(parts);
    if (s.short) continue;
    const sum = new Map<string, number>();
    for (const e of parts) {
      sum.set(e.from, (sum.get(e.from) ?? 0) - (s.amps[e.id] as number));
      sum.set(e.to, (sum.get(e.to) ?? 0) + (s.amps[e.id] as number));
      if (e.kind === "resistor") expect(s.volts[e.id]).toBeCloseTo((s.amps[e.id] as number) * e.ohms, 3);
      if (e.kind === "cell") expect(s.volts[e.id]).toBeCloseTo(-e.volts, 3);
      if (e.kind === "diode") expect(s.amps[e.id]).toBeGreaterThanOrEqual(0);
    }
    for (const left of sum.values()) expect(Math.abs(left)).toBeLessThan(1e-3);
    // What the cells give is what the rest uses up.
    expect(
      parts.reduce((all, e) => all + (s.amps[e.id] as number) * (s.volts[e.id] as number), 0),
    ).toBeCloseTo(0, 2);
  }
});

it("says numbers whole or with a simple fraction", () => {
  expect([2, 1.9999998, 3 / 2, 1 / 3, 9 / 4, -2, 0].map(say)).toEqual(["2", "2", "1½", "⅓", "2¼", "−2", "0"]);
  expect(say(0.37)).toBe(null);
  expect(Object.is(clean(-1e-9), 0)).toBe(true);
});
