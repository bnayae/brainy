import { others } from "./others";
import { landAt, type Place } from "./places";
import { daysOf, fewestBetween, leaving, shownKm, speeds, type Vehicle } from "./roads";
import type { Plan, Weather } from "./trip";

/**
 * Legs that are made while one plays, so that it is never twice the same. The places and the lengths are facts and come from
 * the table (roads.ts). What changes is from where to where one goes, what the weather does to one of them, and the day.
 * The day is counted so that whoever finds the quickest way is home in time, and at least one of the others isn't.
 */

const HOME: Place = "haifa";
const GOAL = 80;
/** So many days one may have stayed somewhere on the way, at most. */
const RESTS = 8;
/** Nobody waits for longer than that for one ride, and what one counts is no longer either. In days. */
const LONG = 30;
/** Two that are closer than this, in kilometres, are so near on the globe that their ways run into each other. */
const NEAR = 4000;

/** What the weather can do, each with a number that is easy to divide by. */
const kinds: readonly Weather[] = [
  { by: "ship", kind: "wind", speed: 1000 },
  { by: "train", kind: "snow", speed: 500 },
  { by: "train", kind: "snow", speed: 250 },
  { by: "car", kind: "snow", speed: 250 },
];
/** At most one of it at sea and one on land. */
const weathers: readonly (readonly Weather[])[] = [
  [],
  ...kinds.map((w) => [w]),
  ...kinds.slice(1).map((w) => [kinds[0] as Weather, w]),
];

interface Step {
  by: Vehicle;
  to: Place;
}
/** The quickest way from home to there, that comes through none of these. */
function cameTo(to: Place, not: readonly Place[]): { days: number; steps: Step[] } | null {
  const best = new Map<Place, { days: number; steps: Step[] }>([[HOME, { days: 0, steps: [] }]]);
  const next: Place[] = [HOME];
  for (let at = next.shift(); at; at = next.shift()) {
    const here = best.get(at);
    for (const r of leaving(at)) {
      if (!here || not.includes(r.to)) continue;
      const days = here.days + daysOf(r);
      if (days >= (best.get(r.to)?.days ?? Number.POSITIVE_INFINITY)) continue;
      best.set(r.to, { days, steps: [...here.steps, { by: r.by, to: r.to }] });
      next.push(r.to);
    }
  }
  return best.get(to) ?? null;
}
/** Whether somebody who came and goes on like that has crossed the Pacific, and so goes round the world. */
function round(steps: readonly Step[], stops: readonly Place[]): boolean {
  const all = [HOME, ...steps.map((s) => s.to), ...stops.slice(1)];
  let at = stops.at(-1) as Place;
  while (at !== HOME) {
    const on = leaving(at).find((r) => daysOf(r) + fewestBetween(r.to, HOME) === fewestBetween(at, HOME));
    if (!on) return false;
    at = on.to;
    all.push(at);
  }
  return all.some((p, i) => {
    const q = all[i + 1];
    const far = (x: Place) => x === "san-francisco" || x === "callao";
    return !!q && ((p === "yokohama" && far(q)) || (q === "yokohama" && far(p)));
  });
}
interface Route {
  /** The two places between which one chooses, whichever of them comes first. */
  fork: string;
  stops: readonly [Place, Place, Place];
  came: readonly Step[];
  /** The days until one is there, and those that are left when one comes to the end of it. */
  since: number;
  left: number;
  /** All of it goes round the world. */
  round: boolean;
}
/** Two that lie close to each other: whoever came through one of them has been on that side already. */
const TWINS: readonly Place[] = ["halifax", "new-york"];
/** One may have come the short way, or to the east first, which is the only way without Italy. */
const PASTS: readonly (readonly Place[])[] = [[], ["brindisi"]];
function findRoutes(): Route[] {
  return others
    .filter((o) => o.ways.length > 1 && o.ways.every((w) => w.km > NEAR))
    .flatMap((o) =>
      (
        [
          [o.from, o.to],
          [o.to, o.from],
        ] as const
      ).flatMap(([a, b]) => {
        const on = leaving(b).filter((r) => r.to !== a);
        return on.flatMap((r) => {
          const c = r.to;
          // There one counts, so only one vehicle goes there.
          if (c === HOME || on.filter((q) => q.to === c).length > 1 || daysOf(r) > LONG) return [];
          const not: Place[] = [b, c, ...(TWINS.includes(b) ? TWINS : [])];
          const stops = [a, b, c] as const;
          const left = daysOf(r) + fewestBetween(c, HOME);
          return PASTS.flatMap((past) => {
            const came = cameTo(a, [...not, ...past]);
            if (!came) return [];
            const { steps, days } = came;
            return [{ fork: o.id, stops, came: steps, since: days, left, round: round(steps, stops) }];
          });
        });
      }),
    );
}
const nameOf = (w: readonly Weather[]) => w.map((x) => `${x.by}-${x.speed}`).join("+") || "calm";

function planOf(r: Route, weather: readonly Weather[], rest: number): Plan {
  const seen = [...r.came.map((s) => s.to), ...r.stops].flatMap((p) => landAt(p) ?? []);
  return {
    id: ["leg", ...r.stops, nameOf(weather), rest].join(" "),
    title: r.round ? `מסביב לעולם ב-${GOAL} יום` : `מסע של ${GOAL} יום`,
    home: HOME,
    lands: [...new Set(seen)],
    order: "given",
    goal: GOAL,
    leg: { stops: r.stops, came: r.came, rest, weather },
  };
}
export interface Made {
  plan: Plan;
  fork: string;
  /** The quickest one there. */
  best: Vehicle;
}
function make(): Made[] {
  const of = findRoutes().map((r) => ({ r, out: makeOf(r) }));
  const key = (r: Route) => r.stops.join(" ");
  const rounds = new Set(of.flatMap(({ r, out }) => (r.round && out.length ? [key(r)] : [])));
  // Round the world is nicer, wherever there is time for it. Two that came the same way are one.
  const names = new Set<string>();
  return of.flatMap(({ r, out }) =>
    !r.round && rounds.has(key(r))
      ? []
      : out.filter(({ plan }) => !names.has(plan.id) && !!names.add(plan.id)),
  );
}
function makeOf(r: Route): Made[] {
  const [a, b] = r.stops;
  const ways = leaving(a).filter((x) => x.to === b);
  return weathers.flatMap((weather) => {
    if (weather.some((w) => !ways.some((x) => x.by === w.by))) return [];
    const all = ways
      .map((x) => {
        const speed = weather.find((w) => w.by === x.by)?.speed ?? speeds[x.by];
        return { by: x.by, days: Math.ceil(shownKm(x) / speed) };
      })
      .sort((x, y) => x.days - y.days);
    const [best, next] = all;
    const most = all.at(-1)?.days ?? 0;
    // One of them is the quickest, and not only by a little.
    if (!best || !next || next.days - best.days < 2 || most > LONG) return [];
    const out: Made[] = [];
    for (let rest = 0; rest <= RESTS; rest++) {
      const may = GOAL - r.left - r.since - rest;
      if (best.days <= may && may < most)
        out.push({ plan: planOf(r, weather, rest), fork: r.fork, best: best.by });
    }
    return out;
  });
}
let all: Made[] | undefined;
/** Everything that can come out. */
export const made = (): readonly Made[] => {
  all ??= make();
  return all;
};
/** One that was made before, by its name. What doesn't fit the ways of today isn't there any more. */
export const madeAs = (id: string): Plan | undefined => made().find((m) => m.plan.id === id)?.plan;

/** Another leg, after this one: not between the same two places, and where it can be not with the same one in front. */
export function another(after: Plan | null, random: () => number): Plan {
  const stops = after?.leg?.stops.slice(0, 2);
  const was = made().find((m) => m.plan.id === after?.id);
  const fork = was?.fork ?? (stops ? null : "san-francisco halifax");
  const best = was?.best ?? "train";
  const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)] as T;
  const open = made().filter((m) => m.fork !== fork);
  // First where, then who is in front, and only then the rest of it, so that none of them comes more often.
  const there = pick([...new Set(open.map((m) => m.fork))]);
  const on = open.filter((m) => m.fork === there);
  const others_ = [...new Set(on.map((m) => m.best))];
  const front = pick(others_.length > 1 ? others_.filter((b) => b !== best) : others_);
  return pick(on.filter((m) => m.best === front)).plan;
}
