import { SCALE } from "@brainy/world/potions";
import type { CSSProperties } from "react";
import type { Need, Task } from "../logic";
import type { Gauge as Now } from "./scene";
import { sideColour } from "./scene";
import { Drawn, lines } from "./signs";

/** One row: so many are needed, and so many there are. */
function Row({
  name,
  drawing,
  need,
  have,
}: {
  name: string;
  drawing: string;
  need: number;
  have: number | null;
}) {
  return (
    <div
      className="po-row"
      role="img"
      aria-label={`${name}: צריך ${need} מתוך 4${have === null ? "" : `, יש ${Math.floor(have)}`}`}
    >
      <Drawn d={drawing} />
      <span>{name}</span>
      <i className="po-cells">
        {[1, 2, 3, 4].map((n) => (
          <i
            key={n}
            data-need={n <= need || undefined}
            style={{ "--full": have === null ? 0 : Math.max(0, Math.min(1, have - n + 1)) } as CSSProperties}
          />
        ))}
      </i>
    </div>
  );
}
const BRIGHT =
  "M12 8a4 4 0 1 0 .01 0M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400";

/** How strong it has to shine and how long, and how it did. */
export const Needs = ({ need, have }: { need: Need; have: { bright: number; long: number } | null }) => (
  <div className="po-gauge">
    <Row name="חוזק" drawing={BRIGHT} need={need.bright} have={have?.bright ?? null} />
    <Row name="זמן" drawing={lines.waits} need={need.long} have={have?.long ?? null} />
  </div>
);

/** What is poured in, one after the other, a dot for each part. `done`: how many of them are in already. */
export function Pours({ pours, done }: { pours: readonly number[]; done: number }) {
  let before = 0;
  return (
    <ol className="po-pours" dir="ltr">
      {pours.map((p) => {
        const from = before;
        before += Math.abs(p);
        return (
          <li
            key={from}
            style={{ "--of": SCALE[sideColour(p > 0 ? "acid" : "base")] } as CSSProperties}
            aria-label={`${Math.abs(p)} ${p > 0 ? "חומצה" : "בסיס"}`}
          >
            <b>{Math.abs(p)}</b>
            <span>
              {Array.from({ length: Math.abs(p) }, (_, k) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: dots.
                <i key={k} data-in={from + k < done || undefined} />
              ))}
            </span>
            <small>{p > 0 ? "חומצה" : "בסיס"}</small>
          </li>
        );
      })}
    </ol>
  );
}
/** What stands under the words: what one goes by, and what one counts. */
export function Count({ task: t, now, runs, over }: { task: Task; now: Now; runs: boolean; over: boolean }) {
  const shown = runs || over;
  if (t.ask === "need") return <Needs need={t.need} have={shown ? now : null} />;
  if (t.ask === "left") return <Pours pours={t.pours} done={shown ? now.parts : 0} />;
  if (t.ask === "hid") return shown ? <Pours pours={[t.pour]} done={now.parts} /> : null;
  if (!shown) return null;
  if (t.ask === "when") return <output className="po-number">{now.beat}</output>;
  if (t.ask === "half" || t.ask === "water") return <output className="po-number">{now.number}</output>;
  return null;
}
