import { type ButtonHTMLAttributes, type PointerEvent, type ReactNode, useRef } from "react";

export function Button({ look, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: "quiet" }) {
  return <button type="button" {...rest} className="b-button" data-look={look} />;
}

/** The frame around every game and screen: the way out is always in the same place. */
export function Frame({
  title,
  onBack,
  full,
  aside,
  children,
}: {
  title: string;
  onBack?: () => void;
  /** The content fills the whole screen, and the way out lies over it. For games that take place in the world. */
  full?: boolean;
  /** Stands at the other end of the header, such as the button for the sound. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="b-frame" data-full={full || undefined}>
      <header>
        {onBack && (
          <Button look="quiet" onClick={onBack}>
            <span className="b-arrow" aria-hidden="true" />
            חזרה
          </Button>
        )}
        <h1>{title}</h1>
        {aside && <div className="b-aside">{aside}</div>}
      </header>
      <main className="b-stack">{children}</main>
    </div>
  );
}

/** One bar, or a few separate steps when there are only a few. */
export function Progress({
  label,
  value,
  max,
  steps,
}: {
  label: string;
  value: number;
  max: number;
  steps?: boolean;
}) {
  return (
    <div
      className="b-progress"
      data-steps={steps || undefined}
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      {steps ? (
        Array.from({ length: max }, (_, i) => i).map((i) => <i key={i} data-on={i < value || undefined} />)
      ) : (
        <span style={{ width: `${max ? (100 * value) / max : 0}%` }} />
      )}
    </div>
  );
}

/** How far a thumb goes until the stick is all the way, and how far the knob follows it, in pixels. */
const REACH = 50;
const TRAVEL = 36;
/**
 * The one stick of every game where someone runs: under the left thumb, always in the same place. x goes right and y
 * goes forward, from -1 to 1. It shows only on a touch screen, so the keyboard has to do the same.
 */
export function Stick({ onMove }: { onMove(x: number, y: number): void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - box.left - box.width / 2) / REACH;
    let y = (e.clientY - box.top - box.height / 2) / REACH;
    const far = Math.max(1, Math.hypot(x, y));
    x /= far;
    y /= far;
    if (knob.current) knob.current.style.transform = `translate(${x * TRAVEL}px, ${y * TRAVEL}px)`;
    onMove(x, -y);
  };
  const stop = () => {
    if (knob.current) knob.current.style.transform = "";
    onMove(0, 0);
  };
  return (
    <div
      className="b-stick"
      aria-hidden="true"
      onPointerDown={move}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      <span ref={knob} />
    </div>
  );
}

/**
 * The one button of every game where someone does something: under the right thumb, across from the stick. It shows a
 * drawing of the action and no words. While it isn't `ready` it can still be pressed, so the game can say what is missing.
 */
export function Action({
  name,
  ready,
  onPress,
  children,
}: {
  /** For a screen reader. */
  name: string;
  ready: boolean;
  onPress(): void;
  /** The drawing: an svg that uses currentColor. */
  children: ReactNode;
}) {
  return (
    <button type="button" className="b-action" aria-label={name} aria-disabled={!ready} onClick={onPress}>
      {children}
    </button>
  );
}
