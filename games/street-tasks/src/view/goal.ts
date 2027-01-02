import type { PlayGoal } from "@brainy/world/town/plays";

/** The one place of a play that has no others: where its street leads to, and what calls there. */
export const onePlace = (goal: PlayGoal, call: (on: boolean) => void) => ({
  goals: [goal],
  calls: (id: string | null) => call(id === goal.id),
});
