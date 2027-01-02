import type { Plan, PlanPart } from "@brainy/world/electric";
import { paintOf } from "@brainy/world/electric";
import type { Street } from "../logic";
import { opening } from "../logic";
import { firstPlan, plans } from "./plan";

/** The circuit as lines on a page, for a device that can't show the street. The same plan as on the wall. */
export function Flat({ street }: { street: Street }) {
  const { scene, lesson, closed } = street;
  const { boards, live } = lesson.wall;
  const first = scene === "first";
  const plan: Plan | undefined = first
    ? firstPlan(opening(closed))
    : scene === "meet"
      ? firstPlan(street.shown)
      : boards[0] && plans(lesson.example?.exercise ?? lesson.exercise)(boards[0]);
  if (!plan) return null;
  const on = first ? closed : scene === "meet" || live;
  return (
    <svg className="es-plan" viewBox={`-0.2 -0.2 ${plan.wide + 0.4} ${plan.high + 0.4}`} aria-hidden="true">
      {plan.lines.map((l) => (
        <path
          key={l.points.join(" ")}
          d={l.points.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("")}
          data-on={(on && l.on) || undefined}
        />
      ))}
      {plan.parts.map((p) => (
        <Part key={p.at.join(" ")} p={p} on={on && p.on} />
      ))}
    </svg>
  );
}
const signs: Record<Exclude<PlanPart["sign"], "bar">, string> = {
  battery: "M.12-.46V.46M-.12-.23V.23",
  lamp: "M.42 0A.42.42 0 1 1-.42 0A.42.42 0 1 1 .42 0M-.3-.3.3.3M-.3.3.3-.3",
  switch: "M-.45 0H.45",
  gap: "M-.45-.1V.1M.45-.1V.1",
  mark: "M0-.1V.1",
  meter: "M.46 0A.46.46 0 1 1-.46 0A.46.46 0 1 1 .46 0",
};
function Part({ p, on }: { p: PlanPart; on: boolean }) {
  const turn = `rotate(${(p.turn * 180) / Math.PI}) scale(${p.turned ? -1 : 1} ${p.mirror ? -1 : 1})`;
  return (
    <g transform={`translate(${p.at[0]} ${p.at[1]})`}>
      {p.sign === "bar" ? (
        <>
          <rect
            x="-.62"
            y="-.31"
            width="1.24"
            height=".62"
            rx=".09"
            transform={turn}
            fill={paintOf(p.name ?? "")}
          />
          <text>{p.name}</text>
        </>
      ) : (
        <path
          d={p.sign === "switch" && p.open ? "M-.45 0 .24-.5" : signs[p.sign]}
          transform={turn}
          data-on={on || undefined}
          data-sign={p.sign}
        />
      )}
      {p.sign === "meter" && <text>{p.name}</text>}
      {p.mark && (
        <text x={-p.out[0] * 0.72} y={-p.out[1] * 0.72}>
          {p.mark}
        </text>
      )}
    </g>
  );
}
