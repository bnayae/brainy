import { CARD, type Card, type CardSet, type Living, tiesOf } from "@brainy/game-sdk";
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

/** The drawing of a back that lives. It moves only while it is seen. */
function Lives({ paint: bring, from, seen }: { paint: Living["paint"]; from: string; seen: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const e = canvas.current;
    const x = e?.getContext("2d");
    if (!e || !x || !seen) return;
    const sharp = Math.min(3, devicePixelRatio || 1);
    e.width = CARD.w * sharp;
    e.height = CARD.h * sharp;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const picture = new Image();
    picture.src = from;
    let frame = 0;
    let gone = false;
    let close: (() => void) | undefined;
    const begin = async () => {
      const [it] = await Promise.all([bring(), picture.decode()]);
      await it.ready?.();
      if (gone) return;
      close = it.close;
      const paint = it.default;
      const from = performance.now();
      const draw = (now: number) => {
        x.setTransform(sharp, 0, 0, sharp, 0, 0);
        x.clearRect(0, 0, CARD.w, CARD.h);
        paint(x, Math.max(0, now - from) / 1000, calm, picture);
        if (!calm) frame = requestAnimationFrame(draw);
      };
      draw(from);
    };
    // Without the drawing the picture itself stays behind the words.
    begin().catch(() => {});
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      close?.();
    };
  }, [bring, from, seen]);
  return <canvas ref={canvas} />;
}

/** A card. In front is its picture, and on the back what the player did to get it, and what it belongs with. */
export function Flip({ card, ties }: { card: Card; ties: readonly string[] }) {
  const [back, setBack] = useState(false);
  const low = useLow();
  const more = card.back?.more ?? [];
  const [open, setOpen] = useState<number>();
  const told = open === undefined ? undefined : more[open];
  const front = (
    <span className="b-card-side" aria-hidden={!low && back}>
      <img src={card.picture} alt="" />
      <b>
        {card.title}
        {card.thanks && <small>{card.thanks}</small>}
      </b>
    </span>
  );
  const behind = card.back ? (
    <span className="b-card-side b-card-back" data-lives aria-hidden={!low && !back}>
      <img src={card.picture} alt="" />
      <Lives paint={told?.paint ?? card.back.paint} from={card.picture} seen={low || back} />
      <b>{(told ?? card.back).title}</b>
      <span>{(told ?? card.back).say}</span>
    </span>
  ) : (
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
  // A button can't be inside a button, so these lie over the card.
  const bubbles =
    more.length > 0 &&
    (low || back) &&
    (low ? (["all"] as const) : (["left", "right"] as const)).map((side) => (
      <div className="b-bubbles b-over" data-side={side} key={side}>
        {more.map(
          (m, i) =>
            (low || m.side === side) && (
              <button
                type="button"
                key={m.name}
                aria-pressed={open === i}
                onClick={() => setOpen(open === i ? undefined : i)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={open === i ? "M7 7l10 10M17 7 7 17" : m.icon} />
                </svg>
                {m.name}
              </button>
            ),
        )}
      </div>
    ));
  if (low)
    return (
      <div className="b-flip" data-low data-thanks={card.thanks && ""}>
        {front}
        {behind}
        {bubbles}
      </div>
    );
  const whole = (
    <button
      type="button"
      className="b-flip"
      data-back={back || undefined}
      data-thanks={card.thanks && ""}
      onClick={() => {
        setBack(!back);
        setOpen(undefined);
      }}
    >
      {front}
      {behind}
    </button>
  );
  return more.length ? (
    <div className="b-living">
      {whole}
      {bubbles}
    </div>
  ) : (
    whole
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
  onClose,
}: {
  card: Card;
  set: CardSet;
  held: readonly string[];
  onClose(): void;
}) {
  const low = useLow();
  const ties = tiesOf(set, [...held, card.id], card.id).map((t) => t.say);
  return (
    <Over name="קלף חדש" look="found" onBack={onClose}>
      <Flip card={card} ties={ties} />
      <div className="b-cards-under b-over">
        <p>
          {ties[0] ? `קו חדש בשמיים: ${ties[0]}.` : "קלף חדש, והוא כוכב בשמיים שלכם."}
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

/** Where one goes on from a card: a round window into the place, and its name. */
export interface Onward {
  name: string;
  picture: string;
  /** Back to where the card comes from. */
  again?: boolean;
  go(): void;
}
/** A heart, on the star of whoever asked for something that was built. */
const HEART =
  "M12 20C5 15 3.500 11.500 3.500 8.800A4.300 4.300 0 0 1 12 7.300a4.300 4.300 0 0 1 8.500 1.500C20.500 11.500 19 15 12 20z";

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
  title,
  none,
  ways,
  foot,
  count,
  bare,
}: {
  sets: readonly CardSet[];
  held: readonly string[];
  card: string | null;
  onCard(id: string | null): void;
  onClose(): void;
  /** The name of the whole collection, where it is a page of its own. Such a page has its own way back. */
  title?: string;
  /** What is said while there is no card yet. Without it there is no sky then. */
  none?: string;
  /** Where one can go on to from a card. */
  ways?(card: Card): readonly Onward[];
  /** What else stands at the foot of the sky. */
  foot?: ReactNode;
  /** What is counted under the name, in place of the lines between the cards. */
  count?: string;
  /** The lines have no words on them, where there is little room. They stand on the back of the cards. */
  bare?: boolean;
}) {
  const [now, setNow] = useState(sets[0]?.id);
  const low = useLow();
  const set = sets.find((s) => s.id === now) ?? sets[0];
  if (!set)
    return none ? (
      <Over key="sky" name={title ?? "האוסף"} look="sky" onBack={onClose}>
        <div className="b-sky-words">
          <h2>{title}</h2>
          <p>{none}</p>
        </div>
        <div className="b-sky" />
        <div className="b-cards-under b-over">{foot}</div>
      </Over>
    ) : null;
  const mine = set.cards.filter((c) => held.includes(c.id));
  const ties = tiesOf(set, held);
  const place = (id: string) => set.cards.find((c) => c.id === id) as Card;
  const open = mine.find((c) => c.id === card);
  if (open)
    return (
      <Over key={open.id} name={open.title} look="one" onBack={() => onCard(null)}>
        <Flip card={open} ties={tiesOf(set, held, open.id).map((t) => t.say)} />
        <div className="b-cards-under b-over">
          {title && !low && <p>לוחצים כדי להפוך</p>}
          {ways?.(open).map((w) => (
            <button type="button" className="b-onward" key={w.name} onClick={w.go}>
              <span>
                <img src={w.picture} alt="" />
                {w.again && (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19 12a7 7 0 1 1-2.200-5.100M17.500 3v4.200h-4.200" />
                  </svg>
                )}
              </span>
              {w.name}
            </button>
          ))}
          {title ? null : <Go to="next" name="חזרה לשמיים" onClick={() => onCard(null)} />}
        </div>
      </Over>
    );
  return (
    <Over key="sky" name="האוסף" look="sky" onBack={onClose}>
      <div className="b-sky-words">
        <h2>{title ?? set.title}</h2>
        <p>
          {counted(mine.length, "קלף אחד", "קלפים")}
          {count ? `, ${count}` : ties.length > 0 && `, ${counted(ties.length, "קשר אחד", "קשרים")}`}
        </p>
      </div>
      <div className="b-sky">
        <Ties bare={bare} lines={ties.map((t) => t.between.map(place) as [Card, Card])} />
        {mine.map((c) => (
          <button
            type="button"
            className="b-star"
            key={c.id}
            data-thanks={c.thanks && ""}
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
            {c.thanks && (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={HEART} />
              </svg>
            )}
            {c.title}
          </button>
        ))}
        {(bare ? [] : ties).map((t) => {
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
        {foot}
        {title ? null : <Go to="next" name="חזרה למשחק" onClick={onClose} />}
      </div>
    </Over>
  );
}

/** How far a line stays away from a star, from the name under it, and from the words in its middle. */
const [STAR, NAME, WORDS] = [52, 78, { wide: 62, high: 34 }];
/** The lines of the sky, from star to star. The words in the middle of each stand free of it. */
function Ties({ lines, bare }: { lines: [Card, Card][]; bare?: boolean }) {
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
          const gap = bare ? 0 : 1 / Math.hypot(x / WORDS.wide, y / WORDS.high);
          const off = (down: number) => (down > 0.35 ? NAME : STAR);
          const on = (d: number) => `${a[0] + x * d} ${a[1] + y * d}`;
          // Both halves grow out of their star, towards the words. A stub of a line says nothing.
          const halves: [number, number][] = [
            [off(y), long / 2 - gap],
            [long - off(-y), long / 2 + gap],
          ];
          return halves.map(
            ([from, to], i) =>
              (i ? from - to : to - from) > 8 && (
                <path
                  key={`${ends[0].id}-${ends[1].id}-${i ? "back" : "on"}`}
                  pathLength={1}
                  d={`M${on(from)}L${on(to)}`}
                />
              ),
          );
        })}
    </svg>
  );
}
