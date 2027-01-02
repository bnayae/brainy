import { allHere, bring, isHere } from "../later";
import type { Sound } from "../street/sound";
import { type Explanation, type Line, lineAt } from "./explanation";

/** What it needs of the sound of the place. */
export type Mix = Pick<Sound, "on" | "mixer" | "wake">;
/** How long a sound that was only just woken may take, in milliseconds. */
const WAKES = 500;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * A conversation that one listens to, stops and goes on with. It goes by the clock of the sound, so the words on the
 * screen never run away from the voices. While the sound is off, or when it can't come, the words go on alone.
 */
export class Talk {
  #words: Explanation;
  #file?: string;
  #mix: Mix;
  #sound?: Promise<AudioBuffer | null>;
  #bin = new AbortController();
  #from = 0;
  /** The clock it goes by now, and what it said when it began. */
  #clock: { now(): number; since: number } | null = null;
  #source: AudioBufferSourceNode | null = null;
  /** Only the last press counts. */
  #press = 0;
  #wants = false;

  constructor(words: Explanation, file: string | undefined, mix: Mix) {
    this.#words = words;
    this.#file = file;
    this.#mix = mix;
  }
  /** Somebody wants to hear it, also while it is still on its way. */
  get playing() {
    return this.#wants;
  }
  /** Seconds from its beginning. */
  get at() {
    const c = this.#clock;
    return Math.min(this.#words.seconds, this.#from + (c ? c.now() - c.since : 0));
  }
  get share() {
    return this.at / this.#words.seconds;
  }
  /** What is said now, or null at its beginning and once it is over. */
  get line(): Line | null {
    const { at } = this;
    return (at > 0 && at < this.#words.seconds && lineAt(this.#words.lines, at)) || null;
  }
  async play() {
    const mine = ++this.#press;
    this.#stop();
    if (this.at >= this.#words.seconds) this.#from = 0;
    this.#wants = true;
    this.#mix.wake();
    const sound = this.#mix.on ? await this.#load() : null;
    for (let ms = 0; sound && !this.#mix.mixer && ms < WAKES && mine === this.#press; ms += 50)
      await pause(50);
    if (mine !== this.#press) return;
    const mixer = sound && this.#mix.mixer;
    if (!sound || !mixer) {
      this.#clock = { now: () => performance.now() / 1000, since: performance.now() / 1000 };
      return;
    }
    const { context, out } = mixer;
    const source = new AudioBufferSourceNode(context, { buffer: sound });
    source.connect(out);
    source.start(0, this.#from);
    this.#source = source;
    this.#clock = { now: () => context.currentTime, since: context.currentTime };
  }
  pause() {
    this.#press++;
    this.#stop();
    this.#wants = false;
  }
  /** Has to be asked now and then: whether it has come to its end. Then it is back at its beginning. */
  over(): boolean {
    if (!this.#clock || this.at < this.#words.seconds) return false;
    this.pause();
    this.#from = 0;
    return true;
  }
  dispose() {
    this.pause();
    this.#bin.abort();
    this.#sound = undefined;
  }
  #stop() {
    this.#from = this.at;
    this.#clock = null;
    this.#source?.stop();
    this.#source?.disconnect();
    this.#source = null;
  }
  #load() {
    this.#sound ??= this.#get();
    return this.#sound;
  }
  async #get() {
    try {
      if (!this.#file) return null;
      // In the app they are a part of their own. Without a net it can't come now, and the words go on alone.
      if (!allHere() && !(await isHere("talks"))) await bring("talks");
      const got = await fetch(this.#file, { signal: this.#bin.signal });
      if (!got.ok) throw new Error(`${got.status}`);
      // One channel, and no more in memory than was recorded.
      return await new OfflineAudioContext(1, 1, 44_100).decodeAudioData(await got.arrayBuffer());
    } catch (e) {
      if (!this.#bin.signal.aborted) console.warn("This conversation can't be heard:", e);
      // The next press tries again.
      this.#sound = undefined;
      return null;
    }
  }
}
