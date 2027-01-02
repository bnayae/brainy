import type { SoFar } from "@brainy/game-sdk";
import { useEffect, useRef, useState } from "react";
import { useSoFar } from "./went";

const drawn = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const drawings = {
  hint: drawn("M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.500 21h5"),
  steps: drawn("M3 5h18v13H3zM9 21h6M10 8.500v6l5-3z"),
  easier: drawn("M4 6.500h5v5h5v5h6M20 16.500l-3.200-3M20 16.500l-3.200 3"),
  practice: drawn("M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.800 3.500v4.300h-4.300"),
};

/** Whoever isn't getting on for so long, in seconds, is reminded that there is help. */
const LONG = 30;

/** So many times the sign also says in words that there is help, and for so long, in seconds. After that one knows where it is. */
const SAYS = 3;
const READ = 7;
let said = 0;

/** Whether the help is open. The screen holds it, because going back closes it before anything else. */
export function useHelp() {
  const [open, setOpen] = useState(false);
  return { open, set: setOpen };
}

/**
 * The one door to help, in every game at the same place: beside the settings. It is always there, also when explanations
 * are off, and opens a short list of ways. It lights up gently after a mistake, or when nothing moved on for a while, and
 * stays so until it is opened or something else is asked. Where there is nothing to help with it is out of sight, and
 * keeps its place.
 */
export function Help({
  hint,
  steps,
  easier,
  alone,
  about,
  missed,
  so,
  help,
}: {
  /** A small hint, or another one after it. */
  hint?: false | { more: boolean; go(): void };
  /** How it is done, one step after another, in the words of the subject. */
  steps?: false | { name: string; go(): void };
  /** Another one instead, for whoever it is too hard for now. */
  easier?: false | { name: string; go(): void };
  /** In a test one answers alone. It is told, and this leads to a practice. */
  alone?: false | (() => void);
  /** What is asked now. Another one starts from the beginning. */
  about: string | number;
  /** Something went wrong with it. */
  missed: boolean;
  /** How it goes there, for whoever listens. Every game that asks something gives it. */
  so?: SoFar;
  help: ReturnType<typeof useHelp>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const tells = useSoFar(so);
  const [calls, setCalls] = useState(false);
  const ways = [
    hint && {
      name: hint.more ? "עוד רמז" : "רמז קטן",
      drawing: drawings.hint,
      go: hint.go,
      is: "hint" as const,
    },
    steps && { ...steps, drawing: drawings.steps, is: "steps" as const },
    easier && { ...easier, drawing: drawings.easier, is: undefined },
    alone && { name: "לעבור לאימון", drawing: drawings.practice, go: alone, is: undefined },
  ].filter((w) => !!w);
  const none = !ways.length;
  const { open, set } = help;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another question starts the wait again
  useEffect(() => {
    setCalls(missed);
    if (missed || none) return;
    const id = setTimeout(() => setCalls(true), LONG * 1000);
    return () => clearTimeout(id);
  }, [about, missed, none]);
  const [says, setSays] = useState(false);
  useEffect(() => {
    if (!calls || said >= SAYS) return;
    said++;
    setSays(true);
    const id = setTimeout(() => setSays(false), READ * 1000);
    return () => {
      clearTimeout(id);
      setSays(false);
    };
  }, [calls]);
  useEffect(() => {
    if (none) set(false);
  }, [none, set]);
  useEffect(() => {
    if (!open) return;
    setCalls(false);
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) set(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && set(false);
    addEventListener("pointerdown", away);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", key);
    };
  }, [open, set]);
  return (
    <div
      className="b-help"
      ref={box}
      hidden={none}
      data-open={open || undefined}
      data-calls={calls || undefined}
      data-says={says || undefined}
    >
      <button
        type="button"
        className="b-button b-help-sign"
        data-look={open || calls ? undefined : "quiet"}
        aria-label="עזרה"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.700 9.100a3.400 3.400 0 1 1 5.200 2.900c-1.300.8-1.900 1.400-1.900 2.800M12 18.400v.1" />
        </svg>
        {says && !open && <span className="b-help-says">רוצים עזרה?</span>}
      </button>
      {open && (
        <div className="b-help-ways">
          {alone && <p>במבחן עונים לבד. העזרה חוזרת כשמסיימים.</p>}
          {ways.map((w) => (
            <button
              type="button"
              key={w.name}
              onClick={() => {
                set(false);
                if (w.is) tells?.(w.is, so?.at);
                w.go();
              }}
            >
              {w.drawing}
              {w.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** How far an explanation is: a dot for each step, and a long one for the step that is here now. */
export function Steps({ step, of }: { step: number; of: number }) {
  return (
    <p className="b-steps" role="img" aria-label={`צעד ${step + 1} מתוך ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the steps are always the same ones
        <i key={i} data-now={i === step || undefined} />
      ))}
    </p>
  );
}

/** The end of a test at a glance: a sign for each answer, in the order they were given. */
export function Verdicts({ answers }: { answers: boolean[] }) {
  return (
    <p
      className="b-verdicts"
      role="img"
      aria-label={`${answers.filter(Boolean).length} מתוך ${answers.length} נכונות`}
    >
      {answers.map((right, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the answers are always the same ones
        <i key={i} data-right={right || undefined}>
          {right ? "✓" : ""}
        </i>
      ))}
    </p>
  );
}
