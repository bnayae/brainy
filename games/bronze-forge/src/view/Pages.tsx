import type { Link } from "@brainy/game-sdk";
import { Button, Go } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Card, Story } from "../logic";
import { Close } from "./icons";

/** A board to read from, over the world. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="bf-sheet" aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel bf-board">
        <button
          type="button"
          className="b-button bf-close"
          data-look="quiet"
          aria-label="לסגור"
          onClick={onClose}
        >
          <Close />
        </button>
        {children}
      </div>
    </section>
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
      <div className="bf-turn">
        <button
          type="button"
          className="b-button b-go bf-back"
          data-look="quiet"
          aria-label="לדף הקודם"
          aria-disabled={at === 0}
          onClick={() => setAt(Math.max(0, at - 1))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9.500 5.500 16 12l-6.500 6.500" />
          </svg>
        </button>
        <span className="bf-dots" role="img" aria-label={`דף ${at + 1} מתוך ${last + 1}`}>
          {[...story.pages, null].map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a dot is only its place
            <i key={i} data-on={i === at || undefined} />
          ))}
        </span>
        {at < last ? (
          <Go to="next" name="לדף הבא" onClick={() => setAt(at + 1)} />
        ) : (
          <Go to="end" name="סיימתי לקרוא" onClick={onClose} />
        )}
      </div>
    </Board>
  );
}

const PICTURES: Record<string, string> = {
  hephaestus: new URL("../assets/hephaestus.webp", import.meta.url).href,
};
/** A card that came. Its picture is in front, and on its back is what the player did to get it. */
export function Found({ card, onClose }: { card: Card; onClose(): void }) {
  const [back, setBack] = useState(false);
  return (
    <section className="bf-sheet bf-found" aria-label="קלף חדש">
      <button type="button" className="bf-card" data-back={back || undefined} onClick={() => setBack(!back)}>
        <span className="bf-face" aria-hidden={back}>
          <img src={PICTURES[card.id]} alt={card.title} />
          <b>{card.title}</b>
        </span>
        <span className="bf-face bf-behind" aria-hidden={!back}>
          <b>{card.title}</b>
          <span>{card.text}</span>
          <span className="bf-did">{card.did}</span>
          <span className="bf-near">קשור אל {card.near}</span>
        </span>
      </button>
      <div className="bf-row b-over bf-under">
        <p>קלף חדש לאוסף. לוחצים כדי להפוך אותו.</p>
        <Go autoFocus to="next" name="הלאה" onClick={onClose} />
      </div>
    </section>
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
