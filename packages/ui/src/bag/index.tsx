import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { Button } from "../index";
import "./bag.css";

export interface BagThing {
  id: string;
  /** Its name, with how many there are of it. */
  name: string;
  picture: string;
}
/** One thing from close up: what it is good for, or what it is made of. */
export interface BagOpen {
  id: string;
  name: string;
  picture: string;
  text?: string;
  give?: { name: string; go(): void };
  inside?: {
    per: string;
    parts: { share: string; name: string; picture: string }[];
    source: { name: string; url: string };
    on?: { name: string; go(): void };
  };
}

/**
 * The bag. Nothing is behind it but the world itself, soft and a little further away: no board and no frame. A press on a
 * thing opens it, and the way back closes one after the other.
 */
export function Bag({
  title,
  week,
  things,
  none,
  note,
  open,
  comes,
  pocket,
  onOpen,
  onClose,
}: {
  title: string;
  /** What came into it this week. Nothing is said when nothing came. */
  week?: string;
  things: BagThing[];
  /** What is told while it is empty. */
  none: string;
  note: string;
  open?: BagOpen;
  /** What is kept in it for good, under the things. */
  pocket?: { name: string; what: ReactNode };
  /** Comes into it now, from this place on the screen: the middle, and how high it is there. */
  comes?: { id: string; from?: readonly [x: number, y: number, high: number] };
  onOpen(id: string | null): void;
  onClose(): void;
}) {
  const box = useRef<HTMLElement>(null);
  const back = open ? () => onOpen(null) : onClose;
  // The keyboard goes into it, and Escape is the way back.
  // biome-ignore lint/correctness/useExhaustiveDependencies: also when another page of it is open
  useEffect(() => box.current?.focus({ preventScroll: true }), [open?.id]);
  const first = useRef(comes);
  useLayoutEffect(() => {
    const { id, from } = first.current ?? {};
    const picture = id && box.current?.querySelector<HTMLElement>(`[data-thing="${id}"] img`);
    if (!picture || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = picture.getBoundingClientRect();
    const [x, y, high] = from ?? [to.left + to.width / 2, to.top + to.height / 2, to.height * 0.4];
    const way = `translate(${x - to.left - to.width / 2}px, ${y - to.top - to.height / 2}px)`;
    picture.animate(
      [
        { transform: `${way} scale(${high / to.height})`, easing: "cubic-bezier(.3,.1,.2,1)" },
        { transform: "scale(1.1)", offset: 0.8, easing: "ease-in-out" },
        { transform: "none" },
      ],
      { duration: from ? 950 : 500 },
    );
  }, []);
  return (
    <section
      ref={box}
      className="b-bag b-veil"
      aria-label={open?.name ?? title}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        back();
      }}
    >
      <header>
        <div>
          <h2>{open?.name ?? title}</h2>
          {(open ? open.inside?.per : week) && <p>{open ? open.inside?.per : week}</p>}
        </div>
        <span className="b-over">
          <Button look="quiet" aria-label={open ? "חזרה לתיק" : "לסגור"} onClick={back}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </Button>
        </span>
      </header>
      {open ? (
        <One {...open} />
      ) : (
        <All things={things} none={none} note={note} pocket={pocket} onOpen={onOpen} />
      )}
    </section>
  );
}
function All({
  things,
  none,
  note,
  pocket,
  onOpen,
}: {
  things: BagThing[];
  none: string;
  note: string;
  pocket?: { name: string; what: ReactNode };
  onOpen(id: string): void;
}) {
  const kept = pocket && (
    <section className="b-bag-pocket">
      <h3>{pocket.name}</h3>
      {pocket.what}
    </section>
  );
  if (!things.length)
    return kept ? <div className="b-bag-all">{kept}</div> : <p className="b-bag-none">{none}</p>;
  return (
    <div className="b-bag-all">
      <ul data-many={things.length}>
        {things.map((t) => (
          <li key={t.id}>
            <button type="button" data-thing={t.id} onClick={() => onOpen(t.id)}>
              <Picture of={t.picture} />
              <b>{t.name}</b>
            </button>
          </li>
        ))}
      </ul>
      <p>{note}</p>
      {kept}
    </div>
  );
}
function One({ picture, text, give, inside }: BagOpen) {
  let what: ReactNode = <p>{text}</p>;
  if (inside)
    what = (
      <>
        <ul>
          {inside.parts.map((p) => (
            <li key={p.name}>
              <img src={p.picture} alt="" />
              <span>
                <b dir="ltr">{p.share}</b> {p.name}
              </span>
            </li>
          ))}
        </ul>
        <small>
          לפי{" "}
          <a href={inside.source.url} target="_blank" rel="noreferrer">
            {inside.source.name}
          </a>
          , לחלב מלא
        </small>
      </>
    );
  const on = give ?? inside?.on;
  return (
    <div className="b-bag-one" data-inside={!!inside || undefined}>
      <Picture of={picture} />
      <div>
        {what}
        {on && (
          <span className="b-over">
            <Button onClick={on.go}>{on.name}</Button>
          </span>
        )}
      </div>
    </div>
  );
}
/** A thing in a little light of its own. */
const Picture = ({ of }: { of: string }) => (
  <span className="b-bag-thing">
    <img src={of} alt="" />
  </span>
);
