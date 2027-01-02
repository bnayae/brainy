import { expect, test } from "vitest";
import { Canoe, type CanoeAnswer, STEAMS, stands, trees, woods } from "./canoe";

const rolls = (seed: number) => {
  let n = seed * 7919;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
/** The right one, as somebody finds it who tries one after the other. */
function finish(c: Canoe): CanoeAnswer {
  for (let guard = 0; guard < 4; guard++) {
    c.choose(c.answers.find((x) => !c.state.tried.includes(x)) as CanoeAnswer);
    c.saw();
    if (c.state.phase === "right") return c.state.chosen as CanoeAnswer;
    c.next();
  }
  throw new Error("nothing was right");
}

test("the first time: a strip of bark, hot stones, and the ends stand up", () => {
  const c = new Canoe(rolls(3), true);
  expect(c.state.task).toMatchObject({ tree: "bark", wood: "soft" });
  expect(c.points).toEqual(["forest", "house"]);
  expect(finish(c)).toBe("strip");
  c.next();
  expect(c.points).toEqual(["fire", "grain"]);
  expect(finish(c)).toBe("stones");
  c.next();
  expect(c.points).toEqual(["pod", "grain"]);
  c.choose("ends");
  c.saw();
  expect(c.state.phase).toBe("right");
  c.next();
  expect(c.state.phase).toBe("over");
  expect(c.answers).toEqual([]);
});

test("whoever guessed otherwise how it opens has seen it, and goes on", () => {
  const c = new Canoe(rolls(4), false, { tree: "season", wood: "steam", round: 2 });
  c.choose("middle");
  c.tick(STEAMS.opens + 0.1);
  expect(c.state).toMatchObject({ phase: "saw", wrong: 1 });
  c.next();
  expect(c.state.phase).toBe("over");
});

test("each time it is something else, in another order, and each has one right answer", () => {
  const seen = new Set<string>();
  const orders = new Set<string>();
  for (let seed = 1; seed < 120; seed++) {
    const c = new Canoe(rolls(seed));
    const { tree, wood } = c.state.task;
    seen.add(`${tree} ${wood}`);
    expect(finish(c)).toBe(trees[tree][0]);
    c.next();
    expect(finish(c)).toBe(woods[wood][0]);
    c.next();
    orders.add(c.answers.join());
    expect(new Set(c.answers)).toEqual(new Set(stands));
  }
  expect(seen.size).toBe(4);
  expect(orders.size).toBe(6);
});

test("whoever was away finds the same question again", () => {
  const kept = { tree: "season", wood: "steam", round: 1 };
  expect(new Canoe(rolls(5), false, kept).keeps).toEqual(kept);
  for (const odd of [null, 7, { tree: "moon" }, { tree: "bark", wood: "soft", round: 9 }])
    expect(new Canoe(rolls(5), false, odd).state.round).toBe(0);
});
