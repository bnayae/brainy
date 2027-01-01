import type { ReactNode } from "react";

/** A door that stands open, and the floor before it. */
const door =
  "M14 41V9.500A2.500 2.500 0 0 1 16.500 7h15A2.500 2.500 0 0 1 34 9.500V41M8 41h32M14 9l11.500 4v31.500L14 41M21 27.500v2";
/** From the one where one is over to the next one. It isn't the arrow that means once more. */
const round =
  "M5 13.800C5.600 8.600 9 6 12.600 6c3.600 0 5.900 2.400 6.400 6.600M14.900 10.600l4.300 3.300 2.700-4.700M5 18.600v.1M19 18.600v.1";

/**
 * The button at whatever leads to another place, the same for all of them. It is there from every side of it, and whoever
 * likes to just walks in. `tool`: it has to be opened first, so its drawing is there before the door. `beside`: what one
 * does here has the large button, and the door stands small over it. `onNext`: there are others close by, and the arrow
 * goes from one to the next.
 */
export function Door({
  name,
  ready,
  tool,
  beside,
  next,
  onPress,
  onNext,
}: {
  /** For a screen reader, and so is the one of the arrow. */
  name: string;
  /** False: what is behind it isn't on this device yet. */
  ready: boolean;
  tool?: ReactNode;
  beside?: boolean;
  next?: string;
  onPress(): void;
  onNext?(): void;
}) {
  return (
    <div className="b-doors b-over" data-beside={beside || undefined}>
      <button
        type="button"
        className="b-door"
        data-tool={!!tool || undefined}
        aria-label={name}
        aria-disabled={!ready}
        onClick={onPress}
      >
        {tool ?? (
          <svg viewBox="0 0 48 48" aria-hidden="true" strokeWidth="3.200">
            <path d={door} />
          </svg>
        )}
      </button>
      {onNext && (
        <button type="button" className="b-door-next" aria-label={next ?? "למעבר הבא"} onClick={onNext}>
          <svg viewBox="0 0 24 24" aria-hidden="true" strokeWidth="1.800">
            <path d={round} />
          </svg>
        </button>
      )}
    </div>
  );
}
