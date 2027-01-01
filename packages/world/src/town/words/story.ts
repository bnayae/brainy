import type { Part, Story } from "./pack";

/** So many ways the story has to go on. */
export const WAYS = 2;
/** The clip of a part. `at`: the thing that leads there, or nothing for the beginning. */
export const clipOf = (story: Story, at: string | null) => `${story.id}-${at ?? "start"}`;

/** And of the question after it. */
export const askOf = (story: Story) => `${story.id}-asked`;

/** One telling of a story: it goes where one chooses, never to the same thing twice, and ends with a question about it. */
export class Telling {
  readonly story: Story;
  readonly #random: () => number;
  /** Where it was, from the first choice on. */
  readonly been: string[] = [];
  /** The end was told, and now one is asked what happened. */
  asks = false;
  ways: readonly string[] = [];

  constructor(story: Story, random: () => number = Math.random) {
    this.story = story;
    this.#random = random;
    this.#open();
  }
  get at(): string | null {
    return this.been.at(-1) ?? null;
  }
  get part(): Part {
    return this.at ? (this.story.parts[this.at] as Part) : this.story.start;
  }
  /** It came to its end. */
  get over() {
    return !this.part.to.length;
  }
  go(to: string) {
    if (!this.ways.includes(to)) return;
    this.been.push(to);
    this.#open();
  }
  ask() {
    const { right, wrong } = this.story.ask;
    this.asks = true;
    this.#lay([right, wrong]);
  }
  #open() {
    const { parts } = this.story;
    // Whoever was everywhere that a part names may go to the others too, and last to the end.
    const others = Object.keys(parts).sort(
      (a, b) => (parts[b]?.to.length ? 1 : 0) - (parts[a]?.to.length ? 1 : 0),
    );
    const all = new Set(this.over ? [] : [...this.part.to, ...others]);
    this.#lay([...all].filter((t) => !this.been.includes(t)).slice(0, WAYS));
  }
  /** Where the good one lies can't be known before. */
  #lay(ways: string[]) {
    this.ways = this.#random() < 0.5 ? ways : ways.reverse();
  }
}
