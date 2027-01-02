import { useEffect, useReducer } from "react";
import { type Cross, HEADS, type Session, wholeOf } from "../logic";

export const names = ["הראש הנמוך", "הראש הגדול", "הראש הרחוק", "הראש השמאלי", "הראש הגבוה", "הראש העליון"];
const point = (k: number, r: number) =>
  `${(50 + Math.sin(k * Math.PI * 2) * r).toFixed(2)} ${(50 - Math.cos(k * Math.PI * 2) * r).toFixed(2)}`;
const slice = (from: number, long: number, r: number) =>
  `M${point(from, r)}A${r} ${r} 0 ${long > 0.5 ? 1 : 0} 1 ${point(from + long, r)}`;

/** The same sea without the 3D: who is down now, and the clock. Time goes on here by itself. */
export function Flat({ session, onTick }: { session: Session; onTick(dt: number): void }) {
  const [, again] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const t = performance.now();
      onTick(Math.min(0.2, (t - last) / 1000));
      last = t;
      again();
    }, 50);
    return () => clearInterval(id);
  }, [onTick]);
  const { state } = session;
  const { round, fed, mark, clock, arc } = state;
  if (round.kind === "feed")
    return (
      <div className="ms-heads b-over">
        {Array.from({ length: HEADS }, (_, i) => i)
          .filter((i) => round.order.includes(i))
          .map((i) => (
            <button
              key={i}
              type="button"
              aria-pressed={mark === i}
              aria-label={`${names[i]}${fed.includes(i) ? ", שבע" : ""}${session.down === i ? ", למטה" : ""}`}
              data-down={session.down === i || undefined}
              data-fed={fed.includes(i) || undefined}
              onClick={() => session.mark(i)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 9c3-5 12-5 16 1l-4 1 3 2-5 1c-4 2-9 1-10-5zM10 8.500v.1" />
              </svg>
            </button>
          ))}
      </div>
    );
  const r: Cross = round;
  const whole = wholeOf(r.beats);
  let at = 0;
  return (
    <svg className="ms-clock" viewBox="0 0 100 100" aria-hidden="true">
      {r.beats.map((b) => {
        const d = slice(at / whole, b.long / whole, 42);
        at += b.long;
        return <path key={at} d={d} data-does={b.does} />;
      })}
      {clock && <path d={slice(arc, r.crossing / whole, 32)} data-ours />}
      <path d={`M50 50L${point(session.part, 44)}`} data-hand />
    </svg>
  );
}
