import { expect, test } from "vitest";
import cells from "../packs/garden-cell.json";
import letters from "../packs/garden-lab.json";
import { CELL_HINTS, Journey } from "./cell";
import { cellTask } from "./cell-item";
import { labTask } from "./lab-item";
import { chance } from "./made/seeds";

const task = cellTask.parse(cells.items[0]);

test("every chromosome that one can choose holds a letter of what it leads to", () => {
  const all = letters.items.map((t) => labTask.parse(t));
  for (const { number, leads } of task.chromosomes)
    expect(all.find((t) => t.id === leads)?.places.map((p) => p.chromosome)).toContain(number);
});

test("every time one goes in there is one for each thing, and the skin has another one", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const way = new Journey(task, chance(seed));
    for (let i = 0; i < 6; i++) {
      const { three } = way;
      expect(three.map((c) => c.leads).sort()).toEqual(["eyes", "hair", "skin"]);
      way.open();
      const skin = (all: typeof three) => all.find((c) => c.leads === "skin")?.number;
      expect(skin(way.three)).not.toBe(skin(three));
    }
  }
});

test("one goes in step by step, and ends at what was chosen", () => {
  const way = new Journey(task);
  const seen = [way.state.depth];
  for (const i of [0, 1, 0]) {
    expect(way.deeper(i)).toBeNull();
    seen.push(way.state.depth);
  }
  expect(seen).toEqual(["cell", "pairs", "opened", "letters"]);
  expect(way.state.chosen).toEqual(way.three[1]);
  expect(way.deeper(0)).toBe(way.three[1]?.leads);
});

test("without a chromosome one doesn't go on, and nothing is read before the letters are there", () => {
  const way = new Journey(task);
  way.reads(0);
  way.deeper(0);
  way.deeper(-1);
  expect(way.state).toMatchObject({ depth: "pairs", chosen: null, read: [] });
});

test("each letter is read once, and the last one is the one that is told", () => {
  const way = new Journey(task);
  for (let i = 0; i < 3; i++) way.deeper(0);
  for (const i of [0, 0, 2, 0]) way.reads(i);
  expect(way.state.read).toEqual(["G", "A"]);
});

test("the help goes round, and a step or a way out closes it", () => {
  const way = new Journey(task);
  for (let i = 0; i <= CELL_HINTS; i++) way.hint();
  expect(way.state.hints).toBe(1);
  way.deeper(0);
  expect(way.state.hints).toBe(0);
  way.hint();
  way.leave();
  expect(way.state.hints).toBe(0);
  way.deeper(0);
  way.open();
  expect(way.state.depth).toBe("cell");
});
