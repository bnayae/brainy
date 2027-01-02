// @vitest-environment jsdom
import * as T from "three";
import { describe, expect, it } from "vitest";
import type { ByHand } from "./bench";
import type { Craft } from "./craft";
import { Juicer } from "./juicer";
import { Machete } from "./machete";
import { Star } from "./star";

const craft = () =>
  ({
    group: new T.Group(),
    own: <D>(d: D) => d,
    words: () => new T.Mesh(),
  }) as unknown as Craft;
const cam = new T.PerspectiveCamera();
const wait = (it: ByHand, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) it.step(1 / 30, cam, [0, 5]);
};
const makes = [
  ["the juicer", () => new Juicer(craft(), [3, 4], false), ["take", ...Array(4).fill("squeeze")]],
  ["the machete", () => new Machete(craft(), [3, 4], false), ["take", "cut", "again", "bite"]],
  ["the star", () => new Star(craft(), [3, 4], false), ["take", "cut", "share"]],
] as const;

describe.each(makes)("%s", (_, make, steps) => {
  it("does nothing until a fruit may be taken", () => {
    const it = make();
    wait(it, 1);
    expect([it.does, it.took, it.got]).toEqual([null, false, false]);
  });
  it("goes on only by a press, one step after the other", () => {
    const it = make();
    it.start(new T.Vector3(0, 1, 3), 0.4);
    for (const step of steps) {
      wait(it, 2.5);
      expect([it.does, it.waits, it.got]).toEqual([step, true, false]);
      it.press();
      expect(it.waits).toBe(false);
      // Pressed twice in a hurry it is still one step.
      it.press();
    }
    wait(it, 4);
    expect([it.does, it.got, it.over]).toEqual([null, true, true]);
  });
  it("is left as it was by whoever walks on in the middle", () => {
    const it = make();
    it.start(new T.Vector3(0, 1, 3), 0.4);
    it.press();
    wait(it, 2.5);
    it.press();
    it.stop();
    wait(it, 1);
    expect([it.does, it.took, it.got]).toEqual([null, false, false]);
  });
});
