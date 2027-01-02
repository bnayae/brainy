import { expect, test } from "vitest";
import * as made from "../made";
import { chance } from "../made/seeds";
import type { LightsTask } from "./item";
import { Lights, options, upTo, wants } from "./lights";
import { decimal, lightsIn, percent } from "./written";

const at = (id: string, asked: string[], offers?: string[]): LightsTask => ({
  id,
  level: 0,
  at: "lights",
  does: asked.length > 1 ? "compare" : "light",
  asked,
  ...(offers && { offers }),
});
const begin = (...tasks: LightsTask[]) =>
  new Lights({ tasks, kept: { at: 0, run: 0, lately: [] }, keep() {}, random: () => 0 });
const tile = (n: number) => ({ row: (n - 1) % 10, column: Math.floor((n - 1) / 10) });

test("the same lights, written in three ways", () => {
  for (const [text, n] of [
    ["3/10", 30],
    ["0.3", 30],
    ["0.30", 30],
    ["30%", 30],
    ["0.07", 7],
    ["0.29", 29],
    ["3.0", 300],
    ["1/4", 25],
  ] as const)
    expect(lightsIn(text), text).toBe(n);
  for (let n = 1; n < 100; n++) {
    expect(lightsIn(decimal(n)), decimal(n)).toBe(n);
    expect(lightsIn(percent(n))).toBe(n);
    expect(upTo(tile(n))).toBe(n);
  }
});
test("one lights what is asked, sees what it was instead, and then says how else it is written", () => {
  const g = begin(at("a", ["0.07"], ["7/10", "7/100", "70/100"].slice(0, 2).concat("77/100")));
  g.light(tile(70));
  expect(g.state).toMatchObject({ phase: "off", miss: { lit: 70 }, did: { lit: 70 } });
  g.choose(0);
  expect(g.state.phase).toBe("off");
  g.light(tile(7));
  expect(g.state.phase).toBe("why");
  g.explain(0);
  expect(g.state.phase).toBe("unsure");
  g.explain(1);
  expect(g.state.phase).toBe("done");
});
test("of two numbers one goes to the larger one, and none is lit by walking there", () => {
  const g = begin(at("a", ["0.45", "0.5"]));
  expect(options(g.state.task)).toEqual(["0.45", "=", "0.5"]);
  g.light(tile(45));
  expect(g.state.did.lit).toBe(0);
  g.choose(0);
  expect(g.state.phase).toBe("off");
  expect(g.can(0)).toBe(false);
  g.choose(2);
  const { all = [], right = -1 } = g.state.reasons ?? {};
  expect(all[right]).toBe("45 < 50");
  expect(all).toContain("45 > 5");
});
test("however it falls out, one of three is right, and the others come from a mistake", () => {
  for (let seed = 1; seed <= 30; seed++)
    for (const task of made.fractions(chance(seed), "lights") as LightsTask[]) {
      const [a = 0, b = 0] = wants(task);
      if (task.offers)
        expect(
          task.offers.filter((o) => lightsIn(o) === a),
          task.id,
        ).toHaveLength(1);
      else expect(Math.abs(a - b) === 0 || [a, b].some((n) => n % 10), task.id).toBe(true);
    }
});
