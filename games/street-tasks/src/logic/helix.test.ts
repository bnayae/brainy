import { expect, test } from "vitest";
import { garden } from "..";
import {
  clashOf,
  fitOf,
  GONE,
  HELIX_TOP,
  Helix,
  type HelixTask,
  helixNothing,
  KINDS,
  otherSide,
  sidesOf,
} from "./index";
import { ladders } from "./made";

const tasks = [...(garden.packs[0]?.items ?? []), ...ladders()];
const only = (task: HelixTask) =>
  new Helix({ tasks: [task], kept: helixNothing, keep() {}, random: () => 0.4 });

test("each half closes with one other, and with that one only", () => {
  for (const a of KINDS) expect(KINDS.filter((b) => !clashOf(a, b))).toEqual([fitOf(a)]);
  expect(clashOf("A", "C")).toBe("teeth");
  expect(clashOf("A", "G")).toBe("long");
  expect(clashOf("T", "C")).toBe("short");
});

test("of the three sides one fits, whatever the ladder is", () => {
  for (const task of tasks)
    for (const chance of [0, 0.3, 0.6, 0.99]) {
      const strand = [...task.strand].slice(-GONE) as (typeof KINDS)[number][];
      const sides = sidesOf(strand, () => chance).map((s) => s.join(""));
      expect(new Set(sides).size, task.id).toBe(3);
      const fits = sides.filter((s) => s === strand.map(fitOf).join(""));
      expect(fits).toHaveLength(1);
    }
});

test("every level has enough tasks, and each comes to its end", () => {
  for (let level = 0; level <= HELIX_TOP; level++)
    expect(tasks.filter((t) => t.level === level).length, `${level}`).toBeGreaterThan(3);
  for (const task of tasks) {
    const game = new Helix({ tasks: [task], kept: { ...helixNothing, at: task.level }, keep() {} });
    for (let i = 0; i < 6 && game.state.phase === "fill"; i++)
      game.send(KINDS.indexOf(fitOf(game.state.left[game.state.at] ?? "A")));
    expect(game.state.right.join(), task.id).toBe(otherSide(task.strand).join());
    expect(game.state.phase).toBe(task.ask === "fill" ? "why" : "find");
    // Exactly one of what can be chosen is right.
    const many = task.ask === "fill" ? 3 : 4;
    for (let i = 0; i < many; i++) game.choose(i);
    expect(game.state.phase).toBe("done");
  }
});

test("a half that doesn't close comes down, and isn't offered again for that step", () => {
  const game = only({ id: "x", level: 0, ask: "fill", strand: "GTAC", open: 2 });
  game.send(KINDS.indexOf("C"));
  expect(game.state).toMatchObject({ phase: "off", off: { half: "C", why: "teeth" }, at: 2 });
  game.leave();
  expect(game.state).toMatchObject({ phase: "fill", off: null, tried: [3] });
  game.send(3);
  expect(game.state.phase).toBe("fill");
  game.send(KINDS.indexOf("T"));
  expect(game.state).toMatchObject({ at: 3, tried: [] });
});
