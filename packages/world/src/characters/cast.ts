import type { Character } from "./list";

type Id = Character["id"];
/** Whom one never takes for a boy, and the one who asks at the stall, where nobody says "she" or "he". */
const GIRLS: readonly Id[] = ["runner", "surfer", "decoder"];
const ASKS: Id = "android";
const HE: Id = "builder";

/**
 * Who of the others is met in the street of words. First whoever asks at the stall, then whoever tells the stories, and
 * then the two who come with her: somebody who is plainly a girl, and the boy. A sentence says "she" or "he" about them.
 */
export function cast(mine: Id): readonly Id[] {
  const girls = GIRLS.filter((g) => g !== mine);
  const asks = mine === ASKS ? (girls.pop() as Id) : ASKS;
  const [tells, second, third] = girls as [Id, Id, Id?];
  return [asks, tells, second, mine === HE ? (third as Id) : HE];
}
