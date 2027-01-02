// @vitest-environment jsdom
import * as T from "three";
import { describe, expect, it, vi } from "vitest";
import type { Stage } from "../live";
import { Craft } from "./craft";
import { Friend, type Troupe } from "./feat";
import { appleHand, berryHand, FruitHands } from "./hands";
import { Lately, Medley } from "./medley";
import { Monkey } from "./monkey";
import { Puppet } from "./puppet";
import type { ByHand, Does } from "./steps";

// What happens at a stand once it is solved, without a picture of it: what each press does, and that it is another one
// each time.

// There is nothing to write on here.
vi.spyOn(Craft.prototype, "words").mockImplementation(() => new T.Mesh());
const cam = new T.PerspectiveCamera();
const TAKEN = new T.Vector3(1, 0.8, 3.1);
const stage = () =>
  ({
    calm: false,
    scene: { scene: new T.Scene(), glows: [] },
    data: { walk: { boxes: [] } },
  }) as unknown as Stage;
/** Somebody who goes where they are asked to. */
class Somebody implements Troupe {
  at: readonly [number, number] | null = null;
  over() {}
  come(x: number, z: number) {
    this.at = [x, z];
  }
}
type Kind = "apple" | "berry" | "orange" | "melon";
function stand(kind: Kind) {
  const s = stage();
  const me = new Somebody();
  const craft = new Craft(s, 0, 0, 0);
  if (kind === "orange" || kind === "melon") return { me, hand: new FruitHands(s, me).of(kind, craft) };
  const friend = new Friend();
  friend.monkey = new Monkey(craft, false, new Puppet(craft));
  return { me, hand: (kind === "apple" ? appleHand : berryHand)(craft, false, me, friend) };
}
const wait = (hand: ByHand, me: Somebody | null, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) hand.step(1 / 30, cam, me?.at ?? null);
};
/** The one with this name, as it waits for the first press. */
function begun(kind: Kind, feat: string) {
  const { me, hand } = stand(kind);
  hand.many = 6;
  for (let i = 0; i < 9 && hand.feat !== feat; i++) hand.another?.();
  expect(hand.feat).toBe(feat);
  hand.start(TAKEN, 0.4);
  return { me, hand };
}
const feats: [Kind, string, Does[]][] = [
  ["apple", "toss", ["take", "toss"]],
  ["apple", "star", ["take", "twist", "toss"]],
  ["apple", "catch", ["catch"]],
  ["berry", "dip", ["take", "dip"]],
  ["berry", "toss", ["take", "toss"]],
  ["berry", "catch", ["catch"]],
  ["orange", "juice", ["take", "press", "press", "press", "serve"]],
  ["orange", "spin", ["take", "toss"]],
  ["orange", "five", ["five"]],
  ["melon", "cleave", ["take", "split", "give"]],
  ["melon", "five", ["five"]],
];

describe.each(feats)("at the stand with the %s: %s", (kind, feat, steps) => {
  it("does nothing until it is solved", () => {
    const { hand } = stand(kind);
    wait(hand, null, 1);
    expect([hand.does, hand.on, hand.took, hand.got]).toEqual([null, false, false, false]);
  });
  it("goes on only by a press, one step after the other, and then it is over", () => {
    const { me, hand } = begun(kind, feat);
    for (const step of steps) {
      wait(hand, me, 4);
      expect([hand.does, hand.waits, hand.got]).toEqual([step, true, false]);
      hand.press();
      // Pressed twice in a hurry it is still one step.
      hand.press();
      wait(hand, me, 0.05);
      expect(hand.waits).toBe(false);
    }
    wait(hand, me, 8);
    expect([hand.does, hand.got, hand.over, hand.on]).toEqual([null, true, true, false]);
  });
  it("waits for whoever isn't there yet, and is left as it was by whoever walks on", () => {
    const { me, hand } = begun(kind, feat);
    hand.press();
    wait(hand, null, 2);
    expect([hand.does, hand.waits]).toEqual([steps[0], true]);
    wait(hand, me, 0.5);
    expect(hand.waits).toBe(false);
    hand.stop();
    wait(hand, me, 1);
    expect([hand.does, hand.on, hand.took, hand.got]).toEqual([null, false, false, false]);
  });
});

describe("one after the other", () => {
  it("is never the same twice in a row, also from one fruit to the next, and all of them come", () => {
    const s = stage();
    const hands = new FruitHands(s, new Somebody());
    const both = (["orange", "melon"] as const).map((k) => hands.of(k, new Craft(s, 0, 0, 0)));
    const came = Array.from({ length: 20 }, (_, i) => {
      const hand = both[i % 2] as ByHand;
      hand.another?.();
      return hand.feat;
    });
    came.forEach((feat, i) => void expect(feat).not.toBe(came[i - 1]));
    expect([...new Set(came)].sort()).toEqual(["cleave", "five", "juice", "spin"]);
  });
  it("gives nothing back when the monkey took only one", () => {
    const { hand } = stand("apple");
    hand.many = 1;
    const came = Array.from({ length: 8 }, () => {
      hand.another?.();
      return hand.feat;
    });
    expect([...new Set(came)].sort()).toEqual(["star", "toss"]);
  });
  it("begins with the one that was there the longest time ago", () => {
    const of = (feat: string) => ({ feat, stop() {} }) as unknown as ByHand;
    const m = new Medley([of("a"), of("b"), of("c")], new Lately());
    const came = Array.from({ length: 7 }, () => {
      m.another();
      return m.feat;
    });
    expect(came.join("")).toBe("abcabca");
  });
});
