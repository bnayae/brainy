import { type MakePlay, NIGHTS, nowhere } from "@brainy/world/town/plays";
import { street as streetOf } from "./fractions/street";
import garden, { street, takes } from "./garden";
import lab from "./lab";
import { nightsStation } from "./nights";
import { gardenNights } from "./nights-street";

/**
 * The living garden has three things to learn from: the ladder at the foot of the tower, the laboratory beside the way,
 * and the pots before the circle of life.
 */
/** From here on one has passed the pots. */
const BEFORE = NIGHTS.ground[1] - 1;
const pots = streetOf([nightsStation(gardenNights.packs.flatMap((p) => p.items))]);

export { street, takes };

const make: MakePlay = (o) => {
  // Only the one that one is at speaks. The one that was left says so first, or it would take the words of the other.
  const kept = () => {
    const all = o.memory.read();
    return typeof all === "object" && all ? (all as Record<string, unknown>) : {};
  };
  // Each remembers its own. What was kept before there were pots belongs to the ladder.
  const plays = [
    garden({
      ...o,
      memory: { read: kept, write: (v) => o.memory.write({ ...(v as object), pots: kept().pots }) },
    }),
    lab({ ...o, memory: { read: () => null, write: () => {} } }),
    pots({
      ...o,
      memory: { read: () => kept().pots, write: (v) => o.memory.write({ ...kept(), pots: v }) },
    }),
  ] as const;
  const away = nowhere();
  const here = () => plays.find((p) => p.on) ?? plays[0];
  return {
    get on() {
      return plays.some((p) => p.on);
    },
    get side() {
      return here().side;
    },
    goals: plays.flatMap((p) => p.goals),
    calls(id) {
      for (const p of plays) p.calls(id);
    },
    facing: (x, z) => here().facing(x, z),
    step(dt, at, cam, hint) {
      // Whoever is at one of them doesn't see the name of the other one at the side of the picture.
      const busy = plays.some((p) => p.on);
      // The ladder stands behind the pots, so whoever comes reads one name after the other.
      const behind = at.z > BEFORE;
      plays.forEach((p, i) => {
        p.step(dt, at, (busy && !p.on) || (behind && !i && !p.on) ? away : cam, hint);
      });
    },
    act: () => here().act(),
    turn: (by) => here().turn?.(by) ?? 0,
    hint: () => here().hint(),
    example: (way) => here().example?.(way),
    easier: () => here().easier?.(),
    point: (id) => here().point?.(id),
    hold: (x, y, cam) => here().hold?.(x, y, cam) ?? null,
    tap: (x, y, cam) => here().tap(x, y, cam),
    dispose() {
      for (const p of plays) p.dispose();
    },
  };
};
export default make;
