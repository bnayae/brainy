import { choosePower, type PowerName } from "./character";
import { actionOf } from "./powers/actions";

/**
 * What opens round the action button (`change` of `Action` in @brainy/ui): the other powers that can be chosen now. The
 * choice holds for this character in every place, until another one is chosen.
 */
export const changeOf = (
  character: string | undefined,
  power: PowerName | undefined,
  powers: readonly PowerName[] = [],
) => ({
  name: "להחליף אנרגיה",
  others: powers
    .filter((id) => id !== power)
    .map((id) => {
      const { name, drawing } = actionOf(character, id);
      return { id, name: name.he, drawing };
    }),
  onPick: (id: PowerName) => choosePower(character, id),
});
