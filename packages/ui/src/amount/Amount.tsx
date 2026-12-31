import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { EACH, Finger, type Turn } from "./turn";

const steps = [10, 1, -10, -1] as const;
const nameOf = (n: number) => `${n > 0 ? "עוד" : "פחות"} ${Math.abs(n) === 1 ? "אחד" : "עשר"}`;

/**
 * The one way to set an amount, in every game: a circle with +10, −10, +1 and −1, and a ring around it. A number is
 * pressed, or held. A finger that goes around turns the ring: as the hands of a clock go it is more, and the other way it
 * is less, always at the same pace. `thumb`: in the place of the stick, for as long as an amount is set.
 */
export function Amount({
  name,
  value,
  onTurn,
  thumb,
  children,
}: {
  /** What is set, for a screen reader. */
  name: string;
  value: number;
  onTurn: Turn;
  thumb?: boolean;
  /** What stands in the middle, such as the amount itself where nothing else shows it. */
  children?: ReactNode;
}) {
  const turn = useRef(onTurn);
  turn.current = onTurn;
  const [finger] = useState(() => new Finger((by) => turn.current(by)));
  const knob = useRef<HTMLSpanElement>(null);
  const [turning, setTurning] = useState(false);
  useEffect(() => () => finger.stop(), [finger]);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const down = e.type === "pointerdown";
    if (down) e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / (box.width / 2) - 1;
    const y = 1 - (e.clientY - box.top) / (box.height / 2);
    if (down) finger.down(x, y);
    else finger.move(x, y);
    // The knob follows the finger, and while it turns it goes all the way to the ring.
    const far = Math.max(1, Math.hypot(x, y) / (finger.turning ? 0.72 : 0.5));
    if (knob.current)
      knob.current.style.transform = `translate(${(x / far) * 70}px, ${(-y / far) * 70}px) scale(${finger.turning ? 0.7 : 1})`;
    setTurning(finger.turning);
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerup") finger.up();
    else finger.stop();
    if (knob.current) knob.current.style.transform = "";
    setTurning(false);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: it is no part of a form, and every number in it is a button of its own
    <div
      className="b-amount b-over"
      data-thumb={thumb || undefined}
      data-turning={turning || undefined}
      role="group"
      aria-label={name}
      onPointerDown={move}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      // A button that was pressed with a mouse doesn't keep the keyboard, which plays the game.
      onMouseDown={(e) => e.preventDefault()}
    >
      <svg viewBox="-70 -70 140 140" aria-hidden="true">
        <g style={{ transform: `rotate(${value * EACH}deg)` }}>
          <circle className="b-amount-ones" r="65" pathLength={400} />
          <circle className="b-amount-tens" r="63.5" pathLength={400} />
          <path d="M0-69V-57" />
        </g>
        <path
          className="b-amount-ways"
          d="M22-37A43 43 0 0 1 37-22M38-30.500 37-22 29-24.500M-22-37A43 43 0 0 0-37-22M-38-30.500-37-22-29-24.500"
        />
      </svg>
      {steps.map((n) => (
        // The finger does the rest. This is the keyboard, and whoever hears the screen.
        <button
          key={n}
          type="button"
          data-by={n}
          aria-label={nameOf(n)}
          onClick={(e) => !e.detail && onTurn(n)}
        >
          {n > 0 ? `+${n}` : `−${-n}`}
        </button>
      ))}
      {children ?? <span ref={knob} />}
    </div>
  );
}
