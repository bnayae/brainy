import type { Hall, Said } from "@brainy/world/mirrors";
import type { Point, Word } from "../../logic";
import { saidOf } from "../scene";

type Moment = ReturnType<Said["at"]>;
/** How long a mouth takes from where one word was left to where another one is, in milliseconds. */
const OVER = 280;

/**
 * Words that one mouth says one after another. Whichever word comes, and wherever it was left, the mouth goes over to it
 * softly and never jumps.
 */
export class Soft {
  readonly #said = new Map<Word, Said>();
  #last: Moment | null = null;
  #from: { mix: Moment["mix"]; since: number } | null = null;

  /** The mouth is going to be somewhere else now. */
  over() {
    if (this.#last) this.#from = { mix: this.#last.mix, since: performance.now() };
  }
  of(w: Word): Said {
    const old = this.#said.get(w);
    if (old) return old;
    const said = saidOf(w);
    const soft: Said = { ...said, at: (t) => this.#soften(said.at(t)) };
    this.#said.set(w, soft);
    return soft;
  }
  #soften(now: Moment): Moment {
    this.#last = now;
    const from = this.#from;
    if (!from) return now;
    const q = Math.min(1, (performance.now() - from.since) / OVER);
    if (q >= 1) {
      this.#from = null;
      return now;
    }
    const much = q * q * (3 - 2 * q);
    const mix = new Map(from.mix.map(([name, k]) => [name, k * (1 - much)] as const));
    for (const [name, k] of now.mix) mix.set(name, (mix.get(name) ?? 0) + k * much);
    this.#last = { ...now, mix: [...mix].filter(([, k]) => k > 0.004) };
    return this.#last;
  }
}

/** The mouth that this page shows. It is made and drawn by the hall, and lent to the page while it is open. */
export interface LiveMouth {
  /** What goes through a word: with the voice, slowly, or with a finger. */
  readonly speech: Hall["speech"][0];
  /** The round glass that the mouth is seen in, on the page. */
  readonly glass: HTMLElement;
  /** Another word is in this mouth now. */
  say(word: Said): void;
  /** Comes near, or goes back to where it was. */
  near(on: boolean): void;
  /** The back of the tongue, as a line from the middle of the glass: how it is now, or that of a word where it differs. */
  tongue(of?: Said): string;
  /** Where the lips are on the glass, from its middle, and where the throat hums. */
  readonly lips: readonly Point[];
  readonly throat: Point;
  /** What these words need is worked out now, a little at a time. */
  ready(words: readonly Word[]): void;
}
/** The left mirror of the hall. */
export const mouthOf = (hall: Hall, glass: HTMLElement): LiveMouth => ({
  speech: hall.speech[0],
  glass,
  say: (word) => hall.say(word, hall.speech[1].word ?? word),
  near: (on) => {
    hall.near = on ? 0 : null;
  },
  tongue: (of) => hall.tongue(0, of),
  get lips() {
    return hall.lips(0);
  },
  get throat() {
    return hall.spotOf(0, "throat");
  },
  ready: (words) => {
    const forms = new Set(words.flatMap((w) => w.keys.map(([, form]) => form)));
    void hall.ready([...forms] as Parameters<Hall["ready"]>[0]);
  },
});

/** The points that a line goes through: the first one, and then the end of every curve. */
export function pointsOf(line: string): Point[] {
  const all = line.split(/[MC]/).filter(Boolean);
  return all.map((part) => {
    const n = part.split(",").map(Number);
    return [n.at(-2) ?? 0, n.at(-1) ?? 0] as const;
  });
}
