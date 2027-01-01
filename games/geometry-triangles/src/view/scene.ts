import type { Sound, Street } from "@brainy/world/street";
import { cornerOf, largest, type Scene } from "../logic";
import { shapeOf } from "./sizes";

/** The street in 3D, as the place where the game happens. */
export const streetScene = (street: Street, sound: Sound): Scene => ({
  show(task, marks) {
    street.setThings(
      task.things.map((t, i) => {
        const points = shapeOf(t, task.stand, i);
        // The largest angle is marked on all three from the start: it says where to look, and not which one it is.
        // Where a corner is asked for, each of them has another one marked.
        const corner = t.corner === undefined ? largest(points) : cornerOf(points, t.corner);
        return { stand: task.stand, points, corner };
      }),
    );
    void street.goToSpot(task.stand);
    marks.forEach((m, i) => {
      street.mark(i, m);
    });
  },
  mark: (index, mark) => street.mark(index, mark),
  quiet: (on) => sound.quiet(on),
  approach: (index) => street.approach(index),
  explain: (index) => street.explain(index),
  floor: (floor) => street.floor(floor?.words ?? null, floor?.next),
  beckon: () => street.beckon(),
  settle: (settled) => street.settle(settled),
  get chosen() {
    return street.chosen;
  },
  get within() {
    return street.within;
  },
  perform: (index, act) => street.answer(index, act ?? (index % 2 ? "touch" : "send")),
  steer: (x, y) => street.setStick(x, y),
  cheer: () => street.cheer(),
});
