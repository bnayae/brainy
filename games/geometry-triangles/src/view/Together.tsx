import { Button, Close } from "@brainy/ui";
import type { CSSProperties } from "react";
import type { Triangle } from "../logic";
import { compared, cornerNames, type Session, type Together as State, turned, wordsOf } from "../logic";
import { CornerOn, path } from "./drawing";

/** A triangle like the one in the task, solved from start to end, one small question after another. */
export function Together({ state, session }: { state: State; session: Session }) {
  const up = turned(state.angles, 14, 200);
  const high = Math.max(...up.map((p) => p[1]));
  const p = up.map(([x, y]) => [150 + x, 40 + high - y]) as Triangle;
  const box = { w: 300, h: high + 80 };
  const words = wordsOf(state);
  return (
    <section className="gt-sheet b-veil" aria-label="פותרים יחד">
      <div className="b-panel gt-learn">
        {state.step !== "done" && <Close name="בחזרה למשימה" onPress={() => session.goOn()} />}
        <div className="gt-scene gt-ask-scene" style={{ "--shape": box.w / box.h } as CSSProperties}>
          <svg viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
            <path className="gt-tri" d={path(p)} />
            {state.step !== "where" && <CornerOn points={p} most={52} from={[260, 20]} />}
          </svg>
          {state.step === "where" &&
            [...p.entries()].map(([i, q]) => (
              <button
                type="button"
                className="gt-dot"
                key={i}
                style={{ left: `${(100 * q[0]) / box.w}%`, top: `${(100 * q[1]) / box.h}%` }}
                onClick={() => session.tell(i)}
              >
                {cornerNames[i]}
              </button>
            ))}
        </div>
        <div className="gt-words" aria-live="polite">
          <p className="b-note">פותרים יחד משולש דומה</p>
          <h2>{words.title}</h2>
          {words.text && <p>{words.text}</p>}
        </div>
        <div className="b-row gt-actions">
          {state.step === "compare" &&
            compared.map(([kind, text]) => (
              <Button look="quiet" key={kind} onClick={() => session.tell(kind)}>
                {text}
              </Button>
            ))}
          {state.step === "done" && <Button onClick={() => session.goOn()}>בחזרה למשימה</Button>}
        </div>
      </div>
    </section>
  );
}
