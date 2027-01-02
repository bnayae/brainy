import type { ReactNode, Ref } from "react";
import { Close } from "./index";
import "./explain.css";

/** A small sign beside a thing of the world: whoever wants to know more presses it. Where it stands is up to the world. */
export function ExplainSign({
  name,
  at,
  onPress,
}: {
  name: string;
  at: Ref<HTMLButtonElement>;
  onPress(): void;
}) {
  return (
    <button
      ref={at}
      type="button"
      className="b-explain-sign b-over"
      aria-label={`הסבר על ${name}`}
      onClick={onPress}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 11v6M12 7v.01" />
      </svg>
    </button>
  );
}

/** Where a thing of the world leads, in words under it: whoever wants to go there presses them. Where they stand is up to the world. */
export function WaySign({ to, at, onPress }: { to: string; at: Ref<HTMLButtonElement>; onPress(): void }) {
  return (
    <button ref={at} type="button" className="b-way-sign b-over" onClick={onPress}>
      {`אל ${to}`}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path data-turns d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
    </button>
  );
}

/**
 * An explanation that lies on the world: words with a soft shade and no board. One reads it, and whoever wants to listens.
 * While one listens, the words that are said stand there instead, and the ring of the button fills. One walks on meanwhile.
 */
export function Explain({
  name,
  title,
  text,
  line,
  share,
  playing,
  onListen,
  onClose,
}: {
  name: string;
  title: ReactNode;
  text: string;
  /** What is said now. Null while nobody listens. */
  line: string | null;
  /** How much of it was heard, from 0 to 1. */
  share: number;
  playing: boolean;
  onListen(): void;
  onClose(): void;
}) {
  return (
    <section
      className="b-explain b-over"
      aria-label={`הסבר על ${name}`}
      data-line={line !== null || undefined}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="b-explain-words">
        {line === null ? (
          <>
            <h2>{title}</h2>
            <p>{text}</p>
          </>
        ) : (
          <p>{line}</p>
        )}
      </div>
      <button
        type="button"
        className="b-explain-listen"
        aria-label={playing ? "להשהות את השיחה" : "להאזין לשיחה"}
        onClick={onListen}
      >
        <svg className="b-explain-ring" viewBox="0 0 56 56" aria-hidden="true">
          <circle cx="28" cy="28" r="27" />
          <circle cx="28" cy="28" r="27" pathLength="1" strokeDasharray={`${share} 1`} />
        </svg>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={playing ? "M9 6.500v11M15 6.500v11" : "M8.500 5.500v13L18.500 12z"} />
        </svg>
      </button>
      <Close name="לסגור את ההסבר" onPress={onClose} />
    </section>
  );
}
