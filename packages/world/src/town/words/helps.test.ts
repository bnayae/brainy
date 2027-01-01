import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  another,
  answerOf,
  counting,
  ending,
  type Helps,
  helps,
  NONE,
  otherOf,
  over,
  pressed,
} from "./helps";
import { english, times } from "./pack";
import { Known, Round, Turns } from "./rounds";
import { soundsOf } from "./sounds";
import { askedLike, buildsOf, talking } from "./talks";
import { type Ask, tenses } from "./tenses";

beforeEach(() => {
  const held = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => held.get(k) ?? null,
    setItem: (k: string, v: string) => held.set(k, v),
  });
});
const { past, soon, midst, done } = tenses;
const clean = (text: string) => text.replace(/[\u2066\u2069{}<>]/g, "");
/** Whether these words are said there, as words of their own. */
const says = (text: string, what: string) =>
  ` ${clean(text).replace(/[.,:?!]/g, " ")} `.includes(` ${clean(what).replace(/[.,:?!]/g, " ")} `);
/** What is right may be told only together with all that is beside it. */
function silent({ hints }: Helps, right: readonly string[], others: readonly string[] = []) {
  for (const hint of hints) {
    expect(hint).not.toContain("מאיר");
    for (const word of right)
      if (says(hint, word)) for (const o of others) expect(says(hint, o), `${hint} / ${o}`).toBe(true);
  }
}

describe("the help in the street of words teaches, and never says what is right", () => {
  test("at the stations of the sentences", () => {
    for (const who of ["she", "he"] as const)
      for (const now of [...tenses.now, ...tenses.days] as Ask[]) {
        const help = helps.now(now, who);
        if (now.kind === "who") silent(help, [tenses.ing(now.act), tenses.does(who, now.act)]);
        else if (now.kind === "days") silent(help, [tenses.says(now.way), tenses.means(now.way)]);
        else {
          const [right, ...others] = tenses.missing(now, who).of as [string, ...string[]];
          silent(help, [right], others);
        }
      }
    for (const now of past.asks) {
      const help = helps.before(now);
      if (now.kind === "left") silent(help, [past.verb(now.deed), past.means(now.deed), past.left(now.deed)]);
      else silent(help, [past.missing(now).of[0] as string], past.missing(now).of);
    }
    for (const now of soon.asks) {
      const help = helps.soon(now);
      if (now.kind === "needs") silent(help, [soon.thing(now.plan), soon.means(now.plan)]);
      else if (now.kind === "will") silent(help, ["will", soon.will(now.plan).means]);
      else silent(help, [soon.missing(now).of[0] as string], soon.missing(now).of);
    }
    for (const now of midst.asks) {
      const help = helps.bell(now);
      if (now.kind === "bell") silent(help, [midst.key(now.act, now.when), midst.means(now.act, now.when)]);
      else silent(help, [midst.missing(now).of[0] as string], midst.missing(now).of.slice(0, 2));
    }
    for (const now of done.asks) {
      const help = helps.done(now);
      if (now.kind === "looks") silent(help, [done.form(now.feat), done.means(now.feat), done.now(now.feat)]);
      else {
        const { of } = now.kind === "long" ? done.long(now.of) : done.missing(now);
        silent(help, [of[0] as string], of);
      }
    }
  });
  test("every question has another one to look at, where something else is right", () => {
    const all = <A extends { id: string; step: number; kind: string }>(
      asks: readonly A[],
      answer: (a: A) => string,
    ) => {
      const without: string[] = [];
      for (const now of asks)
        for (let turn = 0; turn < 4; turn++) {
          const other = another(asks, now, answer, turn);
          if (!other) without.push(now.id);
          else {
            expect(other.id).not.toBe(now.id);
            expect(other.kind).toBe(now.kind);
            expect(answer(other)).not.toBe(answer(now));
          }
        }
      return [...new Set(without)];
    };
    const of = (kind: string) => (id: string) => id.startsWith(kind);
    // Where the same is right in all of them there is another sentence, and something else is right in it.
    expect(all(tenses.now as Ask[], answerOf.now).every(of("ing-"))).toBe(true);
    expect(ending().choices[0]).not.toBe("ing");
    expect(all(tenses.days as Ask[], answerOf.now)).toEqual([]);
    expect(all(past.asks, answerOf.before)).toEqual([]);
    expect(all(soon.asks, answerOf.soon).every(of("is-"))).toBe(true);
    expect(counting().choices[0]).not.toBe("is");
    expect(all(midst.asks, answerOf.bell).every(of("rang-"))).toBe(true);
    expect(over().choices[0]).not.toBe("rang");
    expect(all(done.asks, answerOf.done)).toEqual([]);
    for (const { text, whole, choices } of [ending(), counting(), over()])
      expect(clean(text.replace("_", choices[0] as string))).toBe(clean(whole.text));
    expect(NONE.text).toBe("");
  });
  test("at the stall it shows another word, and none of one's own pictures", () => {
    for (const { words } of english.shelves)
      for (let i = 0; i < 20; i++) {
        const round = new Round(words, new Known("en"));
        const { word, choices } = round.asked;
        const other = round.another(i);
        expect(other).not.toBeNull();
        expect(other?.word).not.toBe(word);
        for (const c of other?.choices ?? []) expect(choices).not.toContain(c);
        expect(other?.choices).toContain(other?.word);
      }
  });
  test("at the letter stones and at the press", () => {
    const { words, things, changes, scenes, deeds } = english;
    for (const now of changes) {
      const from = [...words, ...things].find((w) => w.id === now.from)?.word as string;
      const [, hint] = soundsOf(now, from);
      const [right, ...others] = now.letters;
      silent({ hints: [hint, hint], shown: NONE }, [right], others);
      for (let i = 0; i < 4; i++) expect(otherOf.sounds(changes, now, i)?.letters[0]).not.toBe(right);
    }
    for (const now of scenes) {
      for (let i = 0; i < 4; i++) {
        const other = otherOf.press(scenes, now, i);
        expect(other?.time).not.toBe(now.time);
        expect(other?.deed).not.toBe(now.deed);
      }
      const { forms } = deeds.find((d) => d.id === now.deed) as (typeof deeds)[number];
      for (const hint of pressed.hints) for (const t of times) expect(says(hint, forms[t])).toBe(false);
    }
  });
  test("at the library and in the talk", () => {
    for (const { ask } of english.stories) {
      const means = (id: string) =>
        [...english.words, ...english.things].find((w) => w.id === id)?.means ?? "?";
      for (const text of [ask.means, ask.seeks]) expect(says(text, means(ask.right))).toBe(false);
      expect([ask.like.right, ask.like.wrong]).not.toContain(ask.right);
      for (const id of [ask.like.right, ask.like.wrong]) expect(means(id)).not.toBe("?");
    }
    for (let n = 0; n < 6; n++)
      for (const { replies } of talking(n, { has: () => true }).turns)
        for (const reply of replies.filter((r) => r.words))
          for (let i = 0; i < 4; i++) {
            const other = askedLike(reply, i);
            expect(other?.words?.[0]?.id).not.toBe(reply.words?.[0]?.id);
            expect(other?.gives).toBeDefined();
            expect(other?.gives).not.toBe(reply.gives);
            for (const { word } of reply.words ?? []) expect(says(buildsOf(reply), word)).toBe(false);
          }
  });
  test("whoever can't find it may take an easier one, and nothing is counted", () => {
    const known = new Known("en", "now");
    const first = new Turns<Ask>(tenses.now as Ask[], known);
    expect(first.easier).toBeNull();
    for (first.hit(); !first.over; first.hit()) first.next();
    // Now there is something one knows already.
    const round = new Turns<Ask>(tenses.now as Ask[], known);
    const { now } = round;
    const [to, of] = [round.easier, known.of(now.id)];
    expect(to).not.toBeNull();
    round.miss("0");
    round.miss("0");
    expect(round.misses).toBe(2);
    expect(round.instead()).toBe(to);
    expect(round.now).not.toBe(now);
    expect([round.misses, known.of(now.id)]).toEqual([0, of]);
  });
});
