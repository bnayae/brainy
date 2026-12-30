import type { Sound, Street } from "@brainy/world/street";
import type { Scene } from "../logic";
import { shapeOf } from "./sizes";

/** The street in 3D, as the place where the game happens. */
export const streetScene = (street: Street, sound: Sound): Scene => ({
  show(task, marks) {
    street.setThings(task.things.map((t, i) => ({ stand: task.stand, points: shapeOf(t, task.stand, i) })));
    void street.goToSpot(task.stand);
    marks.forEach((m, i) => {
      street.mark(i, m);
    });
  },
  mark: (index, mark) => street.mark(index, mark),
  quiet: (on) => sound.quiet(on),
  approach: (index) => street.approach(index),
  beckon: () => street.beckon(),
  get chosen() {
    return street.chosen;
  },
  perform: (index, act) => street.answer(index, act ?? (index % 2 ? "touch" : "send")),
  steer: (x, y) => street.setStick(x, y),
  cheer: () => street.cheer(),
});
