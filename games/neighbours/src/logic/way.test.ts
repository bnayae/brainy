import { expect, test } from "vitest";
import { Session } from "./session";
import { LINE, Way, ways } from "./way";

test.each(["MX", "US"] as const)(
  "from %s the next neighbour is found by a clue, which is another one from time to time",
  (from) => {
    const { next, near, clues } = ways[from];
    const seen = new Set<string>();
    const wrong = near[1];
    for (let seed = 1; seed < 60; seed++) {
      const w = new Way(from, () => ((seed * 37) % 101) / 101);
      seen.add(w.state.task.clue);
      expect([...w.answers].sort()).toEqual([...near].sort());
      w.choose(wrong);
      w.tick(LINE);
      expect(w.state.phase).toBe("saw");
      w.next();
      expect(w.state.tried).toEqual([wrong]);
      w.choose(next);
      w.saw();
      expect(w.state.phase).toBe("right");
    }
    expect([...seen].sort()).toEqual([...clues].sort());
    expect(new Way(from, Math.random, true).state.task.clue).toBe(clues[0]);
    expect(new Way(from, Math.random, false, { clue: clues[1] }).keeps).toEqual({ clue: clues[1] });
    expect(clues).toContain(new Way(from, Math.random, false, { clue: "moon" }).keeps.clue);
  },
);

test("whoever found it sets off at once, and all the places count at the end", () => {
  const moments: string[] = [];
  const results: { correct: number; total: number }[] = [];
  const s = new Session({
    onFinish: (r) => results.push(r),
    onMoment: (m) => moments.push(m),
    saved: { phase: "way" },
  });
  s.choose("BZ");
  s.saw();
  s.next();
  s.choose("US");
  s.saw();
  s.next();
  expect(s.state.phase).toBe("sea");
  for (let guard = 0; s.here && guard < 90; guard++) {
    const a = s.answers.find((x) => !s.tried.includes(x));
    if (a) s.choose(a);
    s.saw();
    s.next();
  }
  expect(s.state.phase).toBe("over");
  expect(moments).toEqual(["sea-breath", "canyon-read", "canoe-opened"]);
  expect(results).toHaveLength(1);
  expect(results[0]?.total).toBeGreaterThan(3);
  s.next();
  expect(s.state.phase).toBe("over");
});
