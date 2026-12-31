import { choicesOf, type MenuHit, type MenuTopic, meantBy } from "@brainy/game-sdk";
import { useEffect, useRef, useState } from "react";
import { Drawing } from "./drawings";

/** How the menu hears. The app brings it, and without it there is no microphone in the menu. */
export interface Voice {
  /** Listens to one sentence and gives its words. The sound itself stays on the device. */
  listen(signal: AbortSignal): Promise<string>;
  /** For a sentence that the search isn't sure about: which of these choices was meant, by its number, or null. */
  choose?(said: string, choices: string[], signal: AbortSignal): Promise<number | null>;
}

/** Waiting this long says yes, but never to something that is lost with it. */
const YES_AFTER = 4000;

/** What was meant, from the words alone. Whatever `choose` says, only a choice that the menu has comes out. */
export async function understand(
  topics: MenuTopic[],
  said: string,
  voice: Voice,
  signal: AbortSignal,
): Promise<MenuHit | null> {
  const sure = meantBy(topics, said);
  if (sure || !voice.choose || !said.trim()) return sure;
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
  { step: "listen" | "think" } | { step: "ask"; said: string; hit: MenuHit } | { step: "lost"; said: string };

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
    const go = (s: State) => !stop.signal.aborted && setState(s);
    setState({ step: "listen" });
    now.current.voice
      .listen(stop.signal)
      .then(async (said) => {
        go({ step: "think" });
        const hit = await understand(now.current.topics, said, now.current.voice, stop.signal);
        go(hit ? { step: "ask", said, hit } : { step: "lost", said });
      })
      .catch(() => go({ step: "lost", said: "" }));
    return () => stop.abort();
  }, [turn]);

  const hit = state.step === "ask" ? state.hit : null;
  const waits = !!hit && !hit.item.loses;
  const yes = useRef(onYes);
  yes.current = onYes;
  useEffect(() => {
    if (!hit || !waits) return;
    const id = setTimeout(() => yes.current(hit), YES_AFTER);
    return () => clearTimeout(id);
  }, [hit, waits]);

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
        {state.step === "ask" ? "הבנתי" : state.step === "lost" ? "לא הבנתי" : "חיפוש בקול"}
        <small role="status">
          {state.step === "listen" && "מקשיבים, אפשר לדבר"}
          {state.step === "think" && "רגע, מחפשים"}
          {"said" in state && state.said && `“${state.said}”`}
        </small>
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
              <button type="button" className="b-slat b-yes" aria-label="כן, לבצע" onClick={() => onYes(hit)}>
                <Drawing of="yes" />
                {waits && <i className="b-heard-time" aria-hidden="true" />}
              </button>
              <button type="button" className="b-slat" aria-label="לא, לבטל" onClick={onClose}>
                <Drawing of="clear" />
              </button>
            </>
          ) : state.step === "lost" ? (
            <>
              <button type="button" className="b-slat" onClick={() => setTurn(turn + 1)}>
                שוב
              </button>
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
      </ul>
    </div>
  );
}
