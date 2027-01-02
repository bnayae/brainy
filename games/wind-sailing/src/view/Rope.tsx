import { type PointerEvent, useRef } from "react";
import type { Trim } from "../logic";
import { Hull } from "./signs";

/** The ring goes three quarters of the way around: from free, at its lower left, to pulled in, at its lower right. */
const [FROM, WHOLE] = [-135, 270];
const R = 50;
const at = (deg: number, r = R) => {
  const a = (deg * Math.PI) / 180;
  return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
};
const words: Record<Trim, string> = { good: "מלא", loose: "רפוי", tight: "מתוח מדי" };

/**
 * One rope, for one hand: a finger that goes around the circle as the hands of a clock go pulls its sail in, and the other
 * way lets it out. In the middle is the boat from above with this sail, and under it how the sail is now.
 */
export function Rope({
  which,
  name,
  rope,
  out,
  side,
  reads,
  onPull,
}: {
  which: "jib" | "main";
  name: string;
  /** From 0, free, to 1, pulled in all the way. */
  rope: number;
  /** How far out that holds the sail, in degrees, and on which side it is: 1 is right. */
  out: number;
  side: number;
  /** What the sail shows. Null: nobody says it any more, and one sees it on the sail itself. */
  reads: Trim | null;
  onPull(by: number): void;
}) {
  const last = useRef<number | null>(null);
  const turn = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - (box.left + box.width / 2);
    const y = e.clientY - (box.top + box.height / 2);
    // In the very middle a finger has no direction. It goes on from where it comes out.
    if (Math.hypot(x, y) < box.width * 0.16) {
      last.current = null;
      return;
    }
    const now = (Math.atan2(x, -y) * 180) / Math.PI;
    const was = last.current;
    last.current = now;
    if (was === null) return;
    const by = ((((now - was + 180) % 360) + 360) % 360) - 180;
    if (by) onPull(by / WHOLE);
  };
  const deg = FROM + rope * WHOLE;
  return (
    <div
      className="ws-rope b-over"
      data-which={which}
      data-reads={reads ?? undefined}
      role="slider"
      tabIndex={0}
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(rope * 100)}
      aria-valuetext={reads ? words[reads] : `${Math.round(rope * 100)}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        last.current = null;
        turn(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture?.(e.pointerId) && turn(e)}
      onKeyDown={(e) => {
        const by = { ArrowUp: 0.04, ArrowRight: 0.04, ArrowDown: -0.04, ArrowLeft: -0.04 }[e.key];
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        onPull(by);
      }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <svg viewBox="-62 -62 124 124" aria-hidden="true">
        <path className="ws-ring" d={`M${at(FROM)}A${R} ${R} 0 1 1 ${at(FROM + WHOLE)}`} />
        {rope > 0.005 && (
          <path
            className="ws-held"
            d={`M${at(FROM)}A${R} ${R} 0 ${rope * WHOLE > 180 ? 1 : 0} 1 ${at(deg)}`}
          />
        )}
        <g transform="scale(.94)">
          <Hull {...{ [which]: out }} side={side} />
        </g>
        <circle className="ws-knob" r="9" cx={at(deg).split(" ")[0]} cy={at(deg).split(" ")[1]} />
      </svg>
      <span aria-hidden="true">{reads ? words[reads] : ""}</span>
    </div>
  );
}
