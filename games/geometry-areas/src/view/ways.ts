import { type Way, wayPads, type Yard } from "@brainy/world/yard";
import { comesTo, type GroundOf, type Kind, type Reason } from "../logic";

/** What a way to calculate counts, as a small drawing. The ground with its marks is drawn once for each. */
export type PlanOf = (reason: Reason) => Omit<NonNullable<Way["plan"]>, "marks">;
const known = new WeakMap<Reason, NonNullable<Way["plan"]>>();

/** The circles of the ways, for the world. What a wrong one comes to is written there only after it was chosen. */
export function waysOf(
  { ways, choices }: Pick<GroundOf<Kind>, "ways" | "choices">,
  plan?: PlanOf,
): Way[] | undefined {
  // Only a word or a number stands under the circle, and where there is none the circle is away.
  if (choices) return choices.map((c) => ({ text: c?.text ?? "", wrong: !!c?.wrong }));
  if (!plan) return;
  return ways?.reasons.map((reason, i) => {
    const have = known.get(reason) ?? { ...plan(reason), marks: reason.marks.filter((m) => m !== null) };
    known.set(reason, have);
    const wrong = ways.wrong.includes(i);
    return {
      plan: have,
      wrong,
      text: (wrong ? `${reason.math} = ${comesTo(reason.math)}` : reason.math).replaceAll(" ", "\u2009"),
    };
  });
}
/** The circles that are there now, when one chooses by standing in one of them. */
export const padsOf = ({ ways, choices }: Pick<GroundOf<Kind>, "ways" | "choices">) =>
  choices ? wayPads.filter((_, i) => choices[i]) : ways ? wayPads : null;
/** Which of the ways this circle is, or null. */
export const wayAt = (pad: Yard["at"]) => {
  const i = (wayPads as readonly unknown[]).indexOf(pad);
  return i < 0 ? null : i;
};
