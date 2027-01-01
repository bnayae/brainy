import { Drawn, points as drawings } from "./signs";

const CLOSE = "M7 7l10 10M17 7L7 17";

/** The points at both sides of the sea. Each explains one thing, and meanwhile the sea waits. */
export function Points({
  points,
  open,
  seen,
  next,
  onPress,
}: {
  points: readonly { id: string; name: string }[];
  open: string | null;
  seen: readonly string[];
  /** The one that is worth a look now. */
  next?: string;
  onPress(id: string): void;
}) {
  return (["right", "left"] as const).map((side, s) => (
    <div key={side} className="ms-points b-over" data-side={side}>
      {points
        .filter((_, i) => i % 2 === s)
        .map(({ id, name }) => (
          <div key={id} data-next={next === id || undefined} data-seen={seen.includes(id) || undefined}>
            <button type="button" aria-label={name} aria-expanded={open === id} onClick={() => onPress(id)}>
              {open === id ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={CLOSE} />
                </svg>
              ) : (
                <Drawn d={drawings[id] ?? "sea"} />
              )}
            </button>
            <span aria-hidden="true">{name}</span>
          </div>
        ))}
    </div>
  ));
}
