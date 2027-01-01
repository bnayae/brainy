import { bytes } from "../street/load";
import type { Sound } from "../street/sound";
import { more, words } from "./files";

/** The voice is quieter than the steps and the street, so it is raised. */
const LOUD = 2;
/** How long one waits for a sound that was only just allowed, in milliseconds. */
const WAKES = 600;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Who says the words of the mirrors. One word at a time. */
export class Voice {
  readonly #sound: Sound;
  readonly #signal: AbortSignal;
  readonly #files = new Map<string, Promise<ArrayBuffer>>();
  readonly #ready = new Map<string, Promise<AudioBuffer>>();
  #now: AudioBufferSourceNode | null = null;
  #turn = 0;
  /** A word that couldn't be heard, because nothing was touched yet. */
  missed = false;

  constructor(sound: Sound, signal: AbortSignal) {
    this.#sound = sound;
    this.#signal = signal;
  }
  #file(url: string) {
    const file = this.#files.get(url) ?? bytes(url, undefined, this.#signal);
    this.#files.set(url, file);
    // What failed is asked for again the next time.
    file.catch(() => this.#files.delete(url));
    return file;
  }
  /** Brings the words, the slow ones after the others. */
  async load() {
    const all = Object.values(words);
    await Promise.all(all.map((w) => this.#file(w.said)));
    for (const w of all) void this.#file(w.slow).catch(() => {});
  }
  #clip(url: string, context: BaseAudioContext) {
    const old = this.#ready.get(url);
    if (old) return old;
    const clip = this.#file(url).then((b) => context.decodeAudioData(b.slice(0)));
    this.#ready.set(url, clip);
    clip.catch(() => this.#ready.delete(url));
    return clip;
  }
  /** What is heard now, in the time of the device: the sound comes a little after it was sent. */
  get time() {
    const c = this.#sound.mixer?.context;
    return c ? c.currentTime - (c.outputLatency || c.baseLatency || 0) : null;
  }
  /**
   * Says a word, `after` so many seconds and from a place inside of it. Answers when its beginning is, in the time of the
   * device, or null when it isn't heard.
   */
  async say(id: string, { slow = false, after = 0, from = 0 } = {}): Promise<number | null> {
    this.hush();
    const mine = this.#turn;
    const asked = performance.now();
    while (!this.#sound.mixer && this.#sound.on && performance.now() - asked < WAKES) {
      if (!(navigator.userActivation?.hasBeenActive ?? true)) break;
      await wait(40);
      if (mine !== this.#turn) return null;
    }
    const mixer = this.#sound.mixer;
    this.missed = !mixer && this.#sound.on;
    const url = (words[id] ?? more[id])?.[slow ? "slow" : "said"];
    if (!mixer || !url) return null;
    const { context, out } = mixer;
    const at = context.currentTime + after;
    const clip = await this.#clip(url, context).catch(() => null);
    if (!clip || mine !== this.#turn || this.#signal.aborted) return null;
    const source = new AudioBufferSourceNode(context, { buffer: clip });
    source.connect(new GainNode(context, { gain: LOUD })).connect(out);
    const start = Math.max(at, context.currentTime);
    source.start(start, from);
    this.#now = source;
    return start - from;
  }
  hush() {
    this.#turn++;
    this.missed = false;
    try {
      this.#now?.stop();
    } catch {
      // It is over already.
    }
    this.#now = null;
  }
  /** A small round sound when something comes up out of the floor. `down`: when somebody goes into it. */
  pop(down = false) {
    const mixer = this.#sound.mixer;
    if (!mixer) return;
    const { context: c, out } = mixer;
    const t = c.currentTime;
    const long = down ? 0.7 : 0.16;
    const tone = new OscillatorNode(c, { frequency: down ? 520 : 190 });
    tone.frequency.setValueAtTime(down ? 520 : 190, t);
    tone.frequency.exponentialRampToValueAtTime(down ? 120 : 640, t + long);
    const loud = new GainNode(c, { gain: 0.0001 });
    loud.gain.setValueAtTime(0.0001, t);
    loud.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    loud.gain.exponentialRampToValueAtTime(0.0001, t + long + 0.12);
    tone.connect(loud).connect(out);
    tone.start(t);
    tone.stop(t + 0.95);
  }
}
