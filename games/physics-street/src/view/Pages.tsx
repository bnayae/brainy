import type { Link } from "@brainy/game-sdk";
import { Button, Close, Go, Steps } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { example, type Page, type WorldId } from "../logic";
import guide from "../packs/guide.json";
import worlds from "../packs/worlds.json";
import { Say, Sum } from "./Say";
import { Drawn, lines } from "./signs";

/** What is read, over the world. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil ps-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel ps-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}

/** Steps that wait for whoever reads. */
function Turned({
  name,
  pages,
  onClose,
}: {
  name: string;
  pages: readonly { drawn: ReactNode; say: string }[];
  onClose(): void;
}) {
  const [at, setAt] = useState(0);
  const step = pages[at];
  if (!step) return null;
  const last = at === pages.length - 1;
  return (
    <Board name={name} onClose={onClose}>
      <h2>{name}</h2>
      <div className="ps-page" aria-live="polite">
        <div className="ps-signs">{step.drawn}</div>
        <p>
          <Say text={step.say} />
        </p>
      </div>
      <div className="ps-turn">
        <Go to="back" look="quiet" name="הקודם" disabled={!at} onClick={() => setAt(at - 1)} />
        <Steps step={at} of={pages.length} />
        {last ? (
          <Go to="end" name="הבנתי" onClick={onClose} />
        ) : (
          <Go to="next" name="הבא" onClick={() => setAt(at + 1)} />
        )}
      </div>
    </Board>
  );
}

/** How things fall. */
export const Guide = ({ onClose }: { onClose(): void }) => (
  <Turned
    name="איך דברים נופלים?"
    pages={guide.map(({ sign, say }) => ({
      say,
      drawn: <Drawn className="ps-icon" d={lines[sign as keyof typeof lines]} />,
    }))}
    onClose={onClose}
  />
);

/** The pull of the earth in equal parts, and under it how many of them are there. */
function Shares({ over, under }: { over: number; under: number }) {
  const all = Math.max(over, under);
  const row = (name: string, full: number, of: number) => (
    <div>
      <small>{name}</small>
      <span className="ps-parts">
        {Array.from({ length: all }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: one is like the other
          <i key={i} data-full={i < full || undefined} data-gone={(i >= full && i < of) || undefined} />
        ))}
      </span>
    </div>
  );
  return (
    <div className="ps-shares">
      {row("בכדור הארץ", under, under)}
      {row("שם", over, under)}
    </div>
  );
}
const drawnOf = ({ shares, sum }: Page) =>
  sum ? (
    <Sum steps={sum} />
  ) : shares ? (
    <Shares over={shares[0]} under={shares[1]} />
  ) : (
    <Drawn className="ps-icon" d={lines.pull} />
  );
/** How a jump is worked out, in a world that is made up each time it opens. */
export function Example({ world, onClose }: { world: WorldId | undefined; onClose(): void }) {
  const [{ title, pages }] = useState(() => example(worlds, world, Math.random));
  return (
    <Turned name={title} pages={pages.map((p) => ({ say: p.say, drawn: drawnOf(p) }))} onClose={onClose} />
  );
}

/** The first look at another subject. It is told right here, and only whoever wants to goes there. */
export function Taste({ link, onClose }: { link: Link; onClose(): void }) {
  return (
    <Board name={link.title} onClose={onClose}>
      <p className="ps-told">{link.why}</p>
      <h2>{link.title}</h2>
      <div className="ps-page">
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
