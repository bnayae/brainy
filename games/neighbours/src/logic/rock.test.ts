import { expect, test } from "vitest";
import { Canyon, cares, finds, layers, type RockAnswer, rocks, SEES } from "./rock";

const rolls = (seed: number) => {
  let n = seed * 7919;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
/** The right one, as somebody finds it who tries one after the other. */
function finish(c: Canyon): { right: RockAnswer; wrong: number } {
  const { round } = c.state;
  const before = c.state.wrong;
  for (let guard = 0; guard < 4 && c.state.round === round; guard++) {
    const a = c.answers.find((x) => !c.state.tried.includes(x)) as RockAnswer;
    c.choose(a);
    c.saw();
    if (c.state.phase === "right") return { right: a, wrong: c.state.wrong - before };
    c.next();
  }
  throw new Error("nothing was right");
}

test("the first time one finds the shell high up in the wall, and that there was a sea", () => {
  const c = new Canyon(rolls(3), true);
  expect(c.state.task).toMatchObject({ care: "whose", find: "trace", rock: "lime" });
  expect(finish(c).right).toBe("everyone");
  c.next();
  expect(finish(c).right).toBe("lime");
  c.next();
  expect(c.points).not.toContain("lily");
  expect(finish(c).right).toBe("sea");
  expect(c.points).toEqual(["lily"]);
  c.point("lily");
  expect(c.state.point).toBe("lily");
  c.next();
  expect(c.state.phase).toBe("over");
  expect(c.answers).toEqual([]);
});

test("each time it is something else, in another order, and each has one right answer", () => {
  const seen = new Set<string>();
  const orders = new Set<string>();
  for (let seed = 1; seed < 200; seed++) {
    const c = new Canyon(rolls(seed));
    const { care, find, rock } = c.state.task;
    seen.add(`${care} ${find} ${rock}`);
    expect(new Set(c.answers).size).toBe(3);
    expect(finish(c).right).toBe(cares[care][0]);
    c.next();
    orders.add(c.answers.join());
    // What lies lowest was there first (the layers are listed from above).
    expect(finish(c).right).toBe(find === "trace" ? rock : find === "first" ? rocks.at(-1) : rocks[0]);
    c.next();
    expect(finish(c).right).toBe(layers[rock]);
  }
  expect(seen.size).toBe(2 * finds.length * rocks.length);
  expect(orders.size).toBe(6);
});

test("one looks as long as it takes, and whoever was away finds the same question again", () => {
  const c = new Canyon(rolls(5), false, { care: "found", find: "first", rock: "sand", round: 1 });
  expect(c.keeps).toEqual({ care: "found", find: "first", rock: "sand", round: 1 });
  expect(c.points).toEqual(["lens", "layers"]);
  c.choose("lime");
  c.tick(SEES.falls - 0.1);
  expect(c.state.phase).toBe("looks");
  c.tick(0.2);
  expect(c.state.phase).toBe("saw");
  for (const odd of [null, 7, { care: "moon" }, { care: "found", find: "trace", rock: "sand", round: 9 }])
    expect(new Canyon(rolls(5), false, odd).state.round).toBe(0);
});
