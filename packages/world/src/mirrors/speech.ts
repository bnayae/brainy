import type { Mix, Mouth, PoseName } from "../mouth";
import type { Way } from "./hall";
import type { Moment, Said } from "./said";
import type { Voice } from "./voice";

/** A word that nobody hears begins with closed lips, and goes by slower. A loud one waits a moment for its sound. */
const START = -0.42;
const SOFT = 0.6;
const LEAD = 0.18;
/** After the word, until the mouth has come to rest. */
const AFTER = 0.3;
/** Between two words that a mouth says by itself, and when each of them begins. */
const PAUSE = 3.6;
const FIRST = [1.2, 2.9] as const;
/** How fast the two words go when one compares them, how long they stay where they differ, and a pause. */
const SLOW = 0.42;
const HOLD = 2.2;
const REST = 0.8;
/** So long it takes her to turn so that one sees into her mouth, in seconds. */
const TURN = 0.75;
/** No word at all: the mouth rests. */
const QUIET = -9;

/** What one mirror says, and how its mouth stands. */
export class Speech {
  readonly #voice: Voice;
  #word: Said | null = null;
  /** Where it is in its word, in the seconds of the recording. Null: it says nothing. */
  #at: number | null = null;
  #rate = 1;
  /** It is heard. `since`: the beginning of its sound, in the time of the device. */
  #sound: { since: number | null; waits: boolean } | null = null;
  #wait = 0;
  #cycle = 0;
  /** What one looks at slowly: the seconds of the slow look, and how it goes on. */
  #slow: { s: number; goes: "slow" | "real" | null; since: number | null } | null = null;
  /** The time that went by since it was drawn. */
  owed = 0;
  /** How it is now. */
  now: Moment | null = null;

  #shown: { id: string; t: number; key: string; mix: Mix } | null = null;
  /** From another place in the word it goes over softly. */
  #from: { mix: Mix; much: number } | null = null;
  #turn = { to: 0, from: 0, gone: 1 };
  #light = 0;

  constructor(voice: Voice) {
    this.#voice = voice;
  }
  get word() {
    return this.#word;
  }
  set word(w: Said | null) {
    // The same word may be looked at in another place, and then it is another one.
    if (w?.id === this.#word?.id && w?.key === this.#word?.key) return;
    this.#word = w;
    this.hush();
    this.#wait = Number.NaN;
  }
  get loud() {
    return !!this.#sound;
  }
  /** It says something now, also without a sound. */
  get talks() {
    return this.#at !== null || !!this.#slow?.goes;
  }
  hush() {
    this.#at = null;
    this.#sound = null;
    this.#cycle = 0;
    if (this.#slow) this.#slow.goes = null;
  }
  /** Says its word once, from closed lips to closed lips, and answers whether it is heard. */
  async speak(after = 0): Promise<boolean> {
    if (!this.#word) return false;
    this.#at = -LEAD - after;
    this.#rate = 1;
    const mine = { since: null as number | null, waits: true };
    this.#sound = mine;
    const since = await this.#voice.say(this.#word.id, { after: LEAD + after });
    mine.waits = false;
    mine.since = since;
    return since !== null;
  }

  // ---- Looking slowly

  /** Null: back to the hall. */
  look(s: number | null) {
    this.hush();
    this.#slow = s === null ? null : { s, goes: null, since: null };
    this.#cycle = 0;
  }
  /** Where the slow look is, from 0 to 1, and how it goes on. */
  get slow() {
    const { s = 0, goes = null } = this.#slow ?? {};
    return { s, share: Math.min(1, s / (this.#word?.long ?? 1)), goes };
  }
  /** Goes on from here, slowly or as one speaks. As one speaks it always begins at the beginning. */
  async play(speed: "slow" | "real", s = 0) {
    const [look, word] = [this.#slow, this.#word];
    if (!look || !word) return;
    look.goes = speed;
    look.since = null;
    look.s = speed === "real" ? 0 : s;
    this.#at = speed === "real" ? -LEAD : null;
    const since = await this.#voice.say(
      word.id,
      speed === "real" ? { after: LEAD } : { slow: true, after: 0.02, from: s },
    );
    if (this.#slow === look && look.goes === speed) look.since = since;
  }
  stop() {
    this.#voice.hush();
    if (this.#slow) this.#slow.goes = null;
  }

  /** The next moment. */
  goes(dt: number, way: Way, side: 0 | 1, other: Speech, calm: boolean) {
    const word = this.#word;
    if (!word) return;
    if (Number.isNaN(this.#wait)) this.#wait = FIRST[side];
    this.#cycle += dt;
    if (this.#at !== null) {
      const { since, waits } = this.#sound ?? { since: null, waits: false };
      const now = this.#voice.time;
      // A loud one is always where its sound is, however slow the phone draws.
      if (since !== null && now !== null) this.#at = now - since;
      else if (!waits) this.#at += dt * this.#rate;
      if (this.#at > word.end + AFTER) this.hush();
      return;
    }
    if (way !== "turns" || other.loud || calm) return;
    this.#wait -= dt;
    if (this.#wait > 0) return;
    this.#wait = PAUSE;
    this.#at = START;
    this.#rate = SOFT;
  }
  /** Both mouths say their words together and slowly, and stop where the words differ. */
  #together(word: Said, other: Said, calm: boolean) {
    if (calm) return word.key;
    const before = (Math.max(word.key, other.key) - START) / SLOW;
    const after = Math.max(...[word, other].map((w) => w.end + AFTER - w.key)) / SLOW;
    let t = this.#cycle % (before + HOLD + after + REST);
    if (t < before) return word.key - (before - t) * SLOW;
    if (t < before + HOLD) return word.key;
    t -= before + HOLD;
    return Math.min(word.key + t * SLOW, word.end + AFTER);
  }
  /** What the other mirror says, for when the two are compared. Null: it goes on alone. */
  beside: Said | null = null;

  #moment(dt: number, calm: boolean): number {
    const word = this.#word as Said;
    const look = this.#slow;
    if (!look) {
      if (this.#at !== null) return this.#at;
      return this.beside ? this.#together(word, this.beside, calm) : QUIET;
    }
    const now = this.#voice.time;
    const heard = look.since !== null && now !== null ? now - look.since : null;
    if (look.goes === "real") {
      this.#at = heard ?? (this.#at ?? -LEAD) + dt;
      look.s = Math.max(0, Math.min(word.long, word.slowly(this.#at)));
      if (this.#at <= word.end + 0.2) return this.#at;
      this.#at = null;
      look.goes = null;
      look.s = word.long;
    } else if (look.goes === "slow") {
      look.s = Math.max(0, Math.min(word.long, heard ?? look.s + dt));
      // At the end the mouth rests: the word never runs backwards.
      if (look.s >= word.long - 0.02) {
        look.goes = null;
        look.s = word.long;
      }
    }
    return word.real(look.s);
  }
  /** A finger moves it through the word. */
  drag(share: number) {
    if (!this.#slow || !this.#word) return;
    if (this.#slow.goes) this.stop();
    this.#slow.s = Math.max(0, Math.min(1, share)) * this.#word.long;
  }

  /** Puts the mouth where the word is. Answers whether it has to be drawn again. */
  show(mouth: Mouth, dt: number, glow: number, clear: number, calm: boolean): boolean {
    const word = this.#word as Said;
    const t = this.#moment(dt, calm);
    const now = word.at(t);
    const old = this.#shown;
    // A jump to another place in the word, or another word: it goes over softly.
    if (old && (old.id !== word.id || t < old.t - 0.04 || t > old.t + Math.max(0.25, dt * 2)) && !this.#slow)
      this.#from = { mix: old.mix, much: 0 };
    let { mix } = now;
    if (this.#from) {
      this.#from.much += dt / 0.15;
      if (this.#from.much >= 1) this.#from = null;
      else mix = mixed(this.#from.mix, mix, this.#from.much);
    }
    const key = mix.map(([name, much]) => name + much.toFixed(3)).join();
    const moved = key !== old?.key;
    if (moved) mouth.say(mix, now.flow);
    this.#shown = { id: word.id, t, key, mix };
    this.now = now;
    const turns = this.#turns(mouth, clear, dt);
    const was = this.#light;
    this.#light += (glow - was) * Math.min(1, dt * 6);
    mouth.glow = this.#light;
    const blows = mouth.step(dt, now.blow);
    return moved || turns || blows || (glow > 0 && !calm) || Math.abs(this.#light - was) > 0.002;
  }
  /** She turns a little and her cheek clears. It begins and ends gently. */
  #turns(mouth: Mouth, to: number, dt: number) {
    const turn = this.#turn;
    if (turn.to !== to) this.#turn = { to, from: mouth.shows, gone: 0 };
    if (mouth.shows === to) return false;
    const now = this.#turn;
    now.gone = Math.min(1, now.gone + Math.min(dt, 0.05) / TURN);
    const q = now.gone;
    mouth.shows = q >= 1 ? to : now.from + (to - now.from) * q * q * q * (q * (6 * q - 15) + 10);
    return true;
  }
}
/** From one mix to another. */
function mixed(a: Mix, b: Mix, t: number): Mix {
  const all = new Map<PoseName, number>();
  for (const [name, much] of a) all.set(name, much * (1 - t));
  for (const [name, much] of b) all.set(name, (all.get(name) ?? 0) + much * t);
  return [...all].filter(([, much]) => much > 0.004);
}
