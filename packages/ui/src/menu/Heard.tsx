import { choicesOf, type MenuHit, type MenuTopic, meantBy } from "@brainy/game-sdk";
import { createContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Drawing } from "./drawings";

/** Why nothing was heard. */
export type Deaf = "denied" | "busy" | "network" | "silence" | "language";
export class VoiceError extends Error {
  readonly why: Deaf;
  constructor(why: Deaf) {
    super(why);
    this.why = why;
  }
}
/** What one is told while it listens. */
export interface Listening {
  /** The microphone is open. `stays`: the sound surely stays on the device. */
  open(stays: boolean): void;
  /** The words so far. */
  words(said: string): void;
}
/** How the menu hears. The app gives it once, and without it there is no microphone in the menu. */
export interface Voice {
  /** Listens to one sentence and gives its words: a few guesses, the best one first. Rejects with a `VoiceError`. */
  listen(signal: AbortSignal, so: Listening): Promise<string[]>;
  /** For a sentence that the search isn't sure about: which of these choices was meant, by its number, or null. */
  choose?(said: string, choices: string[], signal: AbortSignal): Promise<number | null>;
}
export const VoiceContext = createContext<Voice | undefined>(undefined);

/** What is told when nothing was heard, in the menu and in every other place that listens. */
export const reasons: Record<Deaf, string> = {
  denied: "אין רשות למיקרופון. אפשר לתת אותה בהגדרות הטלפון, או להקליד.",
  busy: "המיקרופון תפוס. אם יש שיחה, מסיימים אותה ומנסים שוב.",
  network: "אין חיבור לזיהוי הדיבור. אפשר לנסות שוב, או להקליד.",
  silence: "לא שמעתי כלום. אפשר לנסות שוב, או להקליד.",
  language: "הטלפון הזה לא מזהה דיבור בעברית. אפשר להקליד.",
};

/** What is told while one listens: the same words in every place. */
export const listening = {
  opens: "פותחים את המיקרופון",
  slow: "אם הטלפון שואל על המיקרופון, צריך לאשר",
  open: "מקשיבים, אפשר לדבר",
  stays: "הקול נשאר בטלפון.",
  goes: "הדיבור הופך לטקסט בשירות של הטלפון, שיכול לשלוח את הקול לשרת שלו.",
};

/** Waiting this long says yes, but never to something that is lost with it. */
const YES_AFTER = 4000;
/** The V and the X come where another button was, and a second tap on that one isn't an answer. */
const TOO_SOON = 350;
/** The phone may be asking for permission, and nobody noticed. */
const SLOW = 4000;

/** What was meant, from the words alone. Whatever `choose` says, only a choice that the menu has comes out. */
export async function understand(
  topics: MenuTopic[],
  guesses: string[],
  voice: Voice,
  signal: AbortSignal,
): Promise<MenuHit | null> {
  for (const guess of guesses) {
    const sure = meantBy(topics, guess);
    if (sure) return sure;
  }
  const said = guesses[0]?.trim();
  if (!said || !voice.choose) return null;
  const all = choicesOf(topics);
  const names = all.map((c) => [c.topic.name, c.within?.name, c.item.name].filter(Boolean).join(": "));
  try {
    const at = await voice.choose(said, names, signal);
    const hit = at === null ? undefined : all[at];
    return hit ? { ...hit, score: 1 } : null;
  } catch {
    return null;
  }
}

type State =
  /** `hit`: what the words so far mean, so that one who sees that it is right doesn't have to wait. */
  | { step: "listen"; open?: "stays" | "goes"; slow?: true; said?: string; hit?: MenuHit | null }
  | { step: "think"; said: string }
  | { step: "ask"; said: string; hit: MenuHit }
  | { step: "lost"; said: string; why?: Deaf };

const keyOf = (hit?: MenuHit | null) => hit && `${hit.topic.id}/${hit.within?.id ?? ""}/${hit.item.id}`;

/** Listens, shows what was understood, and does it only after a V, or after a moment in which nobody pressed the X. */
export function Heard({
  topics,
  voice,
  onYes,
  onType,
  onClose,
}: {
  topics: MenuTopic[];
  voice: Voice;
  onYes(hit: MenuHit): void;
  /** What was heard goes to the search, to be fixed there. */
  onType(said: string): void;
  onClose(): void;
}) {
  const [state, setState] = useState<State>({ step: "listen" });
  const [turn, setTurn] = useState(0);
  const now = useRef({ topics, voice });
  now.current = { topics, voice };
  // biome-ignore lint/correctness/useExhaustiveDependencies: every turn listens once.
  useEffect(() => {
    const stop = new AbortController();
    const go = (next: (s: State) => State) => !stop.signal.aborted && setState(next);
    /** Only while it still listens: what comes late changes nothing. */
    const more = (add: Partial<State>) => go((s) => (s.step === "listen" ? ({ ...s, ...add } as State) : s));
    setState({ step: "listen" });
    const slow = setTimeout(() => more({ slow: true }), SLOW);
    now.current.voice
      .listen(stop.signal, {
        open: (stays) => more({ open: stays ? "stays" : "goes" }),
        words: (said) => more({ said, hit: meantBy(now.current.topics, said) }),
      })
      .then(async (guesses) => {
        const said = guesses[0] ?? "";
        go(() => ({ step: "think", said }));
        const hit = await understand(now.current.topics, guesses, now.current.voice, stop.signal);
        go(() => (hit ? { step: "ask", said, hit } : { step: "lost", said }));
      })
      .catch((e) => go(() => ({ step: "lost", said: "", why: e instanceof VoiceError ? e.why : "silence" })))
      .finally(() => clearTimeout(slow));
    return () => {
      clearTimeout(slow);
      stop.abort();
    };
  }, [turn]);

  const hit = "hit" in state ? state.hit : null;
  const waits = state.step === "ask" && !state.hit.item.loses;
  const key = keyOf(hit);
  const yes = useRef(onYes);
  yes.current = onYes;
  const since = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another choice under the V is another question.
  useLayoutEffect(() => {
    since.current = Date.now();
  }, [key]);
  const answer = (then: () => void) => () => {
    if (Date.now() - since.current >= TOO_SOON) then();
  };
  const sure = state.step === "ask" ? state.hit : null;
  useEffect(() => {
    if (!sure || !waits) return;
    const id = setTimeout(() => yes.current(sure), YES_AFTER);
    return () => clearTimeout(id);
  }, [sure, waits]);

  const said = "said" in state ? state.said : "";
  const status =
    state.step === "listen"
      ? said
        ? `“${said}”`
        : state.open
          ? listening.open
          : state.slow
            ? listening.slow
            : listening.opens
      : state.step === "think"
        ? "רגע, מחפשים"
        : said && `“${said}”`;
  return (
    // biome-ignore lint/a11y/useSemanticElements: what is said here changes while one listens.
    <div
      className="b-hang b-heard"
      role="group"
      aria-label="חיפוש בקול"
      data-topic="find"
      data-step={state.step}
    >
      <h2>
        {hit
          ? "הבנתי"
          : state.step === "lost"
            ? said
              ? "לא הבנתי"
              : "לא שמעתי"
            : said
              ? "שומעים"
              : "חיפוש בקול"}
        <small role="status">{status}</small>
      </h2>
      <ul>
        {hit && (
          <li>
            <p className="b-slat" aria-live="assertive">
              <span>
                {hit.item.name}
                <small>{[hit.topic.name, hit.within?.name].filter(Boolean).join(", ")}</small>
                {hit.item.loses && <small>{hit.item.loses} יתחיל מחדש</small>}
              </span>
            </p>
          </li>
        )}
        <li className="b-heard-say">
          {hit ? (
            <>
              <button
                type="button"
                className="b-slat b-yes"
                aria-label="כן, לבצע"
                onClick={answer(() => onYes(hit))}
              >
                <Drawing of="yes" />
                {waits && <i className="b-heard-time" aria-hidden="true" />}
              </button>
              <button
                type="button"
                className="b-slat"
                aria-label="לא, להקשיב שוב"
                onClick={answer(() => setTurn(turn + 1))}
              >
                <Drawing of="clear" />
              </button>
            </>
          ) : state.step === "lost" ? (
            <>
              {state.why !== "language" && (
                <button type="button" className="b-slat" onClick={() => setTurn(turn + 1)}>
                  שוב
                </button>
              )}
              <button type="button" className="b-slat" onClick={() => onType(state.said)}>
                להקליד
              </button>
            </>
          ) : (
            <button type="button" className="b-slat" onClick={onClose}>
              ביטול
            </button>
          )}
        </li>
        {state.step === "lost" && state.why && <li className="b-hang-note">{reasons[state.why]}</li>}
        {state.step === "listen" && state.open && !hit && (
          <li className="b-hang-note">{listening[state.open]}</li>
        )}
      </ul>
    </div>
  );
}
