import { Close, Go, Steps } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import guide from "../packs/guide.json";
import { Drawn, lines } from "./signs";

/** What is read, over the world. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil es-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel es-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}

/** What a circuit is, in steps that wait for whoever reads. */
export function Guide({ onClose }: { onClose(): void }) {
  const [at, setAt] = useState(0);
  const step = guide[at];
  if (!step) return null;
  const last = at === guide.length - 1;
  return (
    <Board name="מה זה מעגל חשמלי?" onClose={onClose}>
      <h2>מה זה מעגל חשמלי?</h2>
      <div className="es-page" aria-live="polite">
        <div className="es-signs">
          <Drawn className="es-icon" d={lines[step.sign as keyof typeof lines]} />
        </div>
        <p>{step.say}</p>
      </div>
      <div className="es-turn">
        <Go to="back" look="quiet" name="הקודם" disabled={!at} onClick={() => setAt(at - 1)} />
        <Steps step={at} of={guide.length} />
        {last ? (
          <Go to="end" name="הבנתי" onClick={onClose} />
        ) : (
          <Go to="next" name="הבא" onClick={() => setAt(at + 1)} />
        )}
      </div>
    </Board>
  );
}
