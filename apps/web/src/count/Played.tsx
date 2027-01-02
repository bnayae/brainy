import { Button } from "@brainy/ui";
import { titles, views } from "@brainy/world/town/places";
import { useState } from "react";
import { count, today } from "./count";
import { type Shown, weekOf } from "./week";
import { he } from "./words";
import "./played.css";

const drawings: Record<Shown, string> = {
  over: "m3 8.500 3.500 3.500L13 4.500",
  // A hill, for what was steep there, and not for who played.
  hard: "M2 12.500 6.500 5l2.700 4.200L10.800 7 14 12.500",
  peek: "M13 8H3.500M7 4 3 8l4 4",
  some: "M4 8h8",
};
/** More circles than this become a number. */
const MOST = 5;

/** How one played on this device in the last week: each place with its time, and how each visit ended. */
export function Played() {
  const [visits, setVisits] = useState(() => count.visits);
  const [asks, setAsks] = useState(false);
  const { rows, most } = weekOf(visits, today());
  const known = rows.filter((r) => titles[r.at]);
  return (
    <div className="pl">
      {known.length ? (
        <>
          {most && titles[most] && <h2>{he.most(titles[most])}</h2>}
          <p className="pl-each">{he.each}</p>
          <ul className="pl-places">
            {known.map((r) => (
              <li key={r.at}>
                {views[r.at] ? <img src={views[r.at]} alt="" /> : <i />}
                <h3>{titles[r.at]}</h3>
                <span className="pl-time">{he.minutes(Math.round(r.seconds / 60))}</span>
                <ul className="pl-ends">
                  {r.ends.map(({ end, times }) => (
                    <li key={end} data-end={end}>
                      <span role="img" aria-label={he.visits(times)}>
                        {Array.from({ length: Math.min(times, MOST) }, (_, i) => (
                          // biome-ignore lint/suspicious/noArrayIndexKey: they are all the same
                          <svg key={i} viewBox="0 0 16 16" aria-hidden="true">
                            <path d={drawings[end]} />
                          </svg>
                        ))}
                        {times > MOST && <bdi dir="ltr">+{times - MOST}</bdi>}
                      </span>
                      {he.ends[end]}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>{he.none}</p>
      )}
      <div className="pl-foot">
        {asks ? (
          <>
            <p role="status">{he.sure}</p>
            <Button
              look="quiet"
              onClick={() => {
                count.forget();
                setVisits(count.visits);
                setAsks(false);
              }}
            >
              {he.yes}
            </Button>
            <Button look="quiet" autoFocus onClick={() => setAsks(false)}>
              {he.no}
            </Button>
          </>
        ) : (
          <>
            <p>{he.stays}</p>
            {!!visits.length && (
              <Button look="quiet" onClick={() => setAsks(true)}>
                {he.drop}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
