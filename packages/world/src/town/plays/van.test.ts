// @vitest-environment jsdom
import * as T from "three";
import { expect, it } from "vitest";
import type { Stage } from "../live";
import { Craft } from "./craft";
import { STAND } from "./crate";
import { Hangs } from "./hangs";
import { Monkey } from "./monkey";
import { Puppet } from "./puppet";
import { Stall } from "./stall";

// The bulbs of a stand light for whoever comes, and the monkey hangs there by one hand, whatever it does with the other.

const made = (calm: boolean) => {
  const stage = { calm, scene: { scene: new T.Scene(), glows: [] }, data: { walk: { boxes: [] } } };
  const craft = new Craft(stage as unknown as Stage, 0, 0, 0);
  const van = new Stall(craft, calm, "apples");
  const monkey = new Monkey(calm, new Puppet(craft));
  const hangs = new Hangs(craft, calm, monkey);
  const go = (me: readonly [number, number] | null, seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) {
      van.step(1 / 30, me);
      hangs.step(1 / 30, false);
      monkey.step(1 / 30, 0);
    }
  };
  return { van, monkey, go, craft };
};
it("is dark until somebody is near, and its bulbs light one after a moment", () => {
  const { van, go } = made(false);
  go([0, 30], 1);
  expect(van.lit).toBe(0);
  go([0, 9], 2);
  expect(van.lit).toBe(1);
  go(null, 3);
  expect(van.lit).toBe(0);
});
for (const calm of [false, true])
  it(`keeps hold with one hand, and does everything with the other${calm ? ", also without motion" : ""}`, () => {
    const { monkey, go } = made(calm);
    go([0, 6], 2);
    const where = () => monkey.other.multiplyScalar(monkey.group.scale.x).add(monkey.group.position);
    const was = where();
    expect(monkey.hung).toBe(true);
    for (const mood of ["takes", "waits", "eats", "sits"] as const) {
      monkey.do(mood);
      go([0, 6], 2);
      expect(where().distanceTo(was), mood).toBeLessThan(0.15);
      expect(monkey.palm.x, mood).toBeLessThan(0);
    }
  });
it("isn't drawn for whoever looks the other way", () => {
  const { craft } = made(true);
  craft.bounds = STAND;
  const eye = new T.PerspectiveCamera(50, 360 / 780, 0.1, 100);
  const looks = (z: number) => {
    eye.position.set(0, 3, 12);
    eye.lookAt(0, 1, z);
    eye.updateMatrixWorld();
    craft.step(1 / 30, eye);
    return craft.group.visible;
  };
  expect([looks(0), looks(30), looks(0)]).toEqual([true, false, true]);
});
it("swings from one picture to the next, and never jumps", () => {
  const { monkey, go } = made(false);
  go([0, 6], 2);
  let [hand, mouth] = [monkey.palm, monkey.mouth()];
  for (const mood of ["waits", "eats", "takes", "sits"] as const) {
    monkey.do(mood);
    for (let i = 0; i < 45; i++) {
      go([0, 6], 1 / 30);
      const [now, lips] = [monkey.palm, monkey.mouth()];
      expect(now.distanceTo(hand), mood).toBeLessThan(0.16);
      expect(lips.distanceTo(mouth), mood).toBeLessThan(0.05);
      [hand, mouth] = [now, lips];
    }
  }
});
