import { Close, Go, Steps } from "@brainy/ui";
import { useEffect, useRef, useState } from "react";
import guide from "../packs/guide.json";
import { Drawn, type Line } from "./signs";

export const NAME = "מה קורה כאן באמת?";
/** What happens in the body, in steps that wait for whoever reads. It closes with its X or with the way back. */
export function Guide({ onClose }: { onClose(): void }) {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  const step = guide[at];
  if (!step) return null;
  return (
    <section className="b-message b-veil vj-sheet" data-long aria-label={NAME} ref={box} tabIndex={-1}>
      <div className="b-panel vj-board">
        <Close name="לסגור" onPress={onClose} />
        <h2>{NAME}</h2>
        <div className="vj-page" aria-live="polite">
          <div className="vj-signs">
            <Drawn className="vj-icon" d={step.sign as Line} />
          </div>
          <p>{step.say}</p>
        </div>
        <div className="vj-turn">
          <Go to="back" look="quiet" name="הקודם" disabled={!at} onClick={() => setAt(at - 1)} />
          <Steps step={at} of={guide.length} />
          {at === guide.length - 1 ? (
            <Go to="end" name="הבנתי" onClick={onClose} />
          ) : (
            <Go to="next" name="הבא" onClick={() => setAt(at + 1)} />
          )}
        </div>
      </div>
    </section>
  );
}
