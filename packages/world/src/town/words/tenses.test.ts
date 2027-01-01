import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test, vi } from "vitest";
import { feats } from "./done";
import { acts } from "./friends";
import { onward } from "./lead";
import { whens } from "./midst";
import { shapesOf } from "./models";
import { seen, turns, whens as whensSeen } from "./seen";
import { apart, halved, plain } from "./spots";
import { type Ask, type Line, tenses, type Who } from "./tenses";
import clips from "./voice.json" with { type: "json" };

const voices = clips as unknown as Record<string, Record<string, [number, number]>>;
const clean = (text: string) => text.replace(/[{}<>]/g, "");
/** What is said at one station is in one recording, because it comes with it. */
const hears =
  (at: string) =>
  ({ text, clip }: Line) => {
    const [from = 0, to = 0] = voices[`en-${at}`]?.[clip] ?? [];
    expect(to - from, `${clip}: ${text}`).toBeGreaterThan(0.6);
    expect(to - from, clip).toBeLessThan(3.2);
  };
const ones: Who[] = ["she", "he"];

describe("what was going on, and what is done already", () => {
  const { midst, done } = tenses;
  test("everything that can be asked is said", () => {
    for (const act of turns)
      for (const when of whens) if (when !== "stops" || midst.ends(act)) hears("bell")(midst.says(act, when));
    for (const ask of done.asks)
      if (ask.kind === "long") hears("done")(done.long(ask.of).whole);
      else for (const line of [done.has(ask.feat), done.not(ask.feat)]) hears("done")(line);
    hears("done")(done.once());
    expect(new Set(done.asks.map((a) => a.id)).size).toBe(done.asks.length);
  });
  test("the sentences are right, and only one choice makes them whole", () => {
    expect(whens.map((w) => clean(midst.says("paint", w).text))).toEqual([
      "He painted the wall when the bell rang.",
      "He was painting the wall when the bell rang.",
      "He finished when the bell rang.",
    ]);
    expect(clean(midst.says("open", "midst").text)).toBe("They were opening the box when the bell rang.");
    expect(clean(midst.says("write", "midst").text)).toBe("She was writing a letter when the bell rang.");
    expect(clean(midst.says("rain", "midst").text)).toBe("It was raining when the bell rang.");
    expect(feats.map((f) => clean(done.has(f).text))).toEqual([
      "She has planted a flower.",
      "He has opened the box.",
      "They have eaten the cake.",
      "He has written a letter.",
      "They have painted the wall.",
      "She has spilled the milk.",
    ]);
    expect(clean(done.not("eat").text)).toBe("They have not eaten the cake yet.");
    expect(clean(done.once().text)).toBe("He opened the box yesterday.");
    const gaps = [
      ...turns.flatMap((t) => (["was", "ing", "rang"] as const).map((w) => midst.missing(t, w))),
      ...done.asks.flatMap((a) =>
        a.kind === "gap" ? [done.missing(a)] : a.kind === "long" ? [done.long(a.of)] : [],
      ),
    ];
    for (const { text, whole, of } of gaps) {
      const made = of.map((o) => clean(text.replace("_", o)));
      expect(made[0]).toBe(clean(whole.text));
      expect(new Set(made).size).toBe(of.length);
    }
  });
  test("one begins with what one sees, and every time it is another thing", () => {
    for (const a of done.asks.slice(0, 6)) expect([a.kind, a.step]).toEqual(["looks", 0]);
    for (const knows of [() => false, (id: string) => /^midst-/.test(id)])
      for (let i = 0; i < 40; i++) {
        const round = midst.asks(knows, Math.random);
        expect(round).toHaveLength(6);
        expect(new Set(round.map((a) => a.act)).size).toBe(6);
        expect(round.filter((a) => a.kind === "gap")).toHaveLength(knows("midst-eat") ? 2 : 0);
        for (const a of round)
          if (a.kind === "bell" && a.when === "stops") expect(midst.ends(a.act)).toBe(true);
      }
  });
});
test("a long sentence breaks into two lines, and its colour goes on in both", () => {
  const wide = (text: string) => text.length;
  expect(halved("He run<s> {on Sundays and Wednesdays}.", wide)).toBe(
    "He run<s> {on Sundays}\n{and Wednesdays}.",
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
            if (!tenses.many(ask.way)) continue;
            heard(tenses.returns("they", ask.act, ask.way));
            heard(tenses.happens("they", ask.act));
            expect(tenses.returns("they", ask.act, ask.way).text).not.toContain("<s>");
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
        const made = of.map((o) => clean(text.replace("_", o)));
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

describe("names of places", () => {
  const name = (x: number, far: number, shown = false) => ({ x, y: 0, half: [30, 12], far, shown }) as const;
  test("of two that would lie on one another only the nearer is written", () => {
    const [near, far, beside] = [name(0, 5), name(20, 9), name(90, 20)];
    expect([...apart([far, beside, near])]).toEqual([near, beside]);
  });
  test("a name that is written doesn't flicker when another comes as near", () => {
    const [was, other] = [name(0, 5.5, true), name(20, 5)];
    expect([...apart([other, was])]).toEqual([was]);
  });
});

describe("the next step in the street", () => {
  const found = (many: number) =>
    JSON.stringify(Object.fromEntries(Array.from({ length: many }, (_, i) => [`${i}`, 1])));
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: () => {} });
  test("one begins with the words, goes on after a whole round, and ends with the stories", () => {
    expect(onward("en")).toMatchObject({ name: "מילים", first: true });
    kept.set("brainy.words.en", found(5));
    expect(onward("en").name).toBe("מילים");
    kept.set("brainy.words.en", found(6));
    expect(onward("en")).toMatchObject({ name: "צלילים", first: false });
    for (const of of ["sounds", "press", "now", "days", "thrice", "bell", "done"])
      kept.set(`brainy.${of}.en`, found(6));
    expect(onward("en").name).toBe("סיפורים");
  });
});

describe("the same deed in three times", () => {
  const voice = { ...clips["en-thrice"], ...clips["en-thrice-more"] };
  test("a round has six things, and never the same one twice in a row", () => {
    for (let n = 0; n < 50; n++) {
      const all = seen.asks((id) => n % 2 > 0 && !id.includes("rain"), Math.random);
      expect(all).toHaveLength(6);
      expect(new Set(all.map((a) => a.turn)).size).toBe(6);
      expect(all.filter((a) => a.kind === "gap")).toHaveLength(n % 2 ? 2 : 0);
      for (const when of whensSeen) expect(all.filter((a) => a.when === when)).toHaveLength(2);
    }
  });
  test("every sentence is heard, and says are with they and is with the others", () => {
    for (const turn of turns)
      for (const who of turn === "rain" ? (["it"] as const) : (["she", "he", "they"] as const))
        for (const when of whensSeen) {
          const { text, clip } = seen.line(turn, who, when);
          expect(voice).toHaveProperty(clip);
          expect(seen.means(turn, who, when)).not.toBe("");
          if (when !== "past") expect(text).toContain(who === "they" ? "{are" : "{is");
          // The word that is missing makes the sentence whole.
          const { text: open, of } = seen.missing(turn, who, when);
          const word = (of[whensSeen.indexOf(when)] as string).replace("\n", " ");
          expect(clean(open.replace("{_}", word))).toBe(clean(text));
        }
    expect(plain(seen.line("write", "she", "now").text)).toBe("She is writing a letter now.");
    expect(plain(seen.line("rain", "it", "soon").text)).toBe("It is going to rain.");
  });
});
