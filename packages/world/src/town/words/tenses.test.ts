import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test, vi } from "vitest";
import { feats } from "./done";
import { acts } from "./friends";
import { onward } from "./lead";
import { whens } from "./midst";
import { shapesOf } from "./models";
import { deeds } from "./past";
import { seen } from "./seen";
import { plans } from "./soon";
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

describe("what is over, and what is about to happen", () => {
  const { past, soon } = tenses;
  const all = (lines: Line[], at: string) => lines.forEach(hears(at));
  test("everything that can be asked is said", () => {
    for (const ask of past.asks)
      if (ask.kind === "left") all([past.did(ask.deed), past.once(ask.deed), past.is(ask.deed)], "before");
      else all([past.missing(ask).whole], "before");
    for (const ask of soon.asks)
      if (ask.kind === "needs") all([soon.going(ask.plan), soon.is(ask.plan)], "soon");
      else if (ask.kind === "gap") all([soon.missing(ask).whole], "soon");
      else all([soon.will(ask.plan).will, soon.will(ask.plan).did], "soon");
    for (const { asks } of [past, soon]) expect(new Set(asks.map((a) => a.id)).size).toBe(asks.length);
  });
  test("the sentences are right, and only one choice makes them whole", () => {
    expect(deeds.map((d) => clean(past.did(d).text))).toEqual([
      "She ate the cake yesterday.",
      "She drank the milk yesterday.",
      "She ran here yesterday.",
      "She drew a star yesterday.",
      "She wrote a letter yesterday.",
      "She planted a flower yesterday.",
      "She spilled the water yesterday.",
    ]);
    expect(clean(past.is("run").text)).toBe("She is running here.");
    expect(clean(soon.going("rain").text)).toBe("It is going to rain.");
    expect(clean(soon.is("cake").text)).toBe("She is cutting the cake.");
    const gaps = [
      ...past.asks.flatMap((a) => (a.kind === "gap" ? [past.missing(a)] : [])),
      ...soon.asks.flatMap((a) => (a.kind === "gap" ? [soon.missing(a)] : [])),
    ];
    expect(gaps).toHaveLength(14);
    for (const { text, whole, of } of gaps) {
      const made = of.map((o) => clean(text.replace("_", o)));
      expect(made[0]).toBe(clean(whole.text));
      expect(new Set(made).size).toBe(of.length);
    }
  });
  test("one begins with what one sees, and everything that lies there has its model", () => {
    for (const asks of [past.asks, soon.asks] as (readonly { step: number; kind: string }[])[])
      expect(asks.slice(0, 7).every((a) => a.step === 0 && a.kind !== "gap")).toBe(true);
    const has = (shelf: string) => [
      ...shapesOf(
        new Uint8Array(gunzipSync(readFileSync(`packages/world/assets/words/${shelf}.bin`))).buffer,
      ).keys(),
    ];
    expect(has("before")).toEqual(["plate", "empty", "crayon", "letter", "pen", "flower"]);
    expect(has("soon")).toEqual(expect.arrayContaining(plans.map(soon.takes)));
  });
});
describe("what was going on, and what is done already", () => {
  const { midst, done } = tenses;
  test("everything that can be asked is said", () => {
    const heard = hears("bell");
    for (const ask of midst.asks)
      if (ask.kind === "gap") heard(midst.missing(ask).whole);
      else {
        // Each circle has its own sentence, also where it isn't the one that was asked for.
        for (const when of whens)
          if (when !== "starts" || ask.act !== "read") heard(midst.says(ask.act, when));
      }
    expect(voices["en-bell"]?.bell).toBeDefined();
    for (const ask of done.asks)
      if (ask.kind === "gap") hears("done")(done.missing(ask).whole);
      else if (ask.kind === "long") hears("done")(done.long(ask.of).whole);
      else for (const line of [done.has(ask.feat), done.not(ask.feat)]) hears("done")(line);
    for (const feat of ["open", "close"] as const) hears("done")(done.once(feat));
    for (const { asks } of [midst, done]) expect(new Set(asks.map((a) => a.id)).size).toBe(asks.length);
  });
  test("the sentences are right, and only one choice makes them whole", () => {
    expect(whens.map((w) => clean(midst.says("run", w).text))).toEqual([
      "She ran when the bell rang.",
      "She was running when the bell rang.",
      "She stopped when the bell rang.",
    ]);
    expect(feats.map((f) => clean(done.has(f).text))).toEqual([
      "She has opened the door.",
      "She has closed the door.",
      "She has eaten the cake.",
      "She has drunk the milk.",
      "She has planted a flower.",
      "She has painted the box.",
    ]);
    expect(clean(done.not("eat").text)).toBe("She has not eaten the cake yet.");
    const gaps = [
      ...midst.asks.flatMap((a) => (a.kind === "gap" ? [midst.missing(a)] : [])),
      ...done.asks.flatMap((a) =>
        a.kind === "gap" ? [done.missing(a)] : a.kind === "long" ? [done.long(a.of)] : [],
      ),
    ];
    expect(gaps).toHaveLength(15);
    for (const { text, whole, of } of gaps) {
      const made = of.map((o) => clean(text.replace("_", o)));
      expect(made[0]).toBe(clean(whole.text));
      expect(new Set(made).size).toBe(of.length);
    }
  });
  test("one begins with what one sees", () => {
    for (const asks of [midst.asks, done.asks] as readonly (readonly { step: number; kind: string }[])[])
      expect(asks.slice(0, 6).every((a) => a.step === 0 && a.kind !== "gap")).toBe(true);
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
    for (const of of ["sounds", "press", "now", "days", "before", "soon", "bell", "done"])
      kept.set(`brainy.${of}.en`, found(6));
    expect(onward("en").name).toBe("סיפורים");
  });
});

describe("the same deed in three times", () => {
  const all = seen.asks(Math.random);
  test("has every time with she, he and they, and each three of them bring all", () => {
    expect(new Set(all.map((a) => a.id)).size).toBe(9);
    for (const step of [0, 1, 2]) {
      const three = all.filter((a) => a.step === step);
      expect(new Set(three.map((a) => a.who)).size).toBe(3);
      expect(new Set(three.map((a) => a.when)).size).toBe(3);
    }
  });
  test("says are with they and is with the others", () => {
    for (const { turn, who, when } of all) {
      const { text, clip } = seen.line(turn, who, when);
      expect(clips["en-thrice"]).toHaveProperty(clip);
      if (when !== "past") expect(text).toContain(who === "they" ? "{are" : "{is");
    }
    expect(plain(seen.line("spill", "they", "soon").text)).toBe("They are going to spill the milk.");
  });
});
