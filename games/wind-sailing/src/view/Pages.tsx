import { Close, Go, Steps } from "@brainy/ui";
import { useEffect, useRef, useState } from "react";
import guide from "../packs/guide.json";
import { Drawn, points } from "./signs";

const NAME = "איך שטים עם הרוח?";
/** How one thinks about wind and sails, in steps that wait for whoever reads. It closes with its X or the way back. */
export function Guide({ onClose }: { onClose(): void }) {
  const box = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  useEffect(() => box.current?.focus(), []);
  const step = guide[at];
  if (!step) return null;
  return (
    <section className="b-message b-veil ws-sheet" data-long aria-label={NAME} ref={box} tabIndex={-1}>
      <div className="b-panel ws-board">
        <Close name="לסגור" onPress={onClose} />
        <h2>{NAME}</h2>
        <div className="ws-page" aria-live="polite">
          <Drawn className="ws-icon ws-sign" d={points[step.sign] ?? "sea"} />
          <p>{step.say}</p>
        </div>
        <div className="ws-turn">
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
