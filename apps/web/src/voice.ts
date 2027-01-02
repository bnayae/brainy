import { now as spoken } from "@brainy/language";
import { type Deaf, type Voice, VoiceError } from "@brainy/ui";

/** What a recognizer tells while it listens to one sentence. */
export interface Told {
  /** The microphone is open. `stays`: the sound surely stays on the device. */
  open(stays: boolean): void;
  /** What was said, in a few guesses, the best one first. `last`: nothing comes after it. */
  words(guesses: string[], last: boolean): void;
  end(why?: Deaf): void;
}
/** Starts one turn of listening, and gives the way to drop it. */
export type Ear = (told: Told) => () => void;

/** How long to wait: for the microphone to open, for the first word, and after the last change in the words. */
const OPENS = 20_000;
const SPEAKS = 15_000;
const GOES_ON = 12_000;
/** The recognizer may still be busy with the turn before. */
const AGAIN = 700;

/** Never silent: whatever the recognizer does, a turn ends with words or with a reason. */
export const voiceOf = (ear: Ear): Voice => ({
  listen: (signal, so) =>
    new Promise((resolve, reject) => {
      let drop: (() => void) | undefined;
      let best: string[] = [];
      let opened = false;
      let tried = false;
      let over = false;
      let clock: ReturnType<typeof setTimeout> | undefined;
      const finish = (why: Deaf = "silence") => {
        if (over) return;
        over = true;
        clearTimeout(clock);
        signal.removeEventListener("abort", leave);
        drop?.();
        if (best.length) resolve(best);
        else reject(new VoiceError(why));
      };
      const leave = () => finish();
      const wait = (ms: number, then: () => void) => {
        clearTimeout(clock);
        clock = setTimeout(then, ms);
      };
      const start = () => {
        wait(OPENS, () => finish("busy"));
        let done = false;
        drop = ear({
          open(stays) {
            if (over || done) return;
            opened = true;
            so.open(stays);
            wait(SPEAKS, finish);
          },
          words(guesses, last) {
            const said = [...new Set(guesses.map((g) => g.replace(/\s+/g, " ").trim()))].filter(Boolean);
            if (over || done || !said.length) return;
            opened = true;
            best = said;
            so.words(said[0] as string);
            if (last) finish();
            else wait(GOES_ON, finish);
          },
          end(why) {
            if (over || done) return;
            done = true;
            if (why !== "busy" || opened || tried) return finish(why);
            tried = true;
            wait(AGAIN, start);
          },
        });
      };
      if (signal.aborted) return finish();
      signal.addEventListener("abort", leave);
      start();
    }),
});

/** The part of the browser's own recognition that is used here. TypeScript doesn't know it. */
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
/** The part of the app that listens: apps/android/.../Ears.java. */
export interface Ears {
  ready(): Promise<{ can: boolean }>;
  start(o: { turn: number; language: string }): Promise<unknown>;
  drop(o: { turn: number }): Promise<unknown>;
  addListener(name: "ears", then: (e: EarsEvent) => void): unknown;
}
export type EarsEvent = { turn: number } & (
  | { kind: "open"; stays: boolean }
  | { kind: "words"; words: string[]; last: boolean }
  | { kind: "end"; why?: Deaf }
);
interface Place {
  Capacitor?: { Plugins?: { Ears?: Ears } };
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
}

const reasons: Record<string, Deaf> = {
  "not-allowed": "denied",
  "service-not-allowed": "language",
  "language-not-supported": "language",
  network: "network",
  "no-speech": "silence",
};

export const browserEar =
  (Kind: new () => Recognition): Ear =>
  (told) => {
    const r = new Kind();
    r.lang = spoken.voice;
    r.interimResults = true;
    r.maxAlternatives = 3;
    let why: Deaf | undefined;
    r.onstart = () => told.open(false);
    r.onresult = ({ results }) => {
      const all = Array.from(results);
      const last = all.at(-1);
      if (!last) return;
      const before = all.slice(0, -1).map((x) => x[0]?.transcript ?? "");
      told.words(
        Array.from(last, (g) => [...before, g.transcript].join(" ")),
        last.isFinal,
      );
    };
    r.onerror = ({ error }) => {
      why = reasons[error] ?? "busy";
    };
    r.onend = () => told.end(why);
    try {
      r.start();
    } catch {
      setTimeout(() => told.end("busy"));
    }
    return () => {
      r.onstart = r.onresult = r.onerror = r.onend = null;
      r.abort();
    };
  };

export function appEar(ears: Ears): Ear {
  let turn = 0;
  let now: { turn: number; told: Told } | undefined;
  ears.addListener("ears", (e) => {
    // What is late belongs to a turn that is over.
    if (e.turn !== now?.turn) return;
    if (e.kind === "open") now.told.open(e.stays);
    else if (e.kind === "words") now.told.words(e.words, e.last);
    else now.told.end(e.why);
  });
  return (told) => {
    const mine = ++turn;
    now = { turn: mine, told };
    ears.start({ turn: mine, language: spoken.voice }).catch(() => told.end("busy"));
    return () => {
      if (now?.turn === mine) now = undefined;
      ears.drop({ turn: mine }).catch(() => {});
    };
  };
}

/**
 * How this device hears, or nothing. In the app it is the recognizer of the phone. A browser may send the sound to its
 * maker, so the site for players doesn't listen until the owners settle that (docs/release.md), and only the build of
 * the checks does.
 */
export async function findVoice(place: Place, inBrowser: boolean): Promise<Voice | undefined> {
  const ears = place.Capacitor?.Plugins?.Ears;
  if (ears) {
    const { can } = await ears.ready().catch(() => ({ can: false }));
    return can ? voiceOf(appEar(ears)) : undefined;
  }
  // A web view may have a recognition that never answers.
  const Kind = place.SpeechRecognition ?? place.webkitSpeechRecognition;
  return inBrowser && !place.Capacitor && Kind ? voiceOf(browserEar(Kind)) : undefined;
}
