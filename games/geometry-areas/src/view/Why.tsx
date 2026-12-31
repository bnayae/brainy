import { comesTo, type GroundOf, type Kind, type Round } from "../logic";
import type { Place } from "./place";

/**
 * How one knows it, on paper: three small drawings of what each way of calculating counts. In the world they are circles on
 * the ground. What is pressed is seen on the ground itself, and what isn't right can be tried again.
 */
export function Why<K extends Kind, G extends GroundOf<K>>({
  place,
  title,
  heard,
  session,
}: {
  place: Place<K, G>;
  title: string;
  /** The ground in words, for a screen reader. */
  heard: string;
  session: Round<K, G>;
}) {
  const { why, item, test } = session.state;
  if (!why) return null;
  const tell = !test && why.picked !== null ? why.reasons[why.picked]?.tell : null;
  return (
    <section className="ga-why" aria-label="הסבר">
      <div className="b-panel b-over" aria-live="polite">
        <h2>{title}</h2>
        <p className="ga-heard">{heard}</p>
        {tell && <p>{tell}</p>}
      </div>
      <div className="ga-reasons">
        {why.reasons.map((reason, i) => {
          const wrong = why.wrong.includes(i);
          return (
            <button
              type="button"
              className="b-card ga-reason"
              key={reason.math}
              data-wrong={wrong || undefined}
              aria-disabled={wrong}
              onClick={() => session.explain(i)}
            >
              {place.Reason && <place.Reason item={item} reason={reason} />}
              <bdi dir="ltr">{wrong && !test ? `${reason.math} = ${comesTo(reason.math)}` : reason.math}</bdi>
              {wrong && (
                <span className="ga-cross" role="img" aria-label="לא מתאים">
                  ✕
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
