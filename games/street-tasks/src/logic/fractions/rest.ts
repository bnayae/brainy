import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import { type Fraction, fraction, same, simplest } from "./fraction";
import type { RestTask } from "./item";
import { amount, mixed } from "./mixed";
import { type PickRules, type PickState, Picks } from "./picks";

/**
 * A ditch and boards that don't come out even. What is left over is measured in a board and not in a whole, and that is the
 * mistake that one sees here.
 */
export const LEVELS = 5;
/** From this level on one shows it by multiplying, and before that in a picture of a board. */
export const TURNS = 4;
/** The way and the board in parts of one size: so many boards fit, and so many parts are left. */
export function measured({ way, board }: RestTask) {
  const all = (way.n * board.of) / way.of;
  return { all, each: board.n, boards: Math.floor(all / board.n), left: all % board.n };
}
/** How many boards it is: whole ones, and a part of one. */
export function answer(task: RestTask): string {
  const { each, boards, left } = measured(task);
  const { n, of } = simplest(fraction(left, each));
  return mixed(boards * of + n, of);
}
/** What is left, in wholes. That isn't a part of a board. */
export const leftOver = (task: RestTask): Fraction => simplest(fraction(measured(task).left, task.board.of));
/** The board is longer than the way, so that no whole one fits. */
export const longer = (task: RestTask) => measured(task).boards === 0;
/** How much of a board is over in an answer: "2 1/2" is half a board after two. */
export function partIn(text: string): { boards: number; part: Fraction | null } {
  const last = text.split(" ").at(-1) ?? "";
  const [n = "", of = ""] = last.split("/");
  return { boards: Math.floor(amount(text)), part: of ? fraction(Number(n), Number(of)) : null };
}
const say = ({ n, of }: Fraction) => mixed(n, of);

/** So much of a board, or what one multiplies with instead. */
export type Reason = Fraction | string;
const rules: PickRules<RestTask, string, Reason> = {
  levels: LEVELS,
  options: (task) => task.offers,
  right: (task, text) => text === answer(task),
  reasons(task, random) {
    const { way, board, level } = task;
    if (level >= TURNS) {
      const over = (f: Fraction) => `${f.n}/${f.of}`;
      const long = way.of === 1 ? `${way.n}` : over(way);
      const turned = (f: Fraction) => (f.n === 1 ? `${f.of}` : `${f.of}/${f.n}`);
      const right = `${long} × ${turned(board)}`;
      const all = shuffled([right, `${long} × ${over(board)}`, `${turned(way)} × ${over(board)}`], random);
      return { all, right: all.indexOf(right) };
    }
    const { each, left } = measured(task);
    // Both are counted in parts of one size, and that is why the sum is the same.
    if (longer(task)) {
      const right = `${left} : ${each}`;
      const all = shuffled([right, `${each} : ${left}`, `${way.n} : ${each}`], random);
      return { all, right: all.indexOf(right) };
    }
    const right = simplest(fraction(left, each));
    const near = [
      leftOver(task),
      fraction(right.of - right.n, right.of),
      fraction(right.n, right.of + 1),
      fraction(1, right.of + 2),
      fraction(right.n + 1, right.of + 2),
    ].filter((f) => f.n < f.of && !same(f, right));
    const others = near.filter((f, i) => near.findIndex((g) => same(f, g)) === i).slice(0, 2);
    const all = shuffled([right, ...others], random);
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: (task) => (longer(task) ? "longer" : task.way.of === 1 ? "whole" : "part"),
    answer,
    tells: (task) => [answer(task)],
    size: (task) => measured(task).all + task.board.of,
    steps: () => [false, false, false, true, true],
  },
};
export type State = PickState<RestTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Rest extends Picks<RestTask, string, Reason> {
  constructor(o: Options<RestTask>) {
    super(rules, o);
  }
}
export const wayOf = ({ way }: RestTask) => say(way);

/** What one may find out first: to lay whole ones, what the rest is measured in, and how one turns a board over. Or how a long one is cut, and both measured alike. */
export type Clue = "fits" | "left" | "turned" | "cut" | "same";
export const cluesOf = (task: RestTask): readonly Clue[] =>
  longer(task) ? ["cut", "same"] : task.level >= TURNS ? ["fits", "left", "turned"] : ["fits", "left"];
