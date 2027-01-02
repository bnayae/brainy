import { describe, expect, it } from "vitest";
import mouths from "../../../live-mistakes/src/packs/lay.json";
import first from "../../../live-mistakes/src/packs/pairs.json";
import pack from "../packs/pairs.json";
import { Course, pair, ROUND } from ".";

const pairs = pack.items.map((p) => pair.parse(p));
/** The same numbers every time. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const all = (course: Course, answer: (n: number) => boolean = () => true) => {
  const forks = [];
  for (let n = 0; n < 200; n++) {
    const f = course.next();
    if (!f) return forks;
    forks.push(f);
    course.picked(answer(n));
  }
  throw new Error("It never ends");
};

describe("the course of the race by ear", () => {
  it("brings every pair: first with both heard, and in the end only by its sound", () => {
    for (let seed = 1; seed < 40; seed++) {
      const forks = all(new Course(pairs, 4, { random: dice(seed) }));
      expect(forks).toHaveLength(ROUND * 3);
      const here = [...new Set(forks.map((f) => f.pair))];
      expect(here).toHaveLength(ROUND);
      for (const id of here) {
        const mine = forks.filter((f) => f.pair === id);
        expect(mine.map((f) => f.meets)).toEqual([true, false, false]);
        const seen = pairs.find((p) => p.id === id)?.things;
        expect(mine.map((f) => f.shows)).toEqual(
          seen ? ["things", "things", "sounds"] : ["sounds", "sounds", "sounds"],
        );
      }
    }
  });
  it("says one of the two that are there, and the letters are those of their sounds", () => {
    for (const f of all(new Course(pairs, 4, { random: dice(7) }))) {
      const p = pairs.find((q) => q.id === f.pair);
      expect([...f.words].sort()).toEqual(p?.words.map((w) => w.word).sort());
      f.words.forEach((w, i) => {
        expect(f.letters[i]).toBe(p?.words.find((q) => q.word === w)?.parts[1]);
      });
    }
  });
  it("can't be won by always going to one side, or by one word", () => {
    let [right, one, n] = [0, 0, 0];
    for (let seed = 1; seed < 200; seed++) {
      const forks = all(new Course(pairs, 4, { random: dice(seed) }));
      for (const f of forks) {
        n++;
        right += f.says;
        one += Number(f.pair.startsWith(`${f.words[f.says]}-`));
      }
      // Never the same side three times in a row.
      forks.forEach((f, i) => {
        expect(i > 1 && forks[i - 1]?.says === f.says && forks[i - 2]?.says === f.says).toBe(false);
      });
    }
    expect(right / n).toBeGreaterThan(0.44);
    expect(right / n).toBeLessThan(0.56);
    expect(one / n).toBeGreaterThan(0.44);
    expect(one / n).toBeLessThan(0.56);
  });
  it("after a wrong turn says the same word again in the same voice, and it still ends", () => {
    const course = new Course(pairs, 4, { random: dice(3) });
    const forks = all(course, (n) => n % 3 !== 1);
    forks.forEach((f, i) => {
      if (i % 3 !== 1) return;
      const next = forks[i + 1];
      expect(next?.words[next.says]).toBe(f.words[f.says]);
      expect(next?.who).toBe(f.who);
      expect(next?.meets).toBe(false);
      expect(next?.shows).toBe(pairs.find((p) => p.id === f.pair)?.things ? "things" : "sounds");
    });
  });
  it("begins with one voice, and then each time another one calls", () => {
    const forks = all(new Course(pairs, 4, { random: dice(11) }));
    expect(forks[1]?.who).toBe(forks[0]?.who);
    for (let i = 2; i < forks.length; i++) expect(forks[i]?.who).not.toBe(forks[i - 1]?.who);
    expect(new Set(forks.map((f) => f.who)).size).toBe(4);
  });
  it("isn't the same twice: other pairs, in another order, and those one hasn't heard come first", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      const random = dice(seed);
      const before = new Course(pairs, 4, { random }).pairs.map((p) => p.id);
      const after = new Course(pairs, 4, { random, before }).pairs.map((p) => p.id);
      orders.add(before.join());
      const again = (things: boolean) => {
        const of = pairs.filter((p) => p.things === things).map((p) => p.id);
        const fresh = of.filter((id) => !before.includes(id)).length;
        const here = after.filter((id) => of.includes(id));
        // Nobody comes again while there is another one that one hasn't heard.
        expect(here.filter((id) => before.includes(id))).toHaveLength(Math.max(0, here.length - fresh));
        return here.length;
      };
      // At least half of a round are things that one can see.
      expect(again(true)).toBeGreaterThanOrEqual(ROUND / 2);
      again(false);
    }
    expect(orders.size).toBeGreaterThan(40);
    const begin = Array.from({ length: 60 }, (_, i) =>
      new Course(pairs, 4, { random: dice(i * 99991 + 7) }).next(),
    );
    expect(new Set(begin.map((f) => f?.pair)).size).toBe(pairs.length);
    expect(new Set(begin.map((f) => f?.who)).size).toBe(4);
  });
  it("counts a right turn after one compared, and only at the end of a pair asks for it once more", () => {
    for (let seed = 1; seed < 30; seed++) {
      const course = new Course(pairs, 4, { random: dice(seed) });
      const plain = [];
      // Whoever compares every time still gets to the end, with one more turn for each pair and not more.
      for (let f = course.next(); f; f = course.next()) {
        plain.push(f);
        course.compared();
        course.picked(true);
      }
      expect(plain).toHaveLength(ROUND * 4);
      const once = new Course(pairs, 4, { random: dice(seed) });
      const all = [];
      for (let f = once.next(); f; f = once.next()) {
        // Early in a pair it changes nothing: the pair comes again anyway.
        if (f.meets) once.compared();
        all.push(f);
        once.picked(true);
      }
      expect(all).toHaveLength(ROUND * 3);
    }
  });
  it("lets only those call a pair who say it clearly", () => {
    const can = (who: number, id: string) => id !== "pen-pan" || who === 2;
    for (let seed = 1; seed < 60; seed++)
      for (const f of all(new Course(pairs, 4, { random: dice(seed), can }), (n) => n % 4 !== 0))
        expect(can(f.who, f.pair)).toBe(true);
    for (let seed = 1; seed < 40; seed++) {
      const none = new Course(pairs, 4, { random: dice(seed), can: (_, id) => id !== "pen-pan" });
      expect(none.pairs.map((p) => p.id)).not.toContain("pen-pan");
    }
  });
  it("shows how to hear it on another pair, and never on the one that is asked", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      const course = new Course(pairs, 4, { random: dice(seed), can: (w, id) => id !== "pen-pan" || w > 1 });
      for (let f = course.next(); f; f = course.next()) {
        const steps = course.example();
        expect(steps.map((s) => s.says)).toEqual([0, 1, null]);
        for (const s of steps) {
          expect(s.pair.id).not.toBe(f.pair);
          expect(s.words).not.toContain(f.words[f.says]);
          expect([...s.words].sort()).toEqual(s.pair.words.map((w) => w.word).sort());
          expect(s.pair.id === "pen-pan" && f.who < 2).toBe(false);
        }
        seen.add(steps[0]?.pair.id ?? "");
        // Looking at it changes nothing in one's own.
        course.picked(true);
      }
    }
    expect(seen.size).toBe(pairs.filter((p) => p.things).length);
  });
  it("means by every word what the game of the mouth means by it", () => {
    const words = new Map([
      ...mouths.words.map((w) => [w.id, w.means] as const),
      ...first.items.flatMap((i) => [i.want, i.got].map((w) => [w.id, w.means] as const)),
    ]);
    const both = pairs.flatMap((p) => p.words).filter((w) => words.has(w.word));
    expect(both.length).toBeGreaterThan(4);
    for (const w of both) expect(w.means, w.word).toBe(words.get(w.word));
  });
  it("gives two hints that ask, and never say a word of the pair or its letters", () => {
    for (const p of pairs)
      for (const h of p.hints) {
        expect(h).toMatch(/\?$/);
        expect(h).not.toMatch(/[a-z]/i);
        for (const w of p.words) expect(h).not.toContain(w.means);
      }
  });
});
