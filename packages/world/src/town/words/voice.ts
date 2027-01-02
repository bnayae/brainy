import { bytes } from "../../street/load";
import type { Sound } from "../../street/sound";
import talk from "./talk.json" with { type: "json" };
import clips from "./voice.json" with { type: "json" };
import { voices as waiting } from "./waiting";

export const files = {
  en: new URL("../../../assets/words/voice-en.mp3", import.meta.url).href,
  "en-shelves": new URL("../../../assets/words/voice-en-shelves.mp3", import.meta.url).href,
  "en-first": new URL("../../../assets/words/voice-en-first.mp3", import.meta.url).href,
  "en-food": new URL("../../../assets/words/voice-en-food.mp3", import.meta.url).href,
  "en-animals": new URL("../../../assets/words/voice-en-animals.mp3", import.meta.url).href,
  "en-home": new URL("../../../assets/words/voice-en-home.mp3", import.meta.url).href,
  "en-clothes": new URL("../../../assets/words/voice-en-clothes.mp3", import.meta.url).href,
  "en-school": new URL("../../../assets/words/voice-en-school.mp3", import.meta.url).href,
  "en-city": new URL("../../../assets/words/voice-en-city.mp3", import.meta.url).href,
  "en-nature": new URL("../../../assets/words/voice-en-nature.mp3", import.meta.url).href,
  "en-tools": new URL("../../../assets/words/voice-en-tools.mp3", import.meta.url).href,
  "en-adventure": new URL("../../../assets/words/voice-en-adventure.mp3", import.meta.url).href,
  "en-now": new URL("../../../assets/words/voice-en-now.mp3", import.meta.url).href,
  "en-days": new URL("../../../assets/words/voice-en-days.mp3", import.meta.url).href,
  "en-thrice": new URL("../../../assets/words/voice-en-thrice.mp3", import.meta.url).href,
  "en-thrice-more": new URL("../../../assets/words/voice-en-thrice-more.mp3", import.meta.url).href,
  "en-bell": new URL("../../../assets/words/voice-en-bell.mp3", import.meta.url).href,
  "en-news": new URL("../../../assets/words/voice-en-news.mp3", import.meta.url).href,
  "en-news-more": new URL("../../../assets/words/voice-en-news-more.mp3", import.meta.url).href,
  "en-done": new URL("../../../assets/words/voice-en-done.mp3", import.meta.url).href,
  ...waiting,
  "en-stories": new URL("../../../assets/words/voice-en-stories.mp3", import.meta.url).href,
  "en-talk": new URL("../../../assets/words/voice-en-talk.mp3", import.meta.url).href,
  "en-talk-her": new URL("../../../assets/words/voice-en-talk-her.mp3", import.meta.url).href,
  "en-talk-him": new URL("../../../assets/words/voice-en-talk-him.mp3", import.meta.url).href,
};

const all = { ...clips, ...talk } as unknown as Readonly<
  Record<string, Readonly<Record<string, readonly number[]>> | undefined>
>;
const recordings = (language: string) =>
  Object.keys(all).filter((name) => `${name}-`.startsWith(`${language}-`));
/** In which recording of a language a clip is: what `Hands.more` brings. */
export const recordingOf = (language: string, clip: string): string =>
  recordings(language)
    .find((name) => all[name]?.[clip])
    ?.slice(language.length + 1) ?? "";

/** Seconds between two words that one compares. */
const PAUSE = 0.3;
const READY = 3;

/** Somebody who says the words of a language. `voice.json` says in which recording each one is, and where. */
export class Voice {
  readonly #mix: () => Sound["mixer"];
  /** The recordings that are here, and each of them once it can be played. */
  readonly #files = new Map<string, Promise<ArrayBuffer | null>>();
  readonly #sounds = new Map<string, Promise<AudioBuffer | null>>();
  #now: AudioBufferSourceNode[] = [];
  #last = 0;
  #gone = false;

  readonly #signal: AbortSignal;

  constructor(mix: () => Sound["mixer"], signal: AbortSignal) {
    this.#mix = mix;
    this.#signal = signal;
  }
  /** Brings a recording, if there is one and it isn't here yet. */
  more(name: string) {
    const url = (files as Record<string, string | undefined>)[name];
    if (url && !this.#files.has(name))
      this.#files.set(
        name,
        bytes(url, undefined, this.#signal).catch(() => {
          // It may be asked for again.
          this.#files.delete(name);
          return null;
        }),
      );
  }
  /** Makes a recording ready before something of it is said. */
  async ready(name: string) {
    const mixer = this.#mix();
    if (mixer) await this.#sound(name, mixer.context);
  }
  #sound(name: string, context: BaseAudioContext) {
    const sound =
      this.#sounds.get(name) ??
      (this.#files.get(name) ?? Promise.resolve(null)).then((b) =>
        b ? context.decodeAudioData(b.slice(0)).catch(() => null) : null,
      );
    if (this.#files.has(name)) {
      // A recording is big once it can be played, so only the last ones stay that way.
      this.#sounds.delete(name);
      this.#sounds.set(name, sound);
      for (const old of [...this.#sounds.keys()].slice(0, -READY)) this.#sounds.delete(old);
    }
    return sound;
  }
  /** Says it, or some things with a pause between them, and stops what was said before. Without sound nothing happens: the words are written too. */
  async say(language: string, what: string, loud = 1) {
    const mine = ++this.#last;
    this.hush();
    const one = what.split(" ");
    const names = recordings(language);
    // All of it is in one recording, where there is such a one.
    const from = names.find((name) => one.every((w) => all[name]?.[w]));
    const said = one.flatMap((w) => {
      const name = from ?? names.find((n) => all[n]?.[w]);
      return name ? [{ name, clip: all[name]?.[w] as readonly number[] }] : [];
    });
    const mixer = this.#mix();
    if (!said.length || !mixer) return;
    const { context } = mixer;
    const buffers = new Map(
      await Promise.all(
        [...new Set(said.map((s) => s.name))].map(
          async (name) => [name, await this.#sound(name, context)] as const,
        ),
      ),
    );
    if (this.#gone || mine !== this.#last) return;
    let at = context.currentTime;
    for (const { name, clip } of said) {
      const buffer = buffers.get(name);
      if (!buffer) continue;
      for (let i = 0; i + 1 < clip.length; i += 2) {
        const [a = 0, b = 0] = [clip[i], clip[i + 1]];
        const now = new AudioBufferSourceNode(context, { buffer });
        now.connect(new GainNode(context, { gain: loud })).connect(mixer.out);
        now.start(at, a, b - a);
        at += b - a + PAUSE;
        this.#now.push(now);
      }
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
