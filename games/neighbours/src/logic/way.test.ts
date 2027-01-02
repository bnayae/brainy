import { expect, test } from "vitest";
import { Session } from "./session";
import { clues, LINE, Way } from "./way";

test("the next neighbour is found by a clue, which is another one from time to time", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 60; seed++) {
    const w = new Way(() => ((seed * 37) % 101) / 101);
    seen.add(w.state.task.clue);
    expect([...w.answers].sort()).toEqual(["BZ", "GT", "US"]);
    w.choose("GT");
    w.tick(LINE);
    expect(w.state.phase).toBe("saw");
    w.next();
    expect(w.state.tried).toEqual(["GT"]);
    w.choose("US");
    w.saw();
    expect(w.state.phase).toBe("right");
  }
  expect([...seen].sort()).toEqual([...clues].sort());
  expect(new Way(Math.random, true).state.task.clue).toBe("butterflies");
  expect(new Way(Math.random, false, { clue: "river" }).keeps).toEqual({ clue: "river" });
  expect(clues).toContain(new Way(Math.random, false, { clue: "moon" }).keeps.clue);
});

test("whoever found it sets off at once, and all three places count at the end", () => {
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
  for (let guard = 0; s.state.phase === "sea" && guard < 40; guard++) {
    const a = s.answers.find((x) => !s.tried.includes(x));
    if (a) s.choose(a);
    s.saw();
    s.next();
  }
  expect(s.state.phase).toBe("over");
  expect(moments).toEqual(["sea-breath"]);
  expect(results).toHaveLength(1);
  expect(results[0]?.total).toBeGreaterThan(3);
  s.next();
  expect(s.state.phase).toBe("over");
});
