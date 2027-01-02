import { useEffect, useRef } from "react";
import type { Side, Trip } from "../logic";
import { Drawn } from "./signs";

const WAYS: readonly { side: Side; name: string; drawing: string }[] = [
  { side: "more", name: "יותר ממטר", drawing: "M12 20V5M6 11l6-6 6 6" },
  { side: "less", name: "פחות ממטר", drawing: "M12 4v15M6 13l6 6 6-6" },
];
/** Two that one points at, right above the metre on the ruler and right under it. `at`: where the metre is on the page. */
export function Ways({
  trip,
  at,
  onGuess,
}: {
  trip: Trip;
  at: (() => { x: number; y: number; metre: number } | null) | null;
  onGuess(side: Side): void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef(at);
  now.current = at;
  const stands = !!at;
  useEffect(() => {
    if (!stands) return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const [it, { current }] = [now.current?.(), box];
      if (it && current)
        current.style.transform = `translate(${it.x + 0.33 * it.metre + 10}px, calc(${it.y}px - 50%))`;
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [stands]);
  return (
    <div className="ps-ways b-over" data-stands={stands || undefined} ref={box}>
      {WAYS.map(({ side, name, drawing }) => (
        <button
          key={side}
          type="button"
          aria-disabled={trip.guessed === side}
          onClick={() => trip.guessed !== side && onGuess(side)}
        >
          <i>
            <Drawn d={drawing} />
          </i>
          {name}
        </button>
      ))}
    </div>
  );
}
