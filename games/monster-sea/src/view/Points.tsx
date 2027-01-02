import { Drawn, points as drawings } from "./signs";

const CLOSE = "M7 7l10 10M17 7L7 17";

/** The points beside what goes on. Each explains one thing, and meanwhile the sea waits. */
export function Points({
  points,
  open,
  seen,
  next,
  above,
  onPress,
}: {
  points: readonly { id: string; name: string }[];
  open: string | null;
  seen: readonly string[];
  /** The one that is worth a look now. */
  next?: string;
  /** What goes on fills the width, so they lie above it. */
  above?: boolean;
  onPress(id: string): void;
}) {
  return (
    <div className="ms-points b-over" data-above={above || undefined}>
      {points.map(({ id, name }) => (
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
  );
}
