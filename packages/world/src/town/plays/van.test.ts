// @vitest-environment jsdom
import * as T from "three";
import { expect, it } from "vitest";
import type { Stage } from "../live";
import { Craft } from "./craft";
import { Monkey } from "./monkey";
import { Swing } from "./swing";
import { Van } from "./van";

// The van opens for whoever comes, and the monkey lets itself down from the roof on to its swing.

const made = (calm: boolean) => {
  const stage = { calm, scene: { scene: new T.Scene(), glows: [] }, data: { walk: { boxes: [] } } };
  const craft = new Craft(stage as unknown as Stage, 0, 0, 0);
  const van = new Van(craft, calm, "#2f5f49", []);
  const monkey = new Monkey(craft, calm);
  const swing = new Swing(craft, calm, van, monkey);
  const go = (me: readonly [number, number] | null, seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) {
      van.step(1 / 30, me);
      swing.step(1 / 30, false);
      monkey.step(1 / 30, 0);
    }
  };
  return { van, monkey, go, craft };
};
it("is shut until somebody is near, and its bulbs light once it is open", () => {
  const { van, go } = made(false);
  go([0, 30], 1);
  expect([van.open, van.lit]).toEqual([0, 0]);
  go([0, 9], 0.5);
  expect(van.open).toBeGreaterThan(0);
  expect(van.lit).toBe(0);
  go([0, 9], 2);
  expect([van.open, van.lit]).toEqual([1, 1]);
  go(null, 3);
  expect(van.open).toBe(0);
});
for (const calm of [false, true])
  it(`has the monkey on its roof when it is shut, and lower and further to the front when it is open${calm ? ", also without motion" : ""}`, () => {
    const { monkey, go } = made(calm);
    go(null, 0.5);
    const roof = monkey.group.position.clone();
    expect(monkey.holds).toBeNull();
    go([0, 6], 5);
    const { y, z } = monkey.group.position;
    expect(y).toBeLessThan(roof.y - 0.3);
    expect(z).toBeGreaterThan(roof.z + 0.2);
    expect(monkey.holds).not.toBeNull();
  });
