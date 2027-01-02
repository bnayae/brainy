import { expect, test } from "vitest";
import pack from "../../packs/fractions-wall.json";
import { nothing } from "./flow";
import { same } from "./fraction";
import { type WallTask, wallTask } from "./item";
import { answer, factor, LEVELS, pieces, Wall } from "./wall";

const tasks: WallTask[] = pack.items.map((t) => wallTask.parse(t));
const game = (at: number) => new Wall({ tasks, kept: { ...nothing, at }, keep() {}, random: () => 0.3 });

test("there is enough to do on every level, and each is as long as what is given", () => {
  for (let level = 0; level < LEVELS; level++)
    expect(tasks.filter((t) => t.level === level).length).toBeGreaterThan(4);
  for (const t of tasks) {
    expect(same(answer(t), t.from)).toBe(true);
    const good = t.does === "count" ? answer(t).n : factor(t);
    expect(pieces(t, good)).toMatchObject({ now: answer(t), left: { n: 0 } });
  }
});
test("whatever is offered is as long as the given one when it is broken or glued, so only the marks tell", () => {
  for (const t of tasks.filter((t) => t.does !== "count"))
    for (const by of t.offers) {
      const { now, left } = pieces(t, by);
      expect(now.n / now.of + left.n / left.of).toBeCloseTo(t.from.n / t.from.of);
    }
});
test("each wrong one is a mistake, also the first in the row, and then the right one goes on to why", () => {
  for (let level = 0; level < LEVELS; level++) {
    const g = game(level);
    const good = g.options.findIndex(
      (n) =>
        pieces(g.state.task, n).now.of === g.state.task.to &&
        n === (g.state.task.does === "count" ? answer(g.state.task).n : factor(g.state.task)),
    );
    [0, 1, 2]
      .filter((i) => i !== good)
      .forEach((i, k) => {
        g.choose(i);
        expect(g.state).toMatchObject({ phase: "off", missed: k + 1 });
        // It was tried, and isn't offered again.
        expect(g.can(i)).toBe(false);
      });
    g.choose(good);
    expect(g.state.phase).toBe("why");
    expect(g.state.reasons?.all[g.state.reasons.right]?.kind).toBe("both");
  }
});
