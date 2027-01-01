import { type MakePlay, nowhere } from "@brainy/world/town/plays";
import garden, { street, takes } from "./garden";
import lab from "./lab";

/** The living garden has two things to learn from: the ladder at the foot of the tower, and the laboratory beside the way. */
export { street, takes };

const make: MakePlay = (o) => {
  // Only the one that one is at speaks. The one that was left says so first, or it would take the words of the other.
  const plays = [garden(o), lab({ ...o, memory: { read: () => null, write: () => {} } })] as const;
  const away = nowhere();
  const here = () => plays.find((p) => p.on) ?? plays[0];
  return {
    get on() {
      return plays.some((p) => p.on);
    },
    get side() {
      return here().side;
    },
    facing: (x, z) => here().facing(x, z),
    step(dt, at, cam, hint) {
      // Whoever is at one of them doesn't see the name of the other one at the side of the picture.
      const busy = plays.some((p) => p.on);
      for (const p of plays) p.step(dt, at, busy && !p.on ? away : cam, hint);
    },
    act: () => here().act(),
    turn: (by) => here().turn?.(by) ?? 0,
    hint: () => here().hint(),
    point: (id) => here().point?.(id),
    tap: (x, y, cam) => here().tap(x, y, cam),
    dispose() {
      for (const p of plays) p.dispose();
    },
  };
};
export default make;
