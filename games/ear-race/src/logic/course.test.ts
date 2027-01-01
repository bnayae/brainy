import { describe, expect, it } from "vitest";
import pack from "../packs/pairs.json";
import { Course, pair } from ".";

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
      const forks = all(new Course(pairs, 4, dice(seed)));
      expect(forks).toHaveLength(pairs.length * 3);
      for (const p of pairs) {
        const mine = forks.filter((f) => f.pair === p.id);
        expect(mine.map((f) => f.meets)).toEqual([true, false, false]);
        expect(mine.map((f) => f.shows)).toEqual(["things", "things", "sounds"]);
      }
    }
  });
  it("says one of the two that are there, and the letters are those of their sounds", () => {
    for (const f of all(new Course(pairs, 4, dice(7)))) {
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
      const forks = all(new Course(pairs, 4, dice(seed)));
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
    const course = new Course(pairs, 4, dice(3));
    const forks = all(course, (n) => n % 3 !== 1);
    forks.forEach((f, i) => {
      if (i % 3 !== 1) return;
      const next = forks[i + 1];
      expect(next?.words[next.says]).toBe(f.words[f.says]);
      expect(next?.who).toBe(f.who);
      expect(next?.meets).toBe(false);
      expect(next?.shows).toBe("things");
    });
  });
  it("begins with one voice, and then each time another one calls", () => {
    const forks = all(new Course(pairs, 4, dice(11)));
    expect(forks[1]?.who).toBe(forks[0]?.who);
    for (let i = 2; i < forks.length; i++) expect(forks[i]?.who).not.toBe(forks[i - 1]?.who);
    expect(new Set(forks.map((f) => f.who)).size).toBe(4);
  });
});
