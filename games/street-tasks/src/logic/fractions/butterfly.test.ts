import { expect, test } from "vitest";
import pack from "../../packs/fractions-butterfly.json";
import { ALL, answer, Butterfly, type Corner, LEVELS, TIES } from "./butterfly";
import { nothing } from "./flow";
import { butterflyTask } from "./item";

const tasks = pack.items.map((t) => butterflyTask.parse(t));
const game = (at = 0) => new Butterfly({ tasks, kept: { ...nothing, at }, keep() {}, random: () => 0.4 });

test("what the butterfly says is what the two are together, on every level", () => {
  for (let level = 0; level < LEVELS; level++)
    expect(tasks.filter((t) => t.level === level).length).toBeGreaterThan(4);
  for (const t of tasks) {
    const { n, of } = answer(t);
    expect(n / of).toBeCloseTo(t.a.n / t.a.of + ((t.does === "add" ? 1 : -1) * t.b.n) / t.b.of);
  }
});
test("the wings and the body can be tied in any order and from any end, and then one says what comes out", () => {
  for (const order of [ALL, [...ALL].reverse()]) {
    const g = game();
    for (const t of order) {
      expect(g.state.phase).toBe("do");
      const [p, q] = TIES[t];
      g.touch(q);
      g.touch(p);
    }
    expect(g.state.phase).toBe("why");
    g.explain(g.state.reasons?.right ?? -1);
    expect(g.state.phase).toBe("done");
  }
});
test("two that don't belong together are a mistake, and what is tied already stays", () => {
  for (const [p, q] of [
    [0, 1],
    [0, 2],
    [1, 3],
  ] as [Corner, Corner][]) {
    const g = game();
    g.touch(0);
    g.touch(3);
    g.touch(p);
    g.touch(q);
    expect(g.state).toMatchObject({
      phase: "off",
      miss: [p, q],
      missed: 1,
      did: { tied: ["first"], held: null },
    });
    g.touch(p);
    expect(g.state).toMatchObject({ phase: "do", did: { held: p } });
    // The same number again lets go of it.
    g.touch(p);
    expect(g.state.did.held).toBeNull();
  }
});
