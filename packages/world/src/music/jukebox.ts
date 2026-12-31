import { Bag } from "./bag";
import type { Clip } from "./clip";
import { type Felt, feel } from "./feel";

/** A clip that can be got: what is known of it, and where its sound is. Neither is loaded before its turn comes. */
export interface Track {
  id: string;
  clip: () => Promise<Clip>;
  file: string;
}
/** A clip that is played now. */
export interface Playing {
  readonly clip: Clip;
  /** What is felt at this moment. It goes by the clock of the sound itself, so the band never runs away from it. */
  readonly felt: Felt;
  /** Seconds since it began. */
  readonly time: number;
  readonly over: boolean;
  /** One goes on to the next thing: it plays to its end, quietly, and is in nobody's way. */
  leave(): void;
  stop(): void;
}
/** What comes after what is played now. It is ready once it was loaded. */
interface Next {
  ready?: { clip: Clip; sound: AudioBuffer };
  loading: Promise<void>;
}
const KEY = "brainy.music";
/** How loud a clip is beside the sounds of the game, and how much of it stays when one goes on. */
const LOUD = 0.8;
const QUIET = 0.35;

const remembered = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** Plays a different clip each time. Only the next one is loaded, while there is time for it. */
export class Jukebox {
  #tracks: readonly Track[];
  #bag: Bag;
  #next: Next | null = null;
  #now: Playing | null = null;
  #bin = new AbortController();

  constructor(tracks: readonly Track[], random = Math.random) {
    this.#tracks = tracks;
    this.#bag = new Bag(
      tracks.map((t) => t.id),
      remembered(),
      random,
    );
  }
  /** Whether there is anything to play. */
  get empty() {
    return !this.#tracks.length;
  }

  /** Gets the next clip ready, so that it begins at once. One that can't be loaded makes room for another. */
  async prepare(): Promise<void> {
    if (!this.#next && !this.#bin.signal.aborted) {
      if (this.empty) return;
      const next: Next = { loading: Promise.resolve() };
      this.#next = next;
      next.loading = this.#any().then((ready) => {
        if (ready) next.ready = ready;
        else if (this.#next === next) this.#next = null;
      });
    }
    await this.#next?.loading;
  }
  /** Not all of the music is in the install of the Android app (later.ts). What isn't there yet gives its turn to another. */
  async #any(): Promise<Next["ready"] | null> {
    // The one that is here may be first in one round and last in the next.
    for (let i = 0; i < this.#tracks.length * 2; i++) {
      const id = this.#bag.next();
      const track = this.#tracks.find((t) => t.id === id);
      const got = track && (await this.#load(track));
      if (got !== "absent") return got ?? null;
    }
    return null;
  }
  async #load({ clip, file }: Track): Promise<Next["ready"] | "absent" | null> {
    try {
      const [known, got] = await Promise.all([clip(), fetch(file, { signal: this.#bin.signal })]);
      if (got.status === 404) return "absent";
      if (!got.ok) throw new Error(`${got.status}`);
      // No sound was woken yet, and this needs none.
      const sound = await new OfflineAudioContext(2, 1, 44_100).decodeAudioData(await got.arrayBuffer());
      return { clip: known, sound };
    } catch (e) {
      if (!this.#bin.signal.aborted) console.warn("This clip can't be played:", e);
      return null;
    }
  }

  /**
   * Plays the clip that is ready, `wait` seconds from now. Null when none is there yet: a show doesn't wait for a slow
   * net. The next one is asked for with `prepare`, when there is time for it: not while the show is drawn. Without a mixer the sound is off, and the band still plays, by the usual clock.
   */
  play(mixer: { context: AudioContext; out: AudioNode } | null, wait = 0): Playing | null {
    const next = this.#next;
    this.#now?.stop();
    this.#now = null;
    if (next?.ready) {
      this.#next = null;
      const { clip, sound } = next.ready;
      this.#now = mixer ? sounding(clip, sound, mixer, wait) : silent(clip, wait);
      try {
        localStorage.setItem(KEY, clip.id);
      } catch {
        // Private browsing: what comes first the next time may be the same one.
      }
    }
    return this.#now;
  }

  dispose() {
    this.#bin.abort();
    this.#now?.stop();
    this.#now = null;
    this.#next = null;
  }
}

function sounding(
  clip: Clip,
  buffer: AudioBuffer,
  { context, out }: { context: AudioContext; out: AudioNode },
  wait: number,
): Playing {
  const begin = context.currentTime + wait;
  const gain = new GainNode(context, { gain: LOUD });
  const source = new AudioBufferSourceNode(context, { buffer });
  source.connect(gain).connect(out);
  source.start(begin);
  let over = false;
  source.onended = () => {
    over = true;
    gain.disconnect();
  };
  // What is heard now left a moment ago, and the band goes by what is heard.
  const late = context.outputLatency || context.baseLatency || 0;
  const time = () => context.currentTime - begin - late;
  const down = (to: number, slow: number) => gain.gain.setTargetAtTime(to, context.currentTime, slow);
  return {
    clip,
    get time() {
      return time();
    },
    get felt() {
      return feel(clip, over ? clip.seconds : time());
    },
    get over() {
      return over;
    },
    leave: () => down(LOUD * QUIET, 0.25),
    stop() {
      if (over) return;
      down(0, 0.06);
      source.stop(context.currentTime + 0.4);
    },
  };
}

function silent(clip: Clip, wait: number): Playing {
  const begin = performance.now() + wait * 1000;
  let stopped = false;
  const time = () => (performance.now() - begin) / 1000;
  return {
    clip,
    get time() {
      return time();
    },
    get felt() {
      return feel(clip, stopped ? clip.seconds : time());
    },
    get over() {
      return stopped || time() >= clip.seconds;
    },
    leave() {},
    stop() {
      stopped = true;
    },
  };
}
