import type { Stage } from "../live";
import { Catch } from "./catch";
import { Cleave } from "./cleave";
import { Corner } from "./corner";
import { Craft } from "./craft";
import { applesOf } from "./cutouts";
import { Dip } from "./dip";
import type { Friend, Fruit, Troupe } from "./feat";
import { Five } from "./five";
import { apple, berry, blush, melon, orange, seeded, stripes } from "./fruits";
import { Lately, Medley } from "./medley";
import { Spin } from "./spin";
import { Squeeze } from "./squeeze";
import { FRUIT } from "./stands";
import { Star } from "./star";
import type { ByHand } from "./steps";
import { Toss } from "./toss";

// What may happen at each stand once it is solved. Another one each time, also from one stand to the next.

const LATELY = new Lately();
/** One can't see that the monkey gives one of them back when that was all it had. */
const SHARES = 2;
const APPLE: Fruit = {
  shape: apple,
  skin: (craft) => ({ shine: 0.9, map: blush(craft), line: 0.0012 }),
  painted: (craft, most) => applesOf(craft, most),
  wide: 0.2,
};
const BERRY: Fruit = {
  shape: berry,
  skin: (craft) => ({ shine: 0.8, map: seeded(craft), line: 0.0012 }),
  wide: 0.13,
  up: 0.3,
};

/** At the van with the apples. Whoever builds it says who the friend is. */
export const appleHand = (craft: Craft, calm: boolean, troupe: Troupe, friend: Friend): ByHand =>
  new Medley(
    [
      new Toss(craft, calm, troupe, friend, APPLE),
      new Star(craft, calm, troupe, friend, APPLE),
      new Catch(craft, calm, troupe, friend, APPLE),
    ],
    LATELY,
    (feat, many) => feat !== "catch" || many >= SHARES,
  );

/** At the van with the strawberries. */
export const berryHand = (craft: Craft, calm: boolean, troupe: Troupe, friend: Friend): ByHand =>
  new Medley(
    [
      new Dip(craft, calm, troupe, BERRY),
      new Toss(craft, calm, troupe, friend, BERRY),
      new Catch(craft, calm, troupe, friend, BERRY),
    ],
    LATELY,
    (feat, many) => feat === "dip" || many >= SHARES,
  );

/** At the van with the oranges: a corner beside the box, which is the same for the oranges and for the watermelons. */
export class FruitHands {
  readonly corner: Corner;
  readonly #calm: boolean;
  readonly #troupe: Troupe;
  constructor(stage: Stage, troupe: Troupe) {
    this.#calm = stage.calm;
    this.#troupe = troupe;
    const craft = new Craft(stage, ...FRUIT.ground);
    this.corner = new Corner(craft, stage.calm, [
      { shape: orange(10), skin: { shine: 1 }, wide: 0.185 },
      { shape: melon(14), skin: { shine: 0.7, map: stripes(craft) }, wide: 0.32 },
    ]);
  }
  of(kind: "orange" | "melon", craft: Craft): ByHand {
    const all = [craft, this.#calm, this.#troupe, this.corner] as const;
    return kind === "orange"
      ? new Medley([new Squeeze(...all), new Spin(...all), new Five(...all)], LATELY)
      : new Medley([new Cleave(...all), new Five(...all)], LATELY);
  }
}
