import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, test } from "vitest";
import { unpack } from "../../../street/load";
import { type Country, readEarth } from "../earth";
import { lands } from "../lands";
import { kmOf } from "../size";
import { along, areaIn, areaOf, finish, fitting, flat, holds, type Shape, timesIn, within } from "./fit";
import { Guess, inWords, KNOWN, MANY, WITH } from "./guess";
import { FLIES, flightsOf } from "./sheet";

const path = (url: string) =>
  url.startsWith("file:") ? fileURLToPath(url) : `${process.cwd()}${new URL(url, "http://x").pathname}`;
let earth: Country[];
const by = (id: string) => earth.find((c) => c.id === id) as Country;

beforeAll(() => {
  const raw = gunzipSync(
    readFileSync(path(new URL("../../../../assets/town/globe/lands.bin", import.meta.url).href)),
  );
  earth = readEarth(
    unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer),
  ).countries;
});
const shapes = new Map<string, Shape>();
const shape = (id: string) => {
  const s = shapes.get(id) ?? flat(by(id));
  shapes.set(id, s);
  return s;
};
const fit = (a: string, b: string) => finish(fitting(shape(b), timesIn(kmOf(by(a)), kmOf(by(b)))));

describe("how large a country is", () => {
  // Official numbers with the water inside them, in thousands of square kilometres.
  test.each([
    ["PE", 1285],
    ["BR", 8516],
    ["EG", 1002],
    ["RU", 17098],
    ["AU", 7741],
    ["IS", 103],
    ["IL", 22],
    ["ZA", 1219],
  ])("%s is measured about right", (id, thousands) => {
    expect(Math.abs(kmOf(by(id)) / 1000 / thousands - 1)).toBeLessThan(0.04);
  });
  test("laid flat every country keeps its area", () => {
    for (const id of KNOWN) expect(Math.abs(shape(id).km / kmOf(by(id)) - 1), id).toBeLessThan(0.04);
  });
});

describe("one country in another", () => {
  test("every cell is exactly as large as the others, and all of them together are the country", () => {
    // Long ones, ones of many parts, and very small ones in very large ones.
    for (const [a, b] of [
      ["PE", "US"],
      ["IL", "PE"],
      ["IL", "RU"],
      ["JP", "NO"],
      ["IS", "US"],
      ["IL", "JP"],
      ["NL", "JP"],
      ["EG", "US"],
      ["MG", "CA"],
      ["IL", "NL"],
      ["IS", "NZ"],
      ["GR", "NO"],
    ] as const) {
      const { times, over, one, cells } = fit(a, b);
      const { rings } = shape(b);
      const each = areaIn(rings) / (times + over);
      expect(
        cells.reduce((s, c) => s + c.many, 0),
        `${a} in ${b}`,
      ).toBe(times);
      for (const c of cells) {
        const own = within(rings, c.corners);
        const empty = over && c.many < one;
        if (!empty) expect(areaIn(own) / (each * c.many), `${a} in ${b}`).toBeCloseTo(1, 1);
        for (const q of c.inner)
          expect(Math.abs(areaIn(within(own, q)) / ((each * one) / 10) - 1), `${a} in ${b}`).toBeLessThan(
            0.06,
          );
        expect(holds(rings, c.at), `the number in ${b}`).toBe(true);
      }
    }
  });
  test("the same as the drawing that the owners saw", () => {
    expect(fit("PE", "US").cells).toHaveLength(7);
    expect(
      fit("IL", "PE")
        .cells.map((c) => c.many)
        .sort(),
    ).toEqual([10, 10, 10, 10, 10, 8]);
    const { times, cells } = fit("IL", "RU");
    expect(times).toBeGreaterThan(700);
    expect(cells.filter((c) => c.many === 100)).toHaveLength(7);
  });
  test("every two of them can be set against each other, in both directions", () => {
    for (const a of KNOWN)
      for (const b of KNOWN) {
        if (a === b) continue;
        const guess = new Guess(by(a), earth);
        for (let n = 0; n < 40 && !guess.choices.includes(by(b)); n++) {
          expect(guess.choose(WITH + (guess.choices[0] as Country).id)).toBe(true);
          guess.done();
          guess.filled();
        }
        expect(guess.choose(WITH + b), `${a} and ${b}`).toBe(true);
        const { small, large, times } = guess.pair as NonNullable<Guess["pair"]>;
        expect([small.id, large.id].sort()).toEqual([a, b].sort());
        expect(times).toBeGreaterThan(0);
        expect(guess.says.name).toContain(small.name);
      }
  });
  test("they fly one by one, and of tens the first ten one by one", () => {
    const seven = flightsOf(fit("PE", "US"));
    expect(seven).toHaveLength(7);
    const all = flightsOf(fit("IL", "PE"));
    expect(all).toHaveLength(58);
    expect((all[9]?.at ?? 0) - (all[0]?.at ?? 0)).toBeGreaterThan(1.5);
    for (const f of [seven, all, flightsOf(fit("IL", "RU"))])
      expect((f[f.length - 1]?.at ?? 0) + FLIES).toBeLessThan(9);
  });
  test("points along a ring are equally far apart", () => {
    const ring = along(
      [
        [0, 0],
        [4, 0],
        [4, 4],
        [0, 4],
      ],
      16,
    );
    expect(ring).toHaveLength(16);
    expect(areaOf(ring)).toBeCloseTo(16);
  });
});

describe("the guess", () => {
  test("three to choose from, Israel among the first, and everyone comes", () => {
    for (const { id } of lands) {
      const guess = new Guess(by(id), earth);
      if (id !== "IL") expect(guess.choices.map((c) => c.id)).toContain("IL");
      const seen = new Set<string>();
      for (let n = 0; n < 8; n++) {
        expect(new Set(guess.choices).size).toBe(MANY);
        for (const c of guess.choices) seen.add(c.id);
        expect(seen.has(id)).toBe(false);
        guess.choose(WITH + (guess.choices[0] as Country).id);
        guess.done();
        guess.filled();
      }
      expect(seen.size).toBe(KNOWN.length - 1);
    }
  });
  test("an amount goes from one to the most there is, and only while it is asked", () => {
    const guess = new Guess(by("PE"), earth);
    expect(guess.turn(1)).toBe(0);
    guess.choose(`${WITH}IL`);
    expect(guess.turn(-1)).toBe(0);
    expect(guess.turn(10)).toBe(10);
    expect(guess.turn(1e4)).toBe(988);
    expect(guess.choose(`${WITH}IL`)).toBe(false);
    guess.done();
    expect(guess.turn(1)).toBe(0);
  });
  test("what came out is told kindly, and never as a mistake", () => {
    const told = (amount: number) => {
      const guess = new Guess(by("PE"), earth);
      guess.choose(`${WITH}IL`);
      guess.turn(amount - 1);
      guess.done();
      guess.filled();
      return guess.says;
    };
    expect(told(58)).toEqual({
      name: "ישראל נכנסת בערך 58 פעמים",
      text: "5 עשרות ועוד 8. ניחשת 58, וזה בדיוק מה שיצא!",
      right: true,
    });
    expect(told(50).text).toContain("ממש בכיוון");
    expect(told(3).text).toContain("ונכנס עוד הרבה");
    expect(told(300).text).toContain("ויצא פחות");
  });
  test("how often is said in words and not with a point", () => {
    const say = (ratio: number) => inWords(timesIn(1, ratio));
    expect(say(7.2)).toBe("7 פעמים, ועוד קצת");
    expect(say(1.5)).toBe("פעם וחצי");
    expect(say(2.5)).toBe("פעמיים וחצי");
    expect(say(3.02)).toBe("כמעט בדיוק 3 פעמים");
    expect(say(3.95)).toBe("כמעט 4 פעמים");
    expect(say(1.95)).toBe("כמעט פעמיים");
    expect(say(57.9)).toBe("בערך 58 פעמים");
    expect(say(742)).toBe("בערך 740 פעמים");
  });
});
