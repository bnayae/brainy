import { bytes } from "../../street/load";
import type { Sound } from "../../street/sound";
import clips from "./voice.json" with { type: "json" };

export const files = { en: new URL("../../../assets/words/voice-en.mp3", import.meta.url).href };

/** Somebody who says the words of a language. All of them are in one recording, and `voice.json` says where each one is. */
export class Voice {
  readonly #mix: () => Sound["mixer"];
  #file: Promise<ArrayBuffer | null> | null = null;
  #sound: Promise<AudioBuffer | null> | null = null;
  #now: AudioBufferSourceNode | null = null;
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
  /** Says it, and stops what was said before. Without sound nothing happens: the words are written too. */
  async say(language: string, what: string, loud = 1) {
    const mine = ++this.#last;
    this.hush();
    const clip = (clips as unknown as Record<string, Record<string, [number, number]>>)[language]?.[what];
    const mixer = this.#mix();
    if (!clip || !mixer) return;
    const { context } = mixer;
    this.#sound ??= (this.#file ?? Promise.resolve(null)).then((b) =>
      b ? context.decodeAudioData(b.slice(0)).catch(() => null) : null,
    );
    const buffer = await this.#sound;
    if (!buffer || this.#gone || mine !== this.#last) return;
    const now = new AudioBufferSourceNode(context, { buffer });
    now.connect(new GainNode(context, { gain: loud })).connect(mixer.out);
    now.start(0, clip[0], clip[1] - clip[0]);
    this.#now = now;
  }
  hush() {
    try {
      this.#now?.stop();
    } catch {
      // It was over already.
    }
    this.#now = null;
  }
  dispose() {
    this.#gone = true;
    this.hush();
  }
}
