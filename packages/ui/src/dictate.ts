import { useContext, useEffect, useRef, useState } from "react";
import { type Deaf, VoiceContext, VoiceError } from "./menu/Heard";

/** One listens now: the microphone opens, or is open. `stays`: the sound surely stays on the device. */
export interface Dictating {
  open?: "stays" | "goes";
  /** The phone may be asking for permission, and nobody noticed. */
  slow?: true;
}
/** Why it ended, when one should be told: nothing was heard, or there is no more room. */
export type Ended = Deaf | "full";

const SLOW = 4000;
/** What was there, and what was said after it. */
const join = (before: string, said: string) =>
  !before || /\s$/u.test(before) ? before + said : `${before} ${said}`;

/**
 * Speech that is written into a field. The recognizer listens to one sentence and stops at a pause, so one sentence after
 * another is listened to, until one stops it, is silent, or the field is full. What was said is always seen in the field
 * and can be changed there. Without a voice, `start` isn't there, and neither should the microphone be.
 */
export function useDictation({
  most,
  write,
}: {
  /** How many letters there is room for. */
  most: number;
  /** All that should stand in the field now. */
  write(words: string): void;
}) {
  const voice = useContext(VoiceContext);
  const [now, setNow] = useState<Dictating>();
  const [ended, setEnded] = useState<Ended>();
  const turn = useRef<AbortController>(undefined);
  const out = useRef(write);
  out.current = write;
  /** What is in the field stays as it is. Nothing that comes later changes it. */
  const stop = () => {
    turn.current?.abort();
    turn.current = undefined;
    setNow(undefined);
  };
  const leave = useRef(stop);
  leave.current = stop;
  useEffect(() => {
    // Nobody is listened to while the app isn't on the screen.
    const away = () => document.hidden && leave.current();
    document.addEventListener("visibilitychange", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      turn.current?.abort();
      turn.current = undefined;
    };
  }, []);

  const start = async (from: string) => {
    if (!voice || turn.current) return;
    const mine = new AbortController();
    turn.current = mine;
    setEnded(undefined);
    setNow({});
    const slow = setTimeout(() => mine === turn.current && setNow((n) => n && { ...n, slow: true }), SLOW);
    let all = from;
    let why: Ended | undefined;
    const put = (said: string) => {
      const next = join(all, said);
      out.current(next.slice(0, most));
      return next;
    };
    try {
      while (all.length < most) {
        const [said = ""] = await voice.listen(mine.signal, {
          open(stays) {
            clearTimeout(slow);
            if (mine === turn.current) setNow({ open: stays ? "stays" : "goes" });
          },
          words(said) {
            // A field that is full has nothing more to listen to.
            if (mine === turn.current && put(said).length >= most) mine.abort();
          },
        });
        if (mine !== turn.current) return;
        all = put(said);
        if (mine.signal.aborted) break;
      }
      if (all.length >= most) why = "full";
    } catch (e) {
      if (mine !== turn.current) return;
      why = e instanceof VoiceError ? e.why : "silence";
      // Whoever said something and is silent now has finished.
      if (why === "silence" && all !== from) why = undefined;
    } finally {
      clearTimeout(slow);
    }
    turn.current = undefined;
    setNow(undefined);
    setEnded(why);
  };
  return { now, ended, start: voice && start, stop, forget: () => setEnded(undefined) };
}
