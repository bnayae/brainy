import { LOOSE, type ShareTask, shareTask } from "../share-item";
import { called, range } from "./kit";

/** Crates and carts for all the levels: what comes out even, what leaves some over, and the same with big crates of ten. */
export function shares(): ShareTask[] {
  const all: ShareTask[] = [];
  for (const carts of [2, 3, 4])
    for (const crates of range(4, 99)) {
      const [each, left] = [Math.floor(crates / carts), crates % carts];
      const of = (level: number, tens?: true) => {
        const id = called(tens ? "tens" : left ? "rest" : "ones", [crates, carts], each);
        const task = { id, level, crates, carts, ...(tens && { tens }) };
        // Two and two are four, whether one adds or multiplies, so it shows nothing.
        if (carts + each + left === crates) return;
        // What is too high for a cart, or has no room beside it, can't be drawn.
        if (shareTask.safeParse(task).success) all.push(task);
      };
      if (crates <= LOOSE) {
        if (left) of(2);
        else {
          if (each <= 4) of(0);
          if (each >= 4 && crates > 8) of(1);
        }
      }
      of(left ? 4 : 3, true);
    }
  return all;
}
