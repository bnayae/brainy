import { beforeEach, describe, expect, test, vi } from "vitest";
import { another, answerOf, ending, type Helps, helps, NONE, otherOf, over, pressed } from "./helps";
import type { Amid } from "./midst";
import { forms, issue, line, another as otherPage, told, verb } from "./news";
import { english } from "./pack";
import { Known, Round, Turns } from "./rounds";
import { seen, turns } from "./seen";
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
const { midst, done } = tenses;
/** All that the two stations may ask, whatever a round takes of it. */
const asks = {
  thrice: turns.flatMap((turn) =>
    (turn === "rain" ? (["it"] as const) : (["she", "he", "they"] as const)).flatMap((who) =>
      (["hear", "gap"] as const).flatMap((kind) =>
        seen.others({ id: "", step: 0, kind, turn: turn === "eat" ? "plant" : "eat", who, when: "now" }),
      ),
    ),
  ),
  bell: ["eat", "paint"].flatMap((act) =>
    [
      { kind: "bell", when: "midst" },
      { kind: "gap", what: "was" },
      { kind: "gap", what: "ing" },
      { kind: "gap", what: "rang" },
    ].flatMap((a) => midst.others({ ...a, id: "", step: 0, act } as Amid)),
  ),
};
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
    for (const now of asks.thrice) {
      const { turn, who, when } = now;
      const all = now.kind === "hear" ? ["yesterday", "now", "going to"] : ["going to", "ing"];
      const right = now.kind === "hear" ? [all[["past", "now", "soon"].indexOf(when)] as string] : [];
      silent(helps.thrice(now), right, all);
      silent(helps.thrice(now), [seen.means(turn, who, when), seen.form(turn, who, when)]);
    }
    for (const now of asks.bell) {
      const help = helps.bell(now);
      if (now.kind === "bell") silent(help, [midst.means(now.act, now.when) || "?"]);
      else
        silent(
          help,
          [midst.missing(now.act, now.what).of[0] as string],
          now.what === "was" ? ["was", "were"] : [],
        );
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
    for (const now of asks.thrice)
      for (let turn = 0; turn < 4; turn++) {
        const other = another(seen.others(now), now, answerOf.thrice, turn);
        expect(other?.kind).toBe(now.kind);
        expect(other?.turn).not.toBe(now.turn);
        expect(other?.when).not.toBe(now.when);
      }
    for (const now of asks.bell)
      for (let turn = 0; turn < 4; turn++) {
        const other = another(midst.others(now), now, answerOf.bell, turn);
        if (now.kind === "gap" && now.what !== "was") continue;
        expect(other?.act).not.toBe(now.act);
        expect(other && answerOf.bell(other)).not.toBe(answerOf.bell(now));
      }
    expect(over().choices[0]).not.toBe("rang");
    expect(all(done.asks, answerOf.done)).toEqual([]);
    for (const { text, whole, choices } of [ending(), over()])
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
    const { words, things, changes } = english;
    for (const now of changes) {
      const from = [...words, ...things].find((w) => w.id === now.from)?.word as string;
      const [, hint] = soundsOf(now, from);
      const [right, ...others] = now.letters;
      silent({ hints: [hint, hint], shown: NONE }, [right], others);
      for (let i = 0; i < 4; i++) expect(otherOf.sounds(changes, now, i)?.letters[0]).not.toBe(right);
    }
    for (let n = 0; n < 60; n++) {
      const all = issue(forms, { count: () => 0 });
      all.forEach((now, on) => {
        const other = otherPage(all, on, forms, n);
        expect(other.form).not.toBe(now.form);
        // Nor does it say how one of the next pictures is told.
        expect(all.map((s) => s.id)).not.toContain(other.id);
        for (const hint of pressed.hints)
          for (const form of forms.filter((f) => told(now.turn, f)))
            for (const text of [verb({ ...now, form }), line({ ...now, form }).text])
              expect(says(hint, text)).toBe(false);
      });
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
