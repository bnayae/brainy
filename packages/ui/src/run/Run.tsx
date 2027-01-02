import { type PointerEvent, useEffect, useRef, useState } from "react";
import { type Swipe, Thumb } from "./swipe";

/** Somebody who runs, who goes up a wall, and who lets go of one. */
const draws = {
  runs: "M12.900 4.600a1.900 1.900 0 1 0 3.800 0a1.900 1.900 0 1 0-3.800 0M13 8.300l-2.300 5M12.600 9l4.700 1.700M12.600 9l-4.700-.600M10.700 13.300l4.300 1.500 .500 4.700M10.700 13.300l-3 3.500-4.200-.400",
  climbs:
    "M4.500 3v18M14 7.200a1.900 1.900 0 1 0 3.800 0a1.900 1.900 0 1 0-3.800 0M14 10.800l-1.400 4.400M14 10.800l-4.300-1.200-2.700-3.400M14 11l-3.600 1.400-3.400-.600M12.600 15.200l-3.400.200-2.200 2.600M12.600 15.200l1.700 3-1.500 3",
  off: "M4.500 3v18M9 8c5-2 9 1 9.500 8M15.300 13.600l3.200 2.900 2.600-3.400",
};
const names = { runs: "לקפוץ", climbs: "לטפס", off: "לרדת מהקיר" };
/** The fine arrows round it: what a swipe can do. */
const arrows = {
  up: "M6 14.500l6-6 6 6",
  down: "M6 9.500l6 6 6-6",
  left: "M14.500 6l-6 6 6 6",
  right: "M9.500 6l6 6-6 6",
};
/** How long the arrows stay after the first swipe, so that one sees the others too, in milliseconds. */
const STAYS = 6000;
const KEY = "brainy.swiped";
const knows = () => {
  try {
    return !!localStorage.getItem(KEY);
  } catch {
    return false;
  }
};

/**
 * The button for running, the same wherever somebody runs: beside the action, under the right thumb, and never the only
 * way to anything. Held it runs, a short touch jumps, and a swipe from it up, down or to a side is a jump, a roll and a
 * somersault. It shows only on a touch screen, so the keyboard has to do the same.
 */
export function Run({
  can,
  onRun,
  onDoes,
}: {
  /** What a touch does here instead of a jump: up a wall, or off it. */
  can?: "climbs" | "off" | null;
  onRun(on: boolean): void;
  onDoes(ask: Swipe): void;
}) {
  const [held, setHeld] = useState(false);
  const [teaches, setTeaches] = useState(() => !knows());
  const [did, setDid] = useState<keyof typeof arrows | null>(null);
  const thumb = useRef<{ id: number; x: number; y: number; is: Thumb } | null>(null);
  // Taken away under a thumb, it is let go.
  const last = useRef(onRun);
  last.current = onRun;
  useEffect(() => () => last.current(false), []);
  useEffect(() => {
    if (!did) return;
    const over = setTimeout(() => setDid(null), 320);
    return () => clearTimeout(over);
  }, [did]);
  const learned = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(learned.current), []);

  const does = (ask: Swipe | null, aside = 0) => {
    if (!ask) return;
    onDoes(ask);
    if (ask === "tap") return;
    setDid(ask === "aside" ? (aside < 0 ? "left" : "right") : ask);
    if (!teaches || learned.current) return;
    learned.current = setTimeout(() => setTeaches(false), STAYS);
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      // It isn't kept: the arrows are there again the next time.
    }
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button || thumb.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    e.currentTarget.setPointerCapture(e.pointerId);
    thumb.current = { id: e.pointerId, x, y, is: new Thumb(e.clientX - x, e.clientY - y, e.timeStamp) };
    setHeld(true);
    onRun(true);
  };
  const go = (e: PointerEvent<HTMLButtonElement>, lifts: boolean) => {
    const at = thumb.current;
    if (at?.id !== e.pointerId) return;
    const [x, y] = [e.clientX - at.x, e.clientY - at.y];
    if (lifts) return does(at.is.lift(x, y, e.timeStamp), x);
    // On a slow phone one event stands for many, and a swipe is known by every point of it.
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of all.length ? all : [e])
      does(at.is.move(p.clientX - at.x, p.clientY - at.y, p.timeStamp), p.clientX - at.x);
  };
  const stop = (e: PointerEvent<HTMLButtonElement>) => {
    if (thumb.current?.id !== e.pointerId) return;
    thumb.current = null;
    setHeld(false);
    onRun(false);
  };
  const way = can ?? "runs";
  return (
    <div className="b-run b-over" data-held={held || undefined} data-teaches={teaches || undefined}>
      {Object.entries(arrows).map(([to, d]) => (
        <svg key={to} viewBox="0 0 24 24" aria-hidden="true" data-to={to} data-did={did === to || undefined}>
          <path d={d} />
        </svg>
      ))}
      <button
        type="button"
        aria-label={names[way]}
        onPointerDown={down}
        onPointerMove={(e) => go(e, false)}
        onPointerUp={(e) => {
          go(e, true);
          stop(e);
        }}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        // A finger did it already. This is the keyboard, and whoever hears the screen.
        onClick={(e) => e.detail || onDoes("tap")}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={draws[way]} />
        </svg>
      </button>
    </div>
  );
}
