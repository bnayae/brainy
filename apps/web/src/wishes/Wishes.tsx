import { Button } from "@brainy/ui";
import { type CSSProperties, useEffect } from "react";
import { useBoard, type Wish } from "./board";
import { Stones } from "./Pocket";
import { stones } from "./stones";
import { he, lines } from "./words";
import "./wishes.css";

const Line = ({ of }: { of: string }) => (
  <svg className="wb-line" viewBox="0 0 24 24" aria-hidden="true">
    <path d={of} />
  </svg>
);
const signs = { noted: undefined, building: lines.hammer, next: lines.flag, built: lines.flag };

/**
 * What players wish for, in words of our own. One heart from a device for each, and no names and no winners. `open` is the
 * wish that one looks at, and the stones are on a page of their own.
 */
export default function Wishes({
  open,
  onOpen,
  onTitle,
  onWrite,
}: {
  open?: string;
  /** What the sign over the page says. */
  onTitle(title: string): void;
  onOpen(what: string): void;
  /** To the box for suggestions, where there is one. */
  onWrite?(): void;
}) {
  const { board, mine, hearts, press } = useBoard();
  const held = stones();
  const one = board.find((w) => `${w.id}` === open);
  const title = open === "stones" ? he.stones.title : (one?.title ?? "");
  useEffect(() => onTitle(title), [title, onTitle]);
  if (open === "stones")
    return (
      <div className="b-panel ab-board wb-pocket">
        <Stones held={held} />
      </div>
    );
  if (one)
    return <One wish={one} hearts={hearts(one)} on={mine.includes(one.id)} press={() => press(one.id)} />;
  return (
    <div className="b-panel ab-board wb">
      <p>
        {he.from} {he.heart}
      </p>
      <ul>
        {board.map((w) => {
          const [on, many, sign] = [mine.includes(w.id), hearts(w), signs[w.state]];
          return (
            <li key={w.id} className="b-card">
              <button type="button" className="wb-title" onClick={() => onOpen(`${w.id}`)}>
                <b>{w.title}</b>
                {sign && (
                  <span>
                    <Line of={sign} />
                    {he.states[w.state]}
                  </span>
                )}
              </button>
              {w.state !== "built" && (
                <button
                  type="button"
                  className="wb-heart"
                  aria-pressed={on}
                  aria-label={he.heartOf(w.title)}
                  onClick={() => press(w.id)}
                >
                  <Line of={lines.heart} />
                  {many !== undefined && <b>{many}</b>}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="wb-foot">
        {onWrite && (
          <Button onClick={onWrite}>
            <Line of={lines.bulb} />
            {he.another}
          </Button>
        )}
        {!!held.length && (
          <Button look="quiet" onClick={() => onOpen("stones")}>
            {he.stones.title}
          </Button>
        )}
      </div>
    </div>
  );
}

function One({ wish, hearts, on, press }: { wish: Wish; hearts?: number; on: boolean; press(): void }) {
  const at = { noted: 0, building: 1, next: 1, built: 2 }[wish.state];
  const { weeks } = wish;
  const most = Math.max(1, ...(weeks ?? []));
  const lately = weeks?.at(-1) ?? 0;
  return (
    <div className="b-panel ab-board wb wb-one">
      {wish.more && <p>{wish.more}</p>}
      <ol className="wb-steps">
        {[lines.bulb, lines.hammer, lines.flag].map((of, i) => (
          <li key={of} data-past={i < at || undefined} aria-current={i === at ? "step" : undefined}>
            <Line of={of} />
            <span>{i === 1 && wish.state === "next" ? he.states.next : he.steps[i]}</span>
          </li>
        ))}
      </ol>
      {hearts !== undefined && (
        <div>
          <h2>{he.many(hearts)}</h2>
          {lately > 0 && <p>{he.lately(lately)}</p>}
        </div>
      )}
      {weeks && (
        <figure role="img" aria-label={he.graph(weeks)}>
          <div className="wb-weeks">
            {weeks.map((n, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a week is its place in the row
              <span key={i} data-now={i === weeks.length - 1 || undefined}>
                <b>{n}</b>
                <i style={{ "--part": n / most } as CSSProperties} />
              </span>
            ))}
          </div>
          <figcaption>
            <span>{he.before(weeks.length - 1)}</span>
            <b>{he.now}</b>
          </figcaption>
        </figure>
      )}
      {wish.state !== "built" && (
        <div className="wb-foot">
          <Button aria-pressed={on} onClick={press}>
            <Line of={lines.heart} />
            {he.me}
          </Button>
          {on && <p>{he.undo}</p>}
        </div>
      )}
    </div>
  );
}
