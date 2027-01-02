import type { DoorsTask } from "./doors-item";

/**
 * What one may find out at the sides before one goes through a door: what the name hides, where a side begins, or what makes
 * no difference. None of them says which door it is. Together they are the way to find it (docs/game-patterns.md).
 */
export type Clue =
  | "name"
  | "side"
  | "looks"
  | "corner"
  | "closed"
  | "straight"
  | "many"
  | "triangle"
  | "cut"
  | "turn"
  | "angle";
const CLUES: Readonly<Record<DoorsTask["ask"], readonly Clue[]>> = {
  name: ["name", "side", "looks"],
  sides: ["side", "corner"],
  not: ["closed", "straight", "many"],
  angles: ["triangle", "cut"],
  floor: ["turn", "angle"],
};
export const cluesOf = ({ ask }: DoorsTask) => CLUES[ask];

/** Which of them is open, and which were. Another task begins anew. */
export class Clues {
  #open: Clue | null = null;
  #seen = new Set<Clue>();
  #of = "";

  get open() {
    return this.#open;
  }
  /** Another exercise stands there, or the same one once more. */
  begin(of: string) {
    if (of === this.#of) return;
    this.#of = of;
    this.#open = null;
    this.#seen.clear();
  }
  close() {
    this.#open = null;
  }
  /** Opens one, and closes it when it was open. What doesn't belong to this task does nothing. */
  press(task: DoorsTask, id: string) {
    const clue = cluesOf(task).find((c) => c === id);
    if (!clue) return;
    this.#open = clue === this.#open ? null : clue;
    this.#seen.add(clue);
  }
  /** `missed`: a door was tried and wasn't it. Only then one of them calls: the first that wasn't looked at. */
  all(task: DoorsTask, missed: boolean): { id: Clue; open: boolean; seen: boolean; next: boolean }[] {
    const all = cluesOf(task);
    const next = missed && !this.#open ? all.find((c) => !this.#seen.has(c)) : undefined;
    return all.map((id) => ({
      id,
      open: id === this.#open,
      seen: this.#seen.has(id),
      next: id === next,
    }));
  }
}
