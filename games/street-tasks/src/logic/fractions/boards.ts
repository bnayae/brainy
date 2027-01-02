import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import type { BoardsTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/** A ditch and boards of one length: to divide is to ask how many of them it takes. So it can be more than one had before. */
export const LEVELS = 4;
/** How many boards it takes. It always comes out whole. */
export const answer = ({ way, board }: BoardsTask) => (way.n * board.of) / (way.of * board.n);
/** So many parts of the size that the boards are cut in are as long as the way. */
export const inBoards = ({ way, board }: BoardsTask) => (way.n * board.of) / way.of;
const say = ({ n, of }: { n: number; of: number }) => (of === 1 ? `${n}` : `${n}/${of}`);
export const wayOf = ({ way }: BoardsTask) => say(way);

/** What one counts with: turned over and multiplied, or one of the ways in which it is often turned wrong. */
export type Reason = string;
const rules: PickRules<BoardsTask, number, Reason> = {
  levels: LEVELS,
  options: (task) => task.offers,
  right: (task, many) => many === answer(task),
  reasons({ way, board }, random) {
    const over = say({ n: board.of, of: board.n });
    // One whole turned over is one whole.
    const turned = `${way.of === way.n ? board.of : say({ n: way.of, of: way.n })} × ${say(board)}`;
    const right = `${say(way)} × ${over}`;
    const all = shuffled([right, `${say(way)} × ${say(board)}`, turned], random);
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: ({ way, board }) => `${way.of === 1 ? "whole" : "part"}-${board.n === 1 ? "one" : "more"}`,
    answer,
    tells: (task) => [answer(task)],
    size: (task) => answer(task) + inBoards(task),
    steps: () => [false, false, false, true, true],
  },
};
export type State = PickState<BoardsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Boards extends Picks<BoardsTask, number, Reason> {
  constructor(o: Options<BoardsTask>) {
    super(rules, o);
  }
}
