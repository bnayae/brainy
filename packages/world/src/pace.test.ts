import { afterEach, expect, test } from "vitest";
import { pacer } from "./pace";

/** What the world did in each of these pictures: the steps, and which of them was drawn. */
const taken = (...pictures: number[]) => {
  const steps = pacer();
  return pictures.map((gone) => {
    const all: [number, boolean][] = [];
    steps(gone, (dt, drawn) => all.push([Number(dt.toFixed(4)), drawn]));
    return all;
  });
};
/** How far the world went on, in seconds, when so many pictures in a second are drawn for three seconds. */
const went = (rate: number) =>
  taken(...Array.from({ length: 3 * rate }, () => 1 / rate))
    .flat()
    .reduce((sum, [dt]) => sum + dt, 0);
const many = (n?: number) => Object.assign(globalThis, { brainySteps: n });
afterEach(() => many());

test("on an ordinary phone a picture is one step", () => {
  expect(taken(0)).toEqual([[[0, true]]]);
  expect(taken(1 / 60, 1 / 30)).toEqual([[[0.0167, true]], [[0.0333, true]]]);
  expect(taken(-1)).toEqual([[[0, true]]]);
});

test("a slow phone keeps to the clock, in short steps, and only the last of them is drawn", () => {
  for (const rate of [60, 30, 20, 15, 10, 8]) expect(went(rate), `${rate} a second`).toBeGreaterThan(2.9);
  expect(taken(0.1, 0.12)[1]).toEqual([
    [0.04, false],
    [0.04, false],
    [0.04, true],
  ]);
  // Slower than that it takes three steps and no more, or the steps themselves would make it slower still.
  expect(taken(0.5, 0.5)[1]).toHaveLength(3);
});

test("whoever runs comes as far in a second on a quick screen as on a slow one", () => {
  /** How the town brings the speed up, and how far that is after a second and after three. */
  const ran = (rate: number, seconds: number) => {
    let [speed, far] = [0, 0];
    for (const [dt] of taken(...Array.from({ length: seconds * rate }, () => 1 / rate)).flat()) {
      speed += (5.4 - speed) * (1 - Math.exp(-dt * 7));
      far += speed * dt;
    }
    return far;
  };
  for (const rate of [20, 30, 90, 120, 144])
    for (const seconds of [1, 3])
      expect(Math.abs(ran(rate, seconds) - ran(60, seconds)), `${rate} a second`).toBeLessThan(0.2);
});

test("one late picture between quick ones doesn't make anything jump", () => {
  const [, late, next] = taken(1 / 60, 0.4, 1 / 60);
  expect(late).toEqual([[0.05, true]]);
  expect(next).toEqual([[0.0167, true]]);
});

test("the browser tests may ask for another number of steps", () => {
  many(1);
  expect(taken(0.1, 0.1)[1]).toEqual([[0.05, true]]);
  many(8);
  const [slow = []] = taken(3);
  expect(slow).toHaveLength(8);
  expect(slow.every(([dt]) => dt === 0.05)).toBe(true);
  expect(slow.filter(([, drawn]) => drawn)).toHaveLength(1);
});
