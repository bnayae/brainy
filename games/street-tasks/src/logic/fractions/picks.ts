import { Flow, type Options, type Reasons, type Rules, type State } from "./flow";

/** What was chosen of what is offered, and what was chosen before and isn't it. */
export interface Chosen {
  pick: number | null;
  tried: readonly number[];
}
/** What a station is about where one goes to one of a few answers, and sees what comes of it. */
export interface PickRules<Task, Option, Reason> {
  levels: number;
  /** What is offered, always the same for the same task, and one of them is right. */
  options(task: Task): readonly Option[];
  right(task: Task, option: Option): boolean;
  reasons(task: Task, random: () => number): Reasons<Reason>;
  least?(level: number): number;
  about?(task: Task): string | number | undefined;
  /** `tells`: for each step of the example whether one sees what comes out. */
  example: Omit<Rules<Task, Chosen, number, Reason>["example"], "steps"> & {
    steps(task: Task): readonly boolean[];
  };
}
export type PickState<Task, Reason> = State<Task, Chosen, number, Reason>;

/** One goes to an answer and does it. What comes of it is seen in the street, and the others wait. */
export class Picks<Task extends { id: string; level: number }, Option, Reason> extends Flow<
  Task,
  Chosen,
  number,
  Reason
> {
  readonly #rules: PickRules<Task, Option, Reason>;
  constructor(rules: PickRules<Task, Option, Reason>, o: Options<Task>) {
    super(
      {
        levels: rules.levels,
        fresh: () => ({ pick: null, tried: [] }),
        check(task, { pick }) {
          const option = rules.options(task)[pick ?? -1];
          return option !== undefined && rules.right(task, option) ? null : (pick ?? -1);
        },
        reasons: rules.reasons,
        least: rules.least,
        about: rules.about,
        example: {
          ...rules.example,
          steps(task) {
            const pick = rules.options(task).findIndex((option) => rules.right(task, option));
            return rules.example
              .steps(task)
              .map((seen) =>
                seen
                  ? { did: { pick, tried: [] }, phase: "done" as const }
                  : { did: { pick: null, tried: [] } },
              );
          },
        },
      },
      o,
    );
    this.#rules = rules;
  }
  get options() {
    return this.#rules.options(this.state.task);
  }
  /** What was done last, and is seen in the street. */
  get picked(): Option | null {
    return this.options[this.state.did.pick ?? -1] ?? null;
  }
  can(i: number) {
    return this.free && i >= 0 && i < this.options.length && !this.state.did.tried.includes(i);
  }
  choose(i: number) {
    if (!this.can(i)) return;
    this.change({ pick: i, tried: [...this.state.did.tried, i] });
    this.send();
  }
}
