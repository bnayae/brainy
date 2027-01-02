import "./points.css";

const MORE = "M19 12H6M11.500 6l-6 6 6 6";
const CLOSE = "M7 7l10 10M17 7L7 17";

/** The points at both sides of what one looks at. Each opens something there, and another press closes it. */
export interface SidePoint {
  id: string;
  /** One word under it. */
  name: string;
  /** A line in a square of 24. */
  drawing: string;
  side: "left" | "right";
  /** It is open, and a press closes it, or shows its next picture. */
  open?: "last" | "more";
  seen?: boolean;
  /** The one that helps most now. */
  next?: boolean;
}

export default function SidePoints({
  points,
  onPress,
}: {
  points: readonly SidePoint[];
  onPress(id: string): void;
}) {
  return (["left", "right"] as const).map((side) => (
    <div key={side} className="tw-points b-over" data-side={side}>
      {points
        .filter((p) => p.side === side)
        .map(({ id, name, drawing, open, seen, next }) => (
          <div key={id} data-next={next || undefined} data-seen={seen || undefined}>
            <button type="button" aria-label={name} aria-expanded={!!open} onClick={() => onPress(id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  data-turns={open === "more" || undefined}
                  d={open === "more" ? MORE : open ? CLOSE : drawing}
                />
              </svg>
            </button>
            <span aria-hidden="true">{name}</span>
          </div>
        ))}
    </div>
  ));
}
