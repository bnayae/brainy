import type { Link } from "@brainy/game-sdk";
import { Button, Close, Go, Steps } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import guide from "../packs/guide.json";
import { Drawn, lines } from "./signs";

/** What is read, over the world. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil mi-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel mi-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}

/** How air moves, on an example from home, in steps that wait for whoever reads. */
export function Guide({ onClose }: { onClose(): void }) {
  const [at, setAt] = useState(0);
  const step = guide[at];
  if (!step) return null;
  const last = at === guide.length - 1;
  return (
    <Board name="איך אוויר זז?" onClose={onClose}>
      <h2>איך אוויר זז?</h2>
      <div className="mi-page" aria-live="polite">
        <div className="mi-signs">
          <Drawn className="mi-icon" d={lines[step.sign as keyof typeof lines]} />
        </div>
        <p>{step.say}</p>
      </div>
      <div className="mi-turn">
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
      <p className="mi-told">{link.why}</p>
      <h2>{link.title}</h2>
      <div className="mi-page">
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
