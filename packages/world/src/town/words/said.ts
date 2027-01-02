import * as T from "three";
import { Words } from "./spots";

/** Between two lines of a sentence, in heights of its letters. */
const LINE = 1.3;
/** A cut after the end of a sentence is better than one in its middle, by so many letters. */
const STOP = 5;

/** In two lines, when it is longer than `most` letters: near its middle, and best where a sentence ends. */
export function inLines(text: string, most: number): [string] | [string, string] {
  if (text.length <= most) return [text];
  const costs = (at: number) =>
    Math.abs(at - text.length / 2) - (/[.!?]/.test(text[at - 1] ?? "") ? STOP : 0);
  const cuts = [...text.matchAll(/ /g)].map((m) => m.index).sort((a, b) => costs(a) - costs(b));
  const cut = cuts[0];
  return cut === undefined ? [text] : [text.slice(0, cut), text.slice(cut + 1)];
}

/** A sentence over somebody's head, in one line or two. */
export class Said {
  readonly lines: readonly [Words, Words];
  shown = false;
  /** For how long nothing of it is seen, in seconds. */
  gone = 9;
  readonly #size: number;
  #text = "";
  #most = 0;
  #n = 1;

  constructor(size: number) {
    this.#size = size;
    this.lines = [new Words(size), new Words(size)];
  }
  write(text: string, most: number) {
    // Another room for the same sentence, once the phone was turned.
    if (text === this.#text && most === this.#most) return;
    this.#text = text;
    this.#most = most;
    const all = inLines(text, most);
    this.#n = all.length;
    all.forEach((line, i) => {
      this.lines[i]?.write(line);
    });
  }
  /** `at`: what it stands over. `top`: the dots of the page over which nothing of it may come. */
  step(
    dt: number,
    at: T.Vector3,
    cam: T.PerspectiveCamera,
    page: readonly [w: number, h: number],
    calm: boolean,
    top: number,
  ) {
    this.gone = this.shown ? 0 : this.gone + dt;
    const line = (this.#size * LINE * 2) / page[1];
    const on = at.clone().project(cam);
    const low = Math.min(on.y, 1 - (2 * top) / page[1] - (this.#n - 1) * line);
    this.lines.forEach((words, i) => {
      words.shown = this.shown && i < this.#n;
      const mine = new T.Vector3(on.x, low + (this.#n - 1 - i) * line, on.z);
      words.step(dt, mine.unproject(cam), cam, page, calm);
    });
  }
  dispose() {
    for (const line of this.lines) line.dispose();
  }
}
