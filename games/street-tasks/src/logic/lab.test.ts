import { expect, test } from "vitest";
import pack from "../packs/garden-lab.json";
import { LAB_HINTS, Lab, melanin } from "./lab";
import { labTask } from "./lab-item";

const tasks = pack.items.map((t) => labTask.parse(t));
/** Each time the next of these. */
const often = (...all: number[]) => {
  let i = 0;
  return () => all[i++ % all.length] ?? 0;
};

test("every place has two letters, and is written down somewhere", () => {
  expect(tasks.map((t) => t.id)).toEqual(["eyes", "skin", "hair"]);
  for (const t of tasks) expect(t.sources.length).toBeGreaterThan(0);
  // The places of the skin are far apart.
  const skin = tasks[1]?.places.map((p) => p.chromosome) ?? [];
  expect(new Set(skin).size).toBe(skin.length);
});

test("nothing is chosen at first, and a change before that does nothing", () => {
  const lab = new Lab(tasks);
  lab.swap(0);
  expect(lab.state).toMatchObject({ task: null, letters: [], changes: 0 });
});

test("each time other letters come, and none of them always begins", () => {
  for (const { id, places } of tasks) {
    const seen = places.map(() => new Set<string>());
    const lab = new Lab(tasks);
    for (let i = 0; i < 200; i++) {
      lab.open(id);
      lab.state.letters.forEach((l, k) => void seen[k]?.add(l));
      lab.back();
    }
    for (const [k, all] of seen.entries())
      expect([...all].sort()).toEqual([...(places[k]?.letters ?? [])].sort());
  }
});

test("a change goes there and back, and only that place changes", () => {
  const lab = new Lab(tasks, often(0.1, 0.9));
  lab.open("skin");
  const { letters } = lab.state;
  lab.swap(2);
  expect(lab.state.last).toEqual({ at: 2, from: letters[2], to: lab.state.letters[2] });
  expect(lab.state.letters.filter((l, i) => l !== letters[i])).toHaveLength(1);
  lab.swap(2);
  expect(lab.state.letters).toEqual(letters);
  expect(lab.state.changes).toBe(2);
});

test("every letter with more melanin moves the shade the same way, and never to an end", () => {
  for (const rest of [0, 0.5, 1]) {
    const lab = new Lab(tasks, often(0.1, 0.1, 0.1, 0.1, rest));
    lab.open("skin");
    lab.state.task?.places.forEach((p, i) => {
      if (lab.state.letters[i] === p.more) lab.swap(i);
    });
    let was = melanin(lab.state);
    expect(was).toBeGreaterThanOrEqual(0);
    for (const i of [3, 0, 2, 1]) {
      lab.swap(i);
      const now = melanin(lab.state);
      expect(now - was).toBeCloseTo(0.15);
      was = now;
    }
    expect(was).toBeLessThanOrEqual(1);
  }
});

test("with one place there is all or hardly any", () => {
  const lab = new Lab(tasks);
  lab.open("eyes");
  const one = melanin(lab.state);
  lab.swap(0);
  expect([one, melanin(lab.state)].sort()).toEqual([0, 1]);
});

test("the help goes round, and a change or a way out closes it", () => {
  const lab = new Lab(tasks);
  lab.open("hair");
  for (let i = 0; i < LAB_HINTS; i++) lab.hint();
  expect(lab.state.hints).toBe(LAB_HINTS);
  lab.hint();
  expect(lab.state.hints).toBe(1);
  lab.swap(0);
  expect(lab.state.hints).toBe(0);
  lab.hint();
  lab.leave();
  expect(lab.state.hints).toBe(0);
  expect(lab.state.task?.id).toBe("hair");
});

test("one guesses first, once for one place, and then the letter comes", () => {
  for (const id of ["eyes", "hair"] as const)
    for (const thinks of [true, false]) {
      const lab = new Lab(tasks);
      lab.open(id);
      const before = melanin(lab.state);
      expect(lab.wonders(0)).toBe(true);
      lab.ask(0);
      // Nothing changes before one guessed.
      expect(melanin(lab.state)).toBe(before);
      expect(lab.state.asks?.from).toBe(lab.state.letters[0]);
      lab.guess(thinks);
      expect(lab.state.guessed).toBe(melanin(lab.state) > before === thinks);
      expect(lab.state.asks).toBeNull();
      expect(lab.wonders(0)).toBe(false);
      lab.swap(0);
      expect(lab.state.guessed).toBeNull();
      // Whoever comes back to it in the same visit changes freely.
      lab.back();
      lab.open(id);
      expect(lab.wonders(0)).toBe(false);
    }
});

test("whoever doesn't want to guess goes back, and nothing happened", () => {
  const lab = new Lab(tasks);
  lab.open("eyes");
  const { letters } = lab.state;
  lab.ask(0);
  lab.unask();
  expect(lab.state).toMatchObject({ letters, asks: null, changes: 0, last: null });
  expect(lab.wonders(0)).toBe(true);
  lab.ask(0);
  lab.back();
  expect(lab.state).toMatchObject({ task: null, asks: null });
});

test("at the skin one guesses at two places, and the same letter can do more here and less there", () => {
  // G does more on 15 and less on 5: with A and C there at first, both change to G.
  const lab = new Lab(tasks, often(0.1, 0.1, 0.1, 0.1, 0.5));
  lab.open("skin");
  expect(lab.state.letters).toEqual(["A", "C", "A", "A"]);
  lab.ask(0);
  lab.guess(true);
  expect(lab.state).toMatchObject({ guessed: true, both: false });
  expect(lab.wonders(0)).toBe(false);
  lab.ask(1);
  lab.guess(true);
  expect(lab.state).toMatchObject({ guessed: false, both: true });
  expect(lab.wonders(2)).toBe(false);
  lab.swap(3);
  expect(lab.state).toMatchObject({ guessed: null, both: false });
});
