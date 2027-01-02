import { expect, test } from "vitest";
import { fractions } from "../..";
import {
  barrels,
  boards,
  boats,
  bridge,
  butterfly,
  type flow,
  fountain,
  lanterns,
  lights,
  made,
  mixed,
  mosaic,
  pies,
  rest,
  towers,
  wall,
} from "..";
import { chance } from "../made/seeds";

// What stands in the packs, and everything that is made while one plays.
const all = [...fractions.packs.flatMap((p) => p.items), ...made.fractions(chance(3))];
const kept: flow.Kept = { at: 0, run: 0, lately: [] };
// biome-ignore lint/suspicious/noExplicitAny: each station has tasks of its own kind
const make: Record<string, (tasks: any[]) => flow.Flow<any, any, any, any>> = {
  barrels: (tasks) => new barrels.Barrels({ tasks, kept, keep() {} }),
  boards: (tasks) => new boards.Boards({ tasks, kept, keep() {} }),
  boats: (tasks) => new boats.Boats({ tasks, kept, keep() {} }),
  butterfly: (tasks) => new butterfly.Butterfly({ tasks, kept, keep() {} }),
  lanterns: (tasks) => new lanterns.Lanterns({ tasks, kept, keep() {} }),
  lights: (tasks) => new lights.Lights({ tasks, kept, keep() {} }),
  mixed: (tasks) => new mixed.Mixed({ tasks, kept, keep() {} }),
  mosaic: (tasks) => new mosaic.Mosaic({ tasks, kept, keep() {} }),
  pies: (tasks) => new pies.Pies({ tasks, kept, keep() {} }),
  rest: (tasks) => new rest.Rest({ tasks, kept, keep() {} }),
  towers: (tasks) => new towers.Towers({ tasks, kept, keep() {} }),
  wall: (tasks) => new wall.Wall({ tasks, kept, keep() {} }),
  fountain: (tasks) => new fountain.Fountain({ tasks, kept, keep() {} }),
};
/** Does what is asked for, as somebody who knows it. */
function solve(g: ReturnType<(typeof make)[string]>) {
  if (
    g instanceof barrels.Barrels ||
    g instanceof boards.Boards ||
    g instanceof boats.Boats ||
    g instanceof lanterns.Lanterns ||
    g instanceof mixed.Mixed ||
    g instanceof rest.Rest ||
    g instanceof towers.Towers ||
    g instanceof wall.Wall
  )
    for (let i = 0; i < 3 && g.open; i++) g.choose(i);
  else if (g instanceof butterfly.Butterfly)
    for (const t of butterfly.ALL) for (const c of butterfly.TIES[t]) g.touch(c);
  else if (g instanceof lights.Lights) {
    const n = (lights.wants(g.state.task)[0] ?? 0) - 1;
    g.light({ row: n % 10, column: Math.floor(n / 10) });
    for (let i = 0; i < 3 && g.open; i++) g.choose(i);
  } else if (g instanceof mosaic.Mosaic) {
    const { rows, columns } = mosaic.goal(g.state.task);
    g.light({ row: rows - 1, column: columns - 1 });
  } else if (g instanceof pies.Pies) {
    for (let i = 0; i < g.state.task.n; i++) g.put(Math.floor(i / g.state.task.of));
    g.send();
  } else if (g instanceof fountain.Fountain) {
    const to = fountain.goal(g.state.task);
    for (let i = 0; i < fountain.PARTS; i++) if (i < to !== g.state.did.includes(i)) g.turn(i);
    g.send();
  }
}

test("every task can be solved, and then three reasons that are written in different ways are offered", () => {
  for (const task of all) {
    const begin = make[task.at];
    if (!begin) continue;
    const g = begin([{ ...task, level: 0 }]);
    solve(g);
    expect(g.state.phase, task.id).toBe("why");
    const { all: reasons, right } = g.state.reasons ?? { all: [], right: -1 };
    expect(
      new Set(reasons.map((r: unknown) => JSON.stringify(r))).size,
      `${task.id}: ${JSON.stringify(reasons)}`,
    ).toBe(3);
    g.explain(right);
    expect(g.state.phase, task.id).toBe("done");
  }
});
test("no two tasks have one name, and every station has enough of them on each of its levels", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (const at of new Set(all.map((t) => t.at))) {
    const mine = all.filter((t) => t.at === at);
    for (let level = 0; level <= Math.max(...mine.map((t) => t.level)); level++)
      expect(mine.filter((t) => t.level === level).length, `${at} ${level}`).toBeGreaterThan(4);
  }
});
test("on the bridge one walks the jumps from the 0, and none is skipped", () => {
  const tasks = all.filter((t) => t.at === "bridge");
  const g = new bridge.Bridge({ tasks, kept, keep() {}, random: () => 0 });
  const { ask } = g.state.task;
  g.here(0.01);
  expect(g.state).toMatchObject({ phase: "off", miss: { more: true } });
  g.here(ask.n / ask.of + 0.01);
  expect(g.state.phase).toBe("why");
  g.walk(0.5);
  expect(g.jumps).toBeNull();
  g.walk(0);
  for (let i = 0; i <= 100 && g.state.phase === "why"; i++) g.walk(i / 100);
  expect(g.state.phase).toBe("done");
  expect(g.jumps).toBe(ask.n);
});
