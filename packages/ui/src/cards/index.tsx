import { type Card, type CardSet, tiesOf } from "@brainy/game-sdk";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Go } from "../index";
import "./cards.css";

/** On a phone that lies on its side a card has no room to be turned, so both of its sides lie next to each other. */
const LOW = "(max-height: 520px) and (orientation: landscape)";
function useLow() {
  const [low, setLow] = useState(() => matchMedia(LOW).matches);
  useEffect(() => {
    const all = matchMedia(LOW);
    const on = () => setLow(all.matches);
    all.addEventListener("change", on);
    return () => all.removeEventListener("change", on);
  }, []);
  return low;
}

/** A card. In front is its picture, and on the back what the player did to get it, and what it belongs with. */
export function Flip({ card, ties }: { card: Card; ties: readonly string[] }) {
  const [back, setBack] = useState(false);
  const low = useLow();
  const front = (
    <span className="b-card-side" aria-hidden={!low && back}>
      <img src={card.picture} alt="" />
      <b>{card.title}</b>
    </span>
  );
  const behind = (
    <span className="b-card-side b-card-back" aria-hidden={!low && !back}>
      <img src={card.picture} alt="" />
      <b>{card.title}</b>
      <span>{card.text}</span>
      <span className="b-card-did">{card.did}</span>
      {ties.map((say) => (
        <span className="b-card-tie" key={say}>
          {say}
        </span>
      ))}
    </span>
  );
  if (low)
    return (
      <div className="b-flip" data-low>
        {front}
        {behind}
      </div>
    );
  return (
    <button type="button" className="b-flip" data-back={back || undefined} onClick={() => setBack(!back)}>
      {front}
      {behind}
    </button>
  );
}

/** What covers the game while one looks at cards. The keyboard goes into it, and Escape is the way back. */
function Over({
  name,
  look,
  onBack,
  children,
}: {
  name: string;
  look: "found" | "sky" | "one";
  onBack(): void;
  children: ReactNode;
}) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  return (
    <section
      ref={box}
      className="b-cards"
      data-look={look}
      aria-label={name}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onBack();
      }}
    >
      {children}
    </section>
  );
}

/** A card that came just now. When it belongs with one that is there already, it says so. */
export function Found({
  card,
  set,
  held,
  sky,
  onClose,
}: {
  card: Card;
  set: CardSet;
  held: readonly string[];
  /** There is a sky to see it in. */
  sky: boolean;
  onClose(): void;
}) {
  const low = useLow();
  const ties = tiesOf(set, [...held, card.id], card.id).map((t) => t.say);
  return (
    <Over name="קלף חדש" look="found" onBack={onClose}>
      <Flip card={card} ties={ties} />
      <div className="b-cards-under b-over">
        <p>
          {ties[0]
            ? `${sky ? "קו חדש בשמיים" : "קשר חדש בין קלפים"}: ${ties[0]}.`
            : sky
              ? "קלף חדש, והוא כוכב בשמיים שלכם."
              : "קלף חדש, והוא שלכם."}
          {!low && " לוחצים כדי להפוך."}
        </p>
        <Go to="next" name="הלאה" onClick={onClose} />
      </div>
    </Over>
  );
}

const middle = (a: number, b: number) => (a + b) / 2;
/** Where something stands in the sky: upright, and lying on its side. */
const at = (tall: readonly [number, number], wide: readonly [number, number]) =>
  ({
    "--tall-x": `${tall[0]}%`,
    "--tall-y": `${tall[1]}%`,
    "--wide-x": `${wide[0]}%`,
    "--wide-y": `${wide[1]}%`,
  }) as CSSProperties;
const counted = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

/**
 * Everything that was collected in one subject, as a sky at night. A card is a star, and between two that belong together
 * there is a line that says why. What isn't there yet isn't shown, and nothing says that it is missing.
 */
export function Sky({
  sets,
  held,
  card,
  onCard,
  onClose,
}: {
  sets: readonly CardSet[];
  held: readonly string[];
  card: string | null;
  onCard(id: string | null): void;
  onClose(): void;
}) {
  const [now, setNow] = useState(sets[0]?.id);
  const set = sets.find((s) => s.id === now) ?? sets[0];
  if (!set) return null;
  const mine = set.cards.filter((c) => held.includes(c.id));
  const ties = tiesOf(set, held);
  const place = (id: string) => set.cards.find((c) => c.id === id) as Card;
  const open = mine.find((c) => c.id === card);
  if (open)
    return (
      <Over key={open.id} name={open.title} look="one" onBack={() => onCard(null)}>
        <Flip card={open} ties={tiesOf(set, held, open.id).map((t) => t.say)} />
        <div className="b-cards-under b-over">
          <Go to="next" name="חזרה לשמיים" onClick={() => onCard(null)} />
        </div>
      </Over>
    );
  return (
    <Over key="sky" name="האוסף" look="sky" onBack={onClose}>
      <div className="b-sky-words">
        <h2>{set.title}</h2>
        <p>
          {counted(mine.length, "קלף אחד", "קלפים")}
          {ties.length > 0 && `, ${counted(ties.length, "קשר אחד", "קשרים")}`}
        </p>
      </div>
      <div className="b-sky">
        <Ties lines={ties.map((t) => t.between.map(place) as [Card, Card])} />
        {mine.map((c) => (
          <button
            type="button"
            className="b-star"
            key={c.id}
            style={at(c.tall, c.wide)}
            onClick={() => onCard(c.id)}
          >
            <span>
              <img
                src={c.picture}
                alt=""
                style={{
                  width: `${100 * c.face.zoom}%`,
                  left: `${50 - 100 * c.face.x * c.face.zoom}%`,
                  top: `${50 - (400 / 3) * c.face.y * c.face.zoom}%`,
                }}
              />
            </span>
            {c.title}
          </button>
        ))}
        {ties.map((t) => {
          const [a, b] = t.between.map(place) as [Card, Card];
          const half = (way: "tall" | "wide"): [number, number] => [
            middle(a[way][0], b[way][0]),
            middle(a[way][1], b[way][1]),
          ];
          return (
            <p className="b-sky-tie" key={t.say} style={at(half("tall"), half("wide"))}>
              {t.say}
            </p>
          );
        })}
      </div>
      <div className="b-cards-under b-over">
        {sets.length > 1 &&
          sets.map((s) => (
            <button
              type="button"
              className="b-button"
              data-look="quiet"
              key={s.id}
              aria-pressed={s === set}
              onClick={() => setNow(s.id)}
            >
              {s.title}
            </button>
          ))}
        <Go to="next" name="חזרה למשחק" onClick={onClose} />
      </div>
    </Over>
  );
}

/** How far a line stays away from a star, from the name under it, and from the words in its middle. */
const [STAR, NAME, WORDS] = [52, 78, { wide: 62, high: 34 }];
/** The lines of the sky, from star to star. The words in the middle of each stand free of it. */
function Ties({ lines }: { lines: [Card, Card][] }) {
  const svg = useRef<SVGSVGElement>(null);
  const [[wide, high], setSize] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const e = svg.current;
    if (!e) return;
    const read = () => setSize([e.clientWidth, e.clientHeight]);
    read();
    const seen = new ResizeObserver(read);
    seen.observe(e);
    return () => seen.disconnect();
  }, []);
  const way = window.matchMedia("(min-aspect-ratio: 1 / 1)").matches ? "wide" : "tall";
  return (
    <svg ref={svg} aria-hidden="true">
      {wide > 0 &&
        lines.map((ends) => {
          const [a, b] = ends.map((c) => [(c[way][0] * wide) / 100, (c[way][1] * high) / 100]) as [
            [number, number],
            [number, number],
          ];
          const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const [x, y] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
          const gap = 1 / Math.hypot(x / WORDS.wide, y / WORDS.high);
          const off = (down: number) => (down > 0.35 ? NAME : STAR);
          const on = (d: number) => `${a[0] + x * d} ${a[1] + y * d}`;
          // Both halves grow out of their star, towards the words.
          const halves: [number, number][] = [
            [off(y), long / 2 - gap],
            [long - off(-y), long / 2 + gap],
          ];
          return halves.map(
            ([from, to], i) =>
              (i ? from > to : to > from) && (
                <path key={`${ends[0].id}-${ends[1].id}-${to}`} pathLength={1} d={`M${on(from)}L${on(to)}`} />
              ),
          );
        })}
    </svg>
  );
}
