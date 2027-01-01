import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vitest";
import { acts } from "./friends";
import { shapesOf } from "./models";
import { halved } from "./spots";
import { type Ask, type Line, tenses, type Who } from "./tenses";
import clips from "./voice.json" with { type: "json" };

const voices = clips as unknown as Record<string, Record<string, [number, number]>>;
const clean = (text: string) => text.replace(/[{}]/g, "");
/** What is said at one station is in one recording, because it comes with it. */
const hears =
  (at: string) =>
  ({ text, clip }: Line) => {
    const [from = 0, to = 0] = voices[`en-${at}`]?.[clip] ?? [];
    expect(to - from, `${clip}: ${text}`).toBeGreaterThan(0.6);
    expect(to - from, clip).toBeLessThan(3.2);
  };
const ones: Who[] = ["she", "he"];

test("a long sentence breaks into two lines, and its colour goes on in both", () => {
  const wide = (text: string) => text.length;
  expect(halved("He run{s} {on Sundays and Wednesdays}.", wide)).toBe(
    "He run{s} {on Sundays}\n{and Wednesdays}.",
  );
  expect(halved("She {ate} the cake {yesterday}.", wide)).toBe("She {ate} the\ncake {yesterday}.");
});
describe("what happens now, and what returns", () => {
  test("everything that can be asked is said", () => {
    for (const at of ["now", "days"] as const) {
      const all: readonly Ask[] = tenses[at];
      const heard = hears(at);
      expect(new Set(all.map((a) => a.id)).size).toBe(all.length);
      for (const ask of all)
        for (const who of ones) {
          if (ask.kind === "who") {
            heard(tenses.happens(who, ask.act));
            heard(tenses.happens(who, ask.act, true));
            heard(tenses.tells(ask.act, who === "he"));
          } else if (ask.kind === "days") {
            heard(tenses.returns(who, ask.act, ask.way));
            heard(tenses.happens(who, ask.act));
          } else heard(tenses.missing(ask, who).whole);
        }
    }
  });
  test("the sentences are right for one and for some", () => {
    const now = acts.map((a) => clean(tenses.happens("she", a).text));
    expect(now).toEqual([
      "She is running.",
      "She is waving.",
      "She is drinking.",
      "She is eating.",
      "She is jumping.",
      "She is reading.",
    ]);
    expect(clean(tenses.happens("they", "jump").text)).toBe("They are jumping.");
    expect(clean(tenses.happens("he", "run", true).text)).toBe("He is not running.");
    expect(clean(tenses.returns("he", "eat", "every").text)).toBe("He eats an apple every day.");
    expect(clean(tenses.returns("they", "read", "every").text)).toBe("They read every day.");
    expect(clean(tenses.returns("she", "drink", "never").text)).toBe("She never drinks milk.");
    expect(clean(tenses.returns("she", "run", "two").text)).toBe("She runs on Sundays and Wednesdays.");
  });
  test("what is missing makes the sentence whole, and nothing else does", () => {
    for (const ask of [...tenses.now, ...tenses.days] as Ask[]) {
      if (ask.kind !== "gap") continue;
      for (const who of ones) {
        const { text, whole, of } = tenses.missing(ask, who);
        const made = of.map((o) => clean(text).replace("_", o));
        expect(made[0]).toBe(clean(whole.text));
        expect(new Set(made).size).toBe(of.length);
      }
    }
  });
  test("one begins with what one sees, and the days that a sentence names are those that light", () => {
    for (const all of [tenses.now, tenses.days] as (readonly Ask[])[]) {
      const first = all.filter((a) => a.step === 0);
      // A whole first round has no letters to add yet.
      expect(first).toHaveLength(6);
      expect(first.every((a) => a.kind !== "gap")).toBe(true);
    }
    const on = (way: string) => tenses.on(way);
    expect(on("every")).toHaveLength(7);
    expect(on("never")).toEqual([]);
    expect(on("some")).toBe("some");
    for (const way of ["mon", "sat", "two"]) {
      const named = tenses.week.flatMap((d, i) => (tenses.says(way).includes(d) ? [i] : []));
      expect(on(way)).toEqual(named);
    }
  });
  test("what one holds has its model", () => {
    const packed = gunzipSync(readFileSync("packages/world/assets/words/tenses.bin"));
    expect([...shapesOf(new Uint8Array(packed).buffer).keys()]).toEqual(["shoe", "cup", "apple", "book"]);
  });
});
