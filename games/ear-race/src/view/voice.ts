import type { Sound } from "@brainy/world/street";
import said from "../assets/voices.json" with { type: "json" };

/** Who calls the words, each in a voice of its own. Made with Kokoro-82M: the spec says how they were chosen. */
export const callers = said.who.map((w) => w.character);
const url = new URL("../assets/voices.mp3", import.meta.url).href;
type Clip = [from: number, to: number];

/** Everybody who calls a word in the race. What they say is one recording, and `voices.json` says what is where. */
export class Voices {
  readonly #sound: Sound;
  readonly #file: Promise<ArrayBuffer | null>;
  #buffer: Promise<AudioBuffer | null> | null = null;
  #now: AudioBufferSourceNode | null = null;
  #last = 0;

  constructor(sound: Sound, signal: AbortSignal) {
    this.#sound = sound;
    this.#file = fetch(url, { signal })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
  }
  /** Gets it ready to be played, after the first touch. */
  ready() {
    const mixer = this.#sound.mixer;
    if (!mixer) return Promise.resolve(null);
    this.#buffer ??= this.#file.then((f) => f && mixer.context.decodeAudioData(f.slice(0)).catch(() => null));
    return this.#buffer;
  }
  /** Says it, and tells how long that is, in seconds, also when there is no sound. */
  say(who: number, what: string): number {
    const clips = said.who[who]?.clips as unknown as Record<string, Clip> | undefined;
    const [from = 0, to = from + 0.8] = clips?.[what] ?? [];
    const mine = ++this.#last;
    this.hush();
    void this.ready().then((buffer) => {
      const mixer = this.#sound.mixer;
      if (!buffer || !mixer || mine !== this.#last) return;
      const now = new AudioBufferSourceNode(mixer.context, { buffer });
      now.connect(new GainNode(mixer.context, { gain: 1.35 })).connect(mixer.out);
      now.start(mixer.context.currentTime, from, to - from);
      this.#now = now;
    });
    return to - from;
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
