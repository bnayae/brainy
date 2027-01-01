import type { Link } from "@brainy/game-sdk";
import { Button, Close, Go, Steps } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Act } from "../logic";
import guide from "../packs/guide.json";
import { Drawn, lines } from "./signs";

/** What is read, over the world. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil rc-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel rc-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}

/** How rain comes to be, in steps that wait for whoever reads. */
export function Guide({ onClose }: { onClose(): void }) {
  const [at, setAt] = useState(0);
  const step = guide[at];
  if (!step) return null;
  const last = at === guide.length - 1;
  return (
    <Board name="איך נוצר גשם?" onClose={onClose}>
      <h2>איך נוצר גשם?</h2>
      <div className="rc-page" aria-live="polite">
        <div className="rc-signs">
          {step.signs.map((s) => (
            <Drawn key={s} className="rc-icon" d={lines[s as Act]} />
          ))}
        </div>
        <p>{step.say}</p>
      </div>
      <div className="rc-turn">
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
      <p className="rc-told">{link.why}</p>
      <h2>{link.title}</h2>
      <div className="rc-page">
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
