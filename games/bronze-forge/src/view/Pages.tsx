import type { Link } from "@brainy/game-sdk";
import { divide } from "@brainy/language";
import { Button, Close, Go, Steps } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Script, Story } from "../logic";
import origins from "../packs/origin.json";
import { Bar } from "./icons";

/** What is read, over the world. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil bf-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel bf-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}

/** From page to page, one after the other: whoever reads turns them. */
function Turn({
  at,
  of,
  last,
  onTurn,
  onEnd,
}: {
  at: number;
  of: number;
  last: string;
  onTurn(to: number): void;
  onEnd(): void;
}) {
  return (
    <div className="bf-turn">
      <Go to="back" look="quiet" name="הקודם" disabled={!at} onClick={() => onTurn(at - 1)} />
      <Steps step={at} of={of} />
      {at < of - 1 ? (
        <Go to="next" name="הבא" onClick={() => onTurn(at + 1)} />
      ) : (
        <Go to="end" name={last} onClick={onEnd} />
      )}
    </div>
  );
}

/** How the ratio works, in steps that wait for whoever learns: whole sets of the one metal and the other. */
export function Guide({ script, onClose }: { script: Script; onClose(): void }) {
  const { guide, parts, of } = script;
  const [at, setAt] = useState(0);
  const step = guide[at];
  if (!step) return null;
  return (
    <Board name="איך מחשבים?" onClose={onClose}>
      <h2>איך מחשבים?</h2>
      <div className="bf-page" aria-live="polite">
        <p>{step.say}</p>
        <div className="bf-sets" aria-hidden="true">
          {Array.from({ length: step.sets }, (_, set) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a set is only its place
            <span key={set}>
              {Array.from({ length: parts + 1 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: and so is a bar in it
                <Bar key={i} metal={i < parts ? of.base : of.extra} />
              ))}
            </span>
          ))}
        </div>
        <bdi className="bf-math" dir="ltr">
          {step.math.replace(":", divide)}
        </bdi>
      </div>
      <Turn at={at} of={guide.length} last="הבנתי" onTurn={setAt} onEnd={onClose} />
    </Board>
  );
}

/** How one finds out where a metal comes from, on another one: iron. */
export function Traces({ onClose }: { onClose(): void }) {
  const [at, setAt] = useState(0);
  return (
    <Board name="איך מגלים מאיפה באה מתכת?" onClose={onClose}>
      <h2>איך מגלים מאיפה באה מתכת?</h2>
      <div className="bf-page" aria-live="polite">
        <p>{origins.guide[at]}</p>
      </div>
      <Turn at={at} of={origins.guide.length} last="הבנתי" onTurn={setAt} onEnd={onClose} />
    </Board>
  );
}

/** A story, one page after the other. What the Greeks told stands apart from what is known today. */
export function Tale({ story, onClose }: { story: Story; onClose(): void }) {
  const [at, setAt] = useState(0);
  const last = story.pages.length;
  return (
    <Board name={story.title} onClose={onClose}>
      <p className="bf-told">{at < last ? "ככה סיפרו היוונים" : "ומה באמת?"}</p>
      <h2>{story.title}</h2>
      <div className="bf-page" aria-live="polite">
        {at < last ? (
          story.pages[at]?.map((line) => <p key={line}>{line}</p>)
        ) : (
          <>
            <p>{story.truth}</p>
            <p className="bf-think">{story.think}</p>
          </>
        )}
      </div>
      <Turn at={at} of={last + 1} last="סיימתי לקרוא" onTurn={setAt} onEnd={onClose} />
    </Board>
  );
}

/** The first look at another subject. It is told right here, and only whoever wants to goes there. */
export function Taste({ link, onClose }: { link: Link; onClose(): void }) {
  return (
    <Board name={link.title} onClose={onClose}>
      <p className="bf-told">{link.why}</p>
      <h2>{link.title}</h2>
      <div className="bf-page">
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
