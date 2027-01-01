import { bytes } from "../../street/load";
import type { Sound } from "../../street/sound";
import clips from "./voice.json" with { type: "json" };

export const files = { en: new URL("../../../assets/words/voice-en.mp3", import.meta.url).href };

/** Seconds between two words that one compares. */
const PAUSE = 0.3;

/** Somebody who says the words of a language. All of them are in one recording, and `voice.json` says where each one is. */
export class Voice {
  readonly #mix: () => Sound["mixer"];
  #file: Promise<ArrayBuffer | null> | null = null;
  #sound: Promise<AudioBuffer | null> | null = null;
  #now: AudioBufferSourceNode[] = [];
  #last = 0;
  #gone = false;

  constructor(mix: () => Sound["mixer"]) {
    this.#mix = mix;
  }
  bring(language: string, signal: AbortSignal) {
    const url = (files as Record<string, string | undefined>)[language];
    if (!url) return;
    this.#sound = null;
    this.#file = bytes(url, undefined, signal).catch(() => null);
  }
  /** Says it, or some things with a pause between them, and stops what was said before. Without sound nothing happens: the words are written too. */
  async say(language: string, what: string, loud = 1) {
    const mine = ++this.#last;
    this.hush();
    const all = (clips as unknown as Record<string, Record<string, [number, number]>>)[language];
    const said = what.split(" ").flatMap((w) => (all?.[w] ? [all[w]] : []));
    const mixer = this.#mix();
    if (!said.length || !mixer) return;
    const { context } = mixer;
    this.#sound ??= (this.#file ?? Promise.resolve(null)).then((b) =>
      b ? context.decodeAudioData(b.slice(0)).catch(() => null) : null,
    );
    const buffer = await this.#sound;
    if (!buffer || this.#gone || mine !== this.#last) return;
    let at = context.currentTime;
    for (const [from, to] of said) {
      const now = new AudioBufferSourceNode(context, { buffer });
      now.connect(new GainNode(context, { gain: loud })).connect(mixer.out);
      now.start(at, from, to - from);
      at += to - from + PAUSE;
      this.#now.push(now);
    }
  }
  hush() {
    for (const now of this.#now)
      try {
        now.stop();
      } catch {
        // It was over already.
      }
    this.#now = [];
  }
  dispose() {
    this.#gone = true;
    this.hush();
  }
}
