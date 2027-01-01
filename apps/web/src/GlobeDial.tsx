import type { Dial } from "@brainy/world/town";
import { type PointerEvent, type Ref, useImperativeHandle, useRef } from "react";

/** Where on the ring its knob is when the globe isn't turned, in degrees, as the hands of a clock go from the right side. */
const FIRST = 54;
/** How far the ring is from the edge of the globe: a part of it, and pixels of the page. */
const OFF = [1.03, 21] as const;
/** From how far a finger takes the knob. Elsewhere on the ring the globe turns to where it was touched. */
const HOLDS = 34;
const between = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;
const ticks = Array.from({ length: 24 }, (_, i) => i);

export interface DialHandle {
  /** In every picture: where the globe is now. It goes straight to the page, and React has nothing to do. */
  put(dial: Dial): void;
  /** Gives the finger on the ring away, to whoever needs two of them. Null: there is none. */
  give(): { id: number; x: number; y: number } | null;
}
/**
 * The ring around the globe, thin like every control over the world. A finger that goes round it turns the globe, and so
 * does a touch on it. The mark in the globe shows what the button would choose.
 */
export function GlobeDial({
  handle,
  onSpin,
  onSecond,
}: {
  handle: Ref<DialHandle>;
  /** A finger came down on the ring. True: another one is on the globe already, and the two belong together. */
  onSecond?(e: globalThis.PointerEvent): boolean;
  onSpin(by: number, slowly?: boolean): void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const ring = useRef<SVGGElement>(null);
  const mark = useRef<SVGGElement>(null);
  const lines = useRef<SVGPathElement>(null);
  const line = useRef<SVGCircleElement>(null);
  const hand = useRef<SVGCircleElement>(null);
  const now = useRef({ x: 0, y: 0, r: 0, turn: 0 });
  const held = useRef<{ id: number; angle: number; moves: boolean; x: number; y: number } | null>(null);
  useImperativeHandle(
    handle,
    () => ({
      give() {
        const h = held.current;
        held.current = null;
        return h && { id: h.id, x: h.x, y: h.y };
      },
      put({ x, y, r, turn, show, ring: much, mark: [a, b] }) {
        const s = svg.current;
        if (!s) return;
        const gone = show < 0.02;
        s.style.visibility = gone ? "hidden" : "";
        if (gone) {
          now.current.r = 0;
          return;
        }
        s.style.opacity = show.toFixed(3);
        const far = r * OFF[0] + OFF[1];
        const old = now.current;
        if (Math.abs(old.r - far) > 0.2) {
          for (const c of [line.current, hand.current]) c?.setAttribute("r", far.toFixed(1));
          lines.current?.setAttribute(
            "d",
            ticks
              .map((i) => {
                const t = (i / 24) * 2 * Math.PI;
                const in_ = far - (i % 6 ? 4 : 8);
                const on = (k: number) => `${(Math.cos(t) * k).toFixed(1)} ${(Math.sin(t) * k).toFixed(1)}`;
                return `M${on(far)}L${on(in_)}`;
              })
              .join(""),
          );
          ring.current?.querySelectorAll("[data-knob]").forEach((c) => {
            c.setAttribute("cx", far.toFixed(1));
          });
          old.r = far;
        }
        Object.assign(old, { x, y, turn });
        // Near by the globe is larger than the picture, and so would its ring be.
        if (ring.current) {
          ring.current.style.opacity = much.toFixed(3);
          ring.current.style.visibility = much < 0.05 ? "hidden" : "";
        }
        ring.current?.setAttribute(
          "transform",
          `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(FIRST + turn).toFixed(2)})`,
        );
        mark.current?.setAttribute("transform", `translate(${a.toFixed(1)} ${b.toFixed(1)})`);
        s.setAttribute("aria-valuenow", String(Math.round(((turn % 360) + 360) % 360)));
      },
    }),
    [],
  );
  /** Where a finger is on the ring, in degrees. */
  const angle = (e: PointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    const { x, y } = now.current;
    return (Math.atan2(e.clientY - (box?.top ?? 0) - y, e.clientX - (box?.left ?? 0) - x) * 180) / Math.PI;
  };
  const down = (e: PointerEvent<SVGCircleElement>) => {
    if (onSecond?.(e.nativeEvent)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = angle(e);
    const { r, turn } = now.current;
    const off = between(FIRST + turn, at);
    const near = Math.abs(off) * (Math.PI / 180) * r < HOLDS;
    held.current = { id: e.pointerId, angle: at, moves: near, x: e.clientX, y: e.clientY };
    if (!near) onSpin(off, true);
  };
  const move = (e: PointerEvent<SVGCircleElement>) => {
    const h = held.current;
    if (h?.id !== e.pointerId) return;
    h.x = e.clientX;
    h.y = e.clientY;
    const at = angle(e);
    const by = between(h.angle, at);
    // Touched elsewhere: it turns with the finger only after the finger has really moved.
    if (!h.moves && Math.abs(by) < 4) return;
    h.moves = true;
    h.angle = at;
    onSpin(by);
  };
  const up = () => {
    held.current = null;
  };
  return (
    <svg
      ref={svg}
      className="tw-dial"
      style={{ visibility: "hidden" }}
      // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: a ring that is turned has no element of its own
      role="slider"
      tabIndex={0}
      aria-label="לסובב את הגלובוס"
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={0}
    >
      <g ref={ring}>
        <circle ref={line} className="tw-dial-line" />
        <path ref={lines} className="tw-dial-line" />
        <circle
          ref={hand}
          className="tw-dial-hand"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        <circle data-knob className="tw-dial-knob" r="9.5" />
      </g>
      <g ref={mark} className="tw-dial-mark">
        <circle r="9" />
        <path d="M0-14V-6M0 14V6M-14 0H-6M14 0H6" />
      </g>
    </svg>
  );
}
