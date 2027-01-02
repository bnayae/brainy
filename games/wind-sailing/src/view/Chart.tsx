import { type PointerEvent, useEffect, useReducer } from "react";
import { type Session, type Spot, THERE } from "../logic";
import { Hull } from "./signs";
import type { Trip } from "./trip";

/** The same sea without the 3D, as a map from above. Time goes on here by itself. */
export function Chart({
  session,
  trip,
  onTick,
  onWater,
}: {
  session: Session;
  trip: Trip;
  onTick(dt: number): void;
  onWater(at: Spot): void;
}) {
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
  const { round, mark, legs, phase, shown } = session.state;
  const { start, goal, banks } = round;
  const [top, low] = [Math.min(start.z, goal.z) - 5, Math.max(start.z, goal.z) + 8];
  const [left, wide] = [banks[0] - 2, banks[1] - banks[0] + 4];
  const at = trip.at;
  const wind = (trip.wind * Math.PI) / 180;
  const path = (way: readonly Spot[]) =>
    way.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join("");
  const touch = (e: PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const m = svg.getScreenCTM?.();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    onWater({ x: p.x, z: p.y });
  };
  const [cx, cz] = [left + wide * 0.16, top + 6];
  return (
    <svg
      className="ws-chart"
      viewBox={`${left} ${top} ${wide} ${low - top}`}
      onPointerDown={touch}
      aria-hidden="true"
    >
      <path className="ws-bank" d={`M${banks[0]} ${top}V${low}M${banks[1]} ${top}V${low}`} />
      <path
        className="ws-breeze"
        d={`M${cx - Math.sin(wind) * 3} ${cz - Math.cos(wind) * 3}L${cx + Math.sin(wind) * 3} ${cz + Math.cos(wind) * 3}`}
        markerEnd="url(#ws-tip)"
      />
      <marker id="ws-tip" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="5" markerHeight="5" orient="auto">
        <path d="M0 0 8 4 0 8Z" />
      </marker>
      <circle className="ws-goal" cx={goal.x} cy={goal.z} r={THERE * 0.6} />
      {phase === "shows" && shown && <path className="ws-leg" d={path(shown.path)} />}
      {phase === "plans" && mark && (
        <>
          <path className="ws-leg" data-bad={!legs[0] || undefined} d={path([start, mark])} />
          <path className="ws-leg" data-bad={!legs[1] || undefined} d={path([mark, goal])} />
        </>
      )}
      <g transform={`translate(${at.x} ${at.z}) rotate(${-at.turn}) scale(.085)`}>
        <Hull />
      </g>
    </svg>
  );
}
