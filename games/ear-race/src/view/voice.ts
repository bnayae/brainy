import type { Sound } from "@brainy/world/street";
import said from "../assets/voices.json" with { type: "json" };

/** Who calls the words, each in a voice of its own. Made with Kokoro-82M: the spec says how they were chosen. */
const callers = said.who.map((w) => w.character);
/** Everybody but the one who runs. */
export const callersFor = (runs: string) => callers.filter((c) => c !== runs);
const clipsOf = (caller: string) =>
  said.who.find((w) => w.character === caller)?.clips as unknown as Record<string, Clip> | undefined;
/** Whether both words of the pair are clear in that voice. What isn't was left out of the recording. */
export const clear = (caller: string, pair: string) =>
  pair.split("-").every((word) => !!clipsOf(caller)?.[word]);
const url = new URL("../assets/voices.mp3", import.meta.url).href;
/** Where it is in the file, in bytes, and how long it is, in seconds. */
type Clip = [from: number, to: number, seconds: number];

/**
 * Everybody who calls a word in the race. Each word is a recording of its own, and all of them stand one behind the other in
 * one file. Only what is said gets unpacked, because all of it at once would take the room of fifty pictures.
 */
export class Voices {
  readonly #sound: Sound;
  readonly #file: Promise<ArrayBuffer | null>;
  readonly #clips = new Map<Clip, Promise<AudioBuffer | null>>();
  readonly #callers: readonly string[];
  #now: AudioBufferSourceNode | null = null;
  #last = 0;

  constructor(sound: Sound, signal: AbortSignal, callers: readonly string[]) {
    this.#sound = sound;
    this.#callers = callers;
    this.#file = fetch(url, { signal })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
  }
  #clip(who: number, what: string): Clip | undefined {
    const clips = clipsOf(this.#callers[who] ?? "");
    // Where a voice isn't clear when it speaks slowly, it says the word as always.
    return clips?.[what] ?? clips?.[what.replace("slow-", "")];
  }
  #ready(clip: Clip): Promise<AudioBuffer | null> {
    const mixer = this.#sound.mixer;
    if (!mixer) return Promise.resolve(null);
    let it = this.#clips.get(clip);
    if (!it) {
      it = this.#file.then((f) =>
        f ? mixer.context.decodeAudioData(f.slice(clip[0], clip[1])).catch(() => null) : null,
      );
      this.#clips.set(clip, it);
      // The oldest ones are let go.
      for (const old of this.#clips.keys()) if (this.#clips.size > 24) this.#clips.delete(old);
    }
    return it;
  }
  /** Soon these will be said, in that voice. */
  ready(who: number, what: readonly string[]) {
    for (const w of what) {
      const clip = this.#clip(who, w);
      if (clip) void this.#ready(clip);
    }
  }
  /** Says it, and tells how long that is, in seconds, also when there is no sound. */
  say(who: number, what: string): number {
    const clip = this.#clip(who, what);
    const mine = ++this.#last;
    this.hush();
    if (!clip) return 0.8;
    void this.#ready(clip).then((buffer) => {
      const mixer = this.#sound.mixer;
      if (!buffer || !mixer || mine !== this.#last) return;
      const now = new AudioBufferSourceNode(mixer.context, { buffer });
      now.connect(new GainNode(mixer.context, { gain: 1.35 })).connect(mixer.out);
      now.start();
      this.#now = now;
    });
    return clip[2];
  }
  hush() {
    try {
      this.#now?.stop();
    } catch {
      // It was over already.
    }
    this.#now = null;
  }
}
