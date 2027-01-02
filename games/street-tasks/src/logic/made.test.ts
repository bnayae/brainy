import { expect, test } from "vitest";
import * as apples from "./apples";
import { APPLES, applesTask } from "./apples-item";
import * as berries from "./berries";
import { BERRIES, berriesTask } from "./berries-item";
import { fresh, MADE } from "./draw";
import { nothing } from "./fractions/flow";
import * as fruit from "./fruit";
import { BOX, fruitTask } from "./fruit-item";
import { makeApples, makeBerries, makeFruit } from "./fruit-made";

/** The same every time, and another one for each seed. */
const seeded = (seed: number) => {
  let a = (seed + 1) * 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
};
const MANY = 3000;
const LEVELS = [0, 1, 2, 3, 4];
const all = <T>(make: (level: number, random: () => number) => T) =>
  LEVELS.flatMap((level) => Array.from({ length: MANY }, (_, i) => make(level, seeded(level * 1e5 + i))));

interface Game<R> {
  state: { phase: string; reasons: { all: readonly R[]; right: number } | null };
  choose(i: number): void;
  explain(i: number): void;
}
/** Solves it, and gives the three reasons. */
function solved<R>(g: Game<R>, right: number, id: string) {
  g.choose(right);
  const { reasons, phase } = g.state;
  if (phase !== "why" || !reasons) throw new Error(`${id} isn't solved by what is right`);
  g.explain(reasons.right);
  if (g.state.phase !== "done") throw new Error(`${id} isn't over`);
  return reasons;
}
const once = (t: { level: number }) => ({ kept: { ...nothing, at: t.level }, keep() {}, random: () => 0.4 });

test("every exercise with apples can be solved, has one answer and one reason, and finds room in the box", () => {
  for (const t of all(makeApples)) {
    applesTask.parse(t);
    const offers = new Set(t.offers);
    if (offers.size !== 3 || t.offers.filter((n) => apples.isRight(t, n)).length !== 1)
      throw new Error(`${t.id}: ${t.offers}`);
    const [a, b] = apples.stepsOf(t);
    if (a <= 0 || b <= 0) throw new Error(`${t.id}: ${a}, ${b}`);
    const places = apples.after(t);
    if (places.length !== t.from || places.filter((p) => p === "gone").length !== t.take)
      throw new Error(`${t.id}: an apple is lost`);
    for (const n of t.offers) if (apples.checked(t, n).out > APPLES) throw new Error(t.id);
    const g = new apples.Apples({ tasks: [], make: () => t, ...once(t) });
    const r = solved(g, apples.rightOf(t), t.id);
    const shown = r.all.map(apples.worth).filter((v) => v === apples.shows(t)).length;
    if (new Set(r.all).size !== 3 || shown !== 1) throw new Error(`${t.id}: ${r.all}`);
  }
});
test("every exercise with strawberries can be solved, has one answer and one reason, and finds room in the box", () => {
  for (const t of all(makeBerries)) {
    berriesTask.parse(t);
    if (new Set(t.offers).size !== 3 || t.offers.filter((n) => berries.isRight(t, n)).length !== 1)
      throw new Error(`${t.id}: ${t.offers}`);
    const [a, b] = berries.stepsOf(t);
    if (a <= 0 || b <= 0) throw new Error(`${t.id}: ${a}, ${b}`);
    for (const n of t.offers) {
      const { places, out } = berries.packed(t, n);
      const lie = places.filter((p) => typeof p === "number").length;
      if (lie + out !== berries.sumOf(t) || places.length > BERRIES) throw new Error(`${t.id}: ${n}`);
    }
    if (t.ask === "three") {
      const [x, y, rest] = berries.pairOf(t);
      const same = new Set([x, y, rest]).size === 3;
      if (!same || (t.parts[x] ?? 0) + (t.parts[y] ?? 0) !== 10) throw new Error(`${t.id}: no pair`);
    }
    const g = new berries.Berries({ tasks: [], make: () => t, ...once(t) });
    const r = solved(g, berries.rightOf(t), t.id);
    const shown = r.all.map(berries.worth).filter((v) => v === berries.sumOf(t)).length;
    if (new Set(r.all).size !== 3 || shown !== 1) throw new Error(`${t.id}: ${r.all}`);
  }
});
test("every exercise with boxes of fruit can be solved, has one answer and one reason, and finds room in the box", () => {
  for (const t of all(makeFruit)) {
    fruitTask.parse(t);
    const g = new fruit.Fruit({ tasks: [], make: () => t, ...once(t) });
    const { options } = g;
    const ways = new Set(options.map((o) => JSON.stringify(o)));
    if (ways.size !== 3 || options.filter((o) => fruit.isRight(t, o)).length !== 1)
      throw new Error(`${t.id}: ${[...ways]}`);
    if (t.ask === "pack" || t.ask === "half")
      for (const o of t.offers) {
        const { rows, cols, empty, out } = fruit.packed(t, o);
        const fits = rows <= BOX.rows && cols <= BOX.cols && (t.ask === "half" || empty < cols);
        if (!fits || rows * cols - empty + out !== fruit.fruitsOf(t)) throw new Error(`${t.id}: ${o}`);
      }
    const r = solved(g, fruit.rightOf(t), t.id);
    if (new Set(r.all).size !== 3) throw new Error(`${t.id}: ${r.all}`);
    const worth = r.all.map((x) => fruit.worth(`${x}`));
    if (t.ask !== "half" && new Set(worth.filter((w) => w === worth[r.right])).size !== 1)
      throw new Error(`${t.id}: ${r.all}`);
    if (t.ask !== "half" && worth.filter((w) => w === worth[r.right]).length !== 1)
      throw new Error(`${t.id}: two reasons are as good: ${r.all}`);
  }
});
test("one sees many different ones, the right answer moves, and from the third level on kinds are mixed", () => {
  for (const make of [makeApples, makeBerries, makeFruit])
    for (const level of LEVELS) {
      const these = Array.from({ length: 400 }, (_, i) => make(level, seeded(i)));
      expect(new Set(these.map((t) => t.id)).size, `${make.name} ${level}`).toBeGreaterThan(level ? 20 : 15);
      if (level > 1) expect(new Set(these.map((t) => t.ask)).size).toBeGreaterThan(1);
    }
  const at = Array.from({ length: 300 }, (_, i) => apples.rightOf(makeApples(1, seeded(i))));
  for (const i of [0, 1, 2]) expect(at.filter((x) => x === i).length).toBeGreaterThan(60);
});
test("what was there lately doesn't come again", () => {
  const random = seeded(7);
  const lately: string[] = [];
  for (let i = 0; i < 300; i++) {
    const t = fresh(() => makeApples(1, random), lately);
    expect(lately, t.id).not.toContain(t.id);
    lately.push(t.id);
    lately.splice(0, lately.length - MADE);
  }
});
test("there is always an example of the same kind, and it never says the answer", () => {
  for (let i = 0; i < 400; i++) {
    const level = i % 5;
    const random = seeded(i);
    for (const g of [
      new apples.Apples({ tasks: [], make: makeApples, kept: { ...nothing, at: level }, keep() {}, random }),
      new berries.Berries({
        tasks: [],
        make: makeBerries,
        kept: { ...nothing, at: level },
        keep() {},
        random,
      }),
      new fruit.Fruit({ tasks: [], make: makeFruit, kept: { ...nothing, at: level }, keep() {}, random }),
    ]) {
      const { id, ask } = g.state.task;
      g.example("open");
      expect(g.state.shows, id).toBeTruthy();
      expect(g.state.task.id).not.toBe(id);
      expect(g.state.task.ask, id).toBe(ask);
    }
  }
});
