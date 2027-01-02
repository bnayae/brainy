import { expect, test } from "vitest";
import { harbour } from "..";
import { shares } from "./made";
import { SHARE_TOP, Share, type ShareKept, sharedNothing, shareKeptOf, totalOf } from "./share";

const tasks = [...(harbour.packs[0]?.items ?? []), ...shares()];
const chance = (seed: number) => {
  let n = seed * 7919 + 1;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
const only = (crates: number, carts: number, tens?: boolean) => {
  let kept: ShareKept = sharedNothing;
  const game = new Share({
    tasks: [{ id: "one", level: 0, crates, carts, tens }],
    kept,
    keep: (k) => {
      kept = k;
    },
    random: chance(3),
  });
  return { game, kept: () => kept };
};

/** The most that one can give now. */
const bestOf = ({ state: { by, left, options, task } }: Share) =>
  options.filter((n) => (by === "tens" ? n / 10 : n) * task.carts <= left[by]).at(-1) ?? options[0] ?? 1;

test("every level has enough tasks, and each comes to its end by giving the most that fits", () => {
  for (let level = 0; level <= SHARE_TOP; level++)
    expect(tasks.filter((t) => t.level === level).length, `${level}`).toBeGreaterThan(4);
  for (const task of tasks) {
    const game = new Share({ tasks: [task], kept: { ...sharedNothing, at: task.level }, keep() {} });
    for (let i = 0; i < 12 && game.state.phase === "load"; i++) {
      const { each, left } = game.state;
      // No crate is ever lost on the way.
      expect(totalOf(each) * task.carts + totalOf(left)).toBe(task.crates);
      game.give(game.state.options.indexOf(bestOf(game)));
    }
    const { phase, each, left, counts } = game.state;
    expect(phase, task.id).toBe("why");
    expect(totalOf(each)).toBe(Math.floor(task.crates / task.carts));
    expect(totalOf(left)).toBe(task.crates % task.carts);
    expect(
      counts.filter((c) => c.comes === task.crates),
      task.id,
    ).toHaveLength(1);
  }
});

test("when there isn't enough, the last piles are lower, and everything comes back", () => {
  const { game } = only(14, 4);
  game.give(1);
  expect(game.state).toMatchObject({ each: { ones: 2 }, left: { ones: 6 }, phase: "load" });
  game.give(1);
  expect(game.state).toMatchObject({
    phase: "short",
    short: { gave: 2, carts: [2, 2, 2, 0], lacks: 2 },
    each: { ones: 2 },
    left: { ones: 6 },
  });
  // The same doesn't come again, and anything else can be given at once.
  game.give(1);
  expect(game.state.phase).toBe("load");
  game.give(0);
  expect(game.state).toMatchObject({ phase: "why", each: { ones: 3 }, left: { ones: 2 } });
});

test("big crates first, and those that are left are opened", () => {
  const { game } = only(96, 4, true);
  game.give(1);
  expect(game.state).toMatchObject({
    by: "ones",
    each: { tens: 2, ones: 0 },
    left: { tens: 0, ones: 16 },
    opened: 1,
  });
  game.give(1);
  game.give(1);
  expect(game.state.phase).toBe("why");
  expect(totalOf(game.state.each)).toBe(24);
});

test("one shows why before it goes on, and only clean ones lead up", () => {
  const { game, kept } = only(14, 4);
  game.give(1);
  game.give(0);
  const wrong = game.state.counts.findIndex((c) => c.comes !== 14);
  game.explain(wrong);
  expect(game.state.phase).toBe("unsure");
  game.next();
  expect(game.state.phase).toBe("unsure");
  game.explain(game.state.counts.findIndex((c) => c.comes === 14));
  expect(game.state).toMatchObject({ phase: "done", solved: 1 });
  expect(kept()).toMatchObject({ at: 0, run: 0, lately: ["one"] });
  game.next();
  expect(game.state).toMatchObject({ phase: "load", left: { ones: 14 }, solved: 1 });
  expect(shareKeptOf({ at: 99, run: "x", lately: [1, "a"] })).toEqual({ at: 4, run: 0, lately: ["a"] });
});

test("whoever leaves in the middle finds it as it was", () => {
  const { game } = only(14, 4);
  game.give(1);
  game.give(2);
  expect(game.state.phase).toBe("short");
  game.leave();
  expect(game.state).toMatchObject({ phase: "load", each: { ones: 2 }, left: { ones: 6 } });
});
