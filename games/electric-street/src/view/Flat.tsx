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
          data-maybe={l.maybe || undefined}
        />
      ))}
      {plan.parts.map((p) => (
        <Part key={p.at.join(" ")} p={p} on={on && p.on} />
      ))}
    </svg>
  );
}
const signs: Record<Exclude<PlanPart["sign"], "bar" | "thin">, string> = {
  battery: "M.12-.46V.46M-.12-.23V.23",
  lamp: "M.42 0A.42.42 0 1 1-.42 0A.42.42 0 1 1 .42 0M-.3-.3.3.3M-.3.3.3-.3",
  switch: "M-.45 0H.45",
  gap: "M-.45-.1V.1M.45-.1V.1",
  mark: "M0-.1V.1",
  meter: "M.46 0A.46.46 0 1 1-.46 0A.46.46 0 1 1 .46 0",
  resistor: "M-.55-.24H.55V.24H-.55Z",
  fuse: "M-.55-.28H.55V.28H-.55ZM-.55 0H.55",
  maybe: "M0-.1V.1",
};
/** As many waves as it is long, and as many lines as there are wires. */
const thin = ({ long = 1, strands = 1, half }: PlanPart) =>
  Array.from({ length: strands }, (_, j) => {
    const w = (long * 3 * 0.25) / 2;
    return `M${-half} 0L${-w} ${(j - (strands - 1) / 2) * 0.27}${"q.0625-.2.125 0t.125 0".repeat(long * 3)}L${half} 0`;
  }).join("");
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
          d={p.sign === "thin" ? thin(p) : p.sign === "switch" && p.open ? "M-.45 0 .24-.5" : signs[p.sign]}
          transform={turn}
          data-on={on || undefined}
          data-sign={p.sign}
        />
      )}
      {p.sign === "meter" && <text>{p.name}</text>}
      {p.sign === "lamp" && p.name && (
        <text x="1" y=".56">
          {p.name}
        </text>
      )}
      {(p.sign === "resistor" || p.sign === "fuse" || p.sign === "thin" || p.sign === "battery") &&
        p.name && (
          <text x={p.out[0] * 0.86} y={p.out[1] * 0.66}>
            {p.name}
          </text>
        )}
      {p.mark && (
        <text x={-p.out[0] * 0.72} y={-p.out[1] * 0.72}>
          {p.mark}
        </text>
      )}
    </g>
  );
}
