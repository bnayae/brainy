import { expect, it } from "vitest";
import { KIN_HINTS, KIN_POINTS, Kin, threesOfKin } from "../logic";
import { kin as street } from "./kin-street";
import { kinWords, nameOf } from "./kin-words";

const task = street.packs[0]?.items[0];
if (!task) throw new Error("There is nobody to compare");

/** Every thing that is said in a whole round, with the part that it belongs to. */
function walk(kin: Kin) {
  const all: { name: string; text: string; help: boolean; two: readonly string[]; near: string }[] = [];
  const say = (help = false) => {
    const { two, three } = kin.state;
    all.push({ ...kinWords(kin), help, two, near: three.near });
  };
  const points = () => {
    for (const id of KIN_POINTS)
      for (let i = 0; i < kin.pages(id); i++) {
        kin.press(id);
        say();
      }
    kin.press(KIN_POINTS[KIN_POINTS.length - 1] as (typeof KIN_POINTS)[number]);
  };
  const hints = () => {
    for (let i = 0; i < KIN_HINTS; i++) {
      kin.hint();
      say(true);
    }
  };
  say();
  points();
  hints();
  kin.guess(0);
  say();
  hints();
  for (const i of [0, 1]) {
    kin.look(i);
    say();
  }
  points();
  kin.on();
  say();
  hints();
  return all;
}

it("says all of it short enough, about everybody", () => {
  const met = new Set<string>();
  const everybody = new Set(threesOfKin(task).flatMap((t) => [t.who, t.near, t.far]));
  const kin = new Kin(task);
  for (let round = 0; round < 250 || (met.size < everybody.size && round < 4000); round++) {
    for (const { name, text, help, two, near } of walk(kin)) {
      expect(`${name} ${text}`).not.toMatch(/undefined|null|NaN|[–—]/);
      expect(name.length, name).toBeLessThanOrEqual(34);
      expect(text.length, text).toBeLessThanOrEqual(50);
      // Help teaches how, and never says who.
      if (help && !name.includes(nameOf(near))) for (const id of two) expect(text).not.toContain(nameOf(id));
    }
    const { three } = kin.state;
    for (const id of [three.who, three.near, three.far]) met.add(id);
    kin.on();
  }
  expect([...everybody].filter((x) => !met.has(x))).toEqual([]);
});

it("says that two are far apart only of the one that is further", () => {
  const kin = new Kin(task);
  let said = 0;
  for (let round = 0; round < 600; round++) {
    kin.guess(0);
    for (const i of [0, 1]) {
      kin.look(i);
      const { three, two } = kin.state;
      if (!/רחוקים/.test(kinWords(kin).text)) continue;
      said++;
      expect(two[i]).toBe(three.far);
    }
    kin.on();
    kin.on();
  }
  expect(said).toBeGreaterThan(0);
});
