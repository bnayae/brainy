import type { Link } from "@brainy/game-sdk";
import { Button, Close, Go, Steps } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import guide from "../packs/guide.json";
import { Drawn, type Line } from "./signs";

/** What is read, over the sea. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil ms-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel ms-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}
const NAME = "איך יודעים מה יקרה?";
/** How one finds what comes next, in steps that wait for whoever reads. */
export function Guide({ onClose }: { onClose(): void }) {
  const [at, setAt] = useState(0);
  const step = guide[at];
  if (!step) return null;
  const last = at === guide.length - 1;
  return (
    <Board name={NAME} onClose={onClose}>
      <h2>{NAME}</h2>
      <div className="ms-page" aria-live="polite">
        <Drawn className="ms-icon ms-sign" d={step.sign as Line} />
        <p>{step.say}</p>
      </div>
      <div className="ms-turn">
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
/** The first look at another subject. It is told right here, and only whoever wants to goes there. */
export function Taste({ link, onClose }: { link: Link; onClose(): void }) {
  return (
    <Board name={link.title} onClose={onClose}>
      <p className="ms-why">{link.why}</p>
      <h2>{link.title}</h2>
      <div className="ms-page">
        {link.taste.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className="b-row">
        <Button look="quiet" onClick={onClose}>
          להישאר כאן
        </Button>
        <Button look="quiet" onClick={link.go}>
          ללכת לשם
        </Button>
      </div>
    </Board>
  );
}
