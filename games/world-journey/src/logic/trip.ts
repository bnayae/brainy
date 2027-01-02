import { z } from "@brainy/game-sdk";
import { isLand, isPlace, type Land, landAt, lands, type Place, places } from "./places";
import { daysOf, fewestBetween, leaving, shownKm, speeds, type Vehicle, vehicles } from "./roads";

/** What the weather does to one vehicle for a while: how far it goes in a day now. */
export interface Weather {
  by: Vehicle;
  kind: "snow" | "wind";
  speed: number;
}
/** One leg of a journey, made while one plays (legs.ts): between the first two one chooses, and on to the third one counts. */
export interface Made {
  stops: readonly [Place, Place, Place];
  /** How one came to the first of them, and how many days one stayed somewhere on the way. */
  came: readonly { by: Vehicle; to: Place }[];
  rest: number;
  /** Only where one chooses. */
  weather: readonly Weather[];
}
/** What a journey asks for. */
export interface Plan {
  id: string;
  title: string;
  home: Place;
  lands: Land[];
  /** `given`: the countries are visited in the order of the list. `free`: the player decides. */
  order: "given" | "free";
  /** In how many days it is hoped to be back. Who takes longer has still made the journey. */
  goal: number;
  /** One begins in the middle of it: this much was travelled already. */
  begun?: { aim: Aim; by: Vehicle }[];
  /** And this country is the end of it. The way home from there is only counted. */
  until?: Land;
  leg?: Made;
}
/** Where the player is going now: one of the countries, or home. */
export type Aim = Land | "home";
export interface Leg {
  aim: Aim;
  by: Vehicle;
  from: Place;
  to: Place;
  /** The length as the player sees it. */
  km: number;
  /** How many of them it goes in a day. */
  speed: number;
  days: number;
}
export interface Trip {
  plan: Plan;
  at: Place;
  aim: Aim | null;
  /** The countries of the list that were visited, in the order they were. */
  seen: Land[];
  legs: Leg[];
}
export type Choice = Omit<Leg, "aim" | "from">;

export const newTrip = (plan: Plan): Trip => ({ plan, at: plan.home, aim: null, seen: [], legs: [] });
export const daysSoFar = (t: Trip) => t.legs.reduce((sum, l) => sum + l.days, t.plan.leg?.rest ?? 0);
/** How many of the three places of a made leg one has passed, without the first. */
const passed = (t: Trip) => t.legs.length - (t.plan.leg?.came.length ?? 0);
/** The place where it ends, as far as it is played. */
export const endOf = ({ leg, until, home }: Plan): Place => leg?.stops[2] ?? (until ? lands[until] : home);
const unseen = (t: Trip) => t.plan.lands.filter((l) => !t.seen.includes(l));
export const isOver = (t: Trip) => unseen(t).length === 0 && t.at === t.plan.home;
/** How many days over the goal, or 0. */
export const lateBy = (t: Trip) => Math.max(0, daysSoFar(t) - t.plan.goal);
const placeOf = (plan: Plan, aim: Aim) => (aim === "home" ? plan.home : lands[aim]);

/** Where one may go next: home only when everything was visited. */
export function aims(t: Trip): Aim[] {
  if (t.plan.leg) return arrived(t) ? [] : ["home"];
  if (isOver(t)) return [];
  const rest = unseen(t);
  if (rest.length === 0) return ["home"];
  return t.plan.order === "given" ? rest.slice(0, 1) : rest;
}
/** The player found the next place on the globe. It may change on the way. */
export const aimAt = (t: Trip, aim: Aim): Trip => (aims(t).includes(aim) ? { ...t, aim } : t);

/**
 * What can take the player on from here, one way for each vehicle that passes: the one that gets there soonest with it.
 * Each of them gets nearer, so whoever goes on always arrives, whatever they choose.
 */
export function choices(t: Trip): Choice[] {
  if (!t.aim) return [];
  const { leg } = t.plan;
  if (leg) {
    const i = passed(t);
    const to = leg.stops[i + 1];
    const on = leaving(t.at).filter((r) => r.to === to);
    return vehicles.flatMap((by) => {
      const r = on.find((x) => x.by === by);
      if (!r) return [];
      const speed = (i === 0 && leg.weather.find((w) => w.by === by)?.speed) || speeds[by];
      const km = shownKm(r);
      return [{ by, to: r.to, km, speed, days: Math.ceil(km / speed) }];
    });
  }
  const end = placeOf(t.plan, t.aim);
  const now = fewestBetween(t.at, end);
  const on = leaving(t.at).filter((r) => fewestBetween(r.to, end) < now);
  const whole = (r: (typeof on)[number]) => daysOf(r) + fewestBetween(r.to, end);
  return vehicles.flatMap((by) => {
    const [best] = on.filter((r) => r.by === by).sort((a, b) => whole(a) - whole(b));
    return best ? [{ by, to: best.to, km: shownKm(best), speed: speeds[by], days: daysOf(best) }] : [];
  });
}
function start(plan: Plan, { came, stops }: Made): Trip {
  let at: Place = plan.home;
  const legs = came.map(({ by, to }): Leg => {
    const way = leaving(at).find((r) => r.by === by && r.to === to);
    if (!way) throw new Error(`No way from ${at} to ${to}`);
    const from = at;
    at = to;
    return { aim: "home", by, from, to, km: shownKm(way), speed: speeds[by], days: daysOf(way) };
  });
  const seen = [...came.map((c) => c.to)].flatMap((p) => landAt(p) ?? []);
  return { plan, at: stops[0], aim: "home", seen: [...new Set(seen)], legs };
}
/** The trip as it is at the beginning: at home, or in the middle where the plan begins there. */
export function begin(plan: Plan): Trip {
  if (plan.leg) return start(plan, plan.leg);
  let t = newTrip(plan);
  for (const { aim, by } of plan.begun ?? []) t = go(aimAt(t, aim), by);
  const [next] = aims(t);
  return t.aim || !next ? t : aimAt(t, next);
}
/** Whether all of it was travelled, or as much of it as is asked. */
export const arrived = (t: Trip) =>
  t.plan.leg ? passed(t) >= 2 : t.plan.until ? t.seen.includes(t.plan.until) : isOver(t);
/** The day on which one is back, when from now on the right vehicle is taken every time. */
export function homeBy(t: Trip): number {
  let on = t;
  if (t.plan.leg) {
    for (let [best] = soonest(on); best; [best] = soonest(on)) on = go(on, best.by);
    return daysSoFar(on) + fewestBetween(on.at, t.plan.home);
  }
  for (let [next] = on.aim ? [on.aim] : aims(on); next; [next] = on.aim ? [on.aim] : aims(on)) {
    on = aimAt(on, next);
    const [best] = soonest(on);
    if (!best) return Number.POSITIVE_INFINITY;
    on = go(on, best.by);
  }
  return daysSoFar(on);
}
/** What can take the player on, the one that gets to the end of the way soonest first. */
export function soonest(t: Trip): Choice[] {
  if (!t.aim) return [];
  const end = t.plan.leg ? null : placeOf(t.plan, t.aim);
  const whole = (c: Choice) => c.days + (end ? fewestBetween(c.to, end) : 0);
  return choices(t).sort((a, b) => whole(a) - whole(b));
}
/** Goes there. A country of the list that is on the way was visited too. */
export function go(t: Trip, by: Vehicle): Trip {
  const way = choices(t).find((c) => c.by === by);
  if (!way || !t.aim) return t;
  const land = landAt(way.to);
  const seen = land && unseen(t).includes(land) ? [...t.seen, land] : t.seen;
  const there = t.plan.leg ? passed(t) >= 1 : way.to === placeOf(t.plan, t.aim);
  return {
    ...t,
    at: way.to,
    aim: there ? null : t.aim,
    seen,
    legs: [...t.legs, { aim: t.aim, from: t.at, ...way }],
  };
}

/** Goes back to the beginning of a leg, to try another way from there. What was before it stays. */
export function backTo(t: Trip, leg: number): Trip {
  const again = t.legs[leg];
  if (!again) return t;
  const made = t.plan.leg;
  let back = made ? begin(t.plan) : newTrip(t.plan);
  for (const l of t.legs.slice(made?.came.length ?? 0, leg)) back = go({ ...back, aim: l.aim }, l.by);
  return { ...back, aim: again.aim };
}
/** The legs where another vehicle would have brought the player sooner, and how many days sooner. */
export function shortcuts(t: Trip): { leg: number; by: Vehicle; saves: number }[] {
  return t.legs.flatMap((l, leg) => {
    const then = backTo(t, leg);
    const end = placeOf(t.plan, l.aim);
    const whole = (c: Pick<Leg, "days" | "to">) => c.days + fewestBetween(c.to, end);
    const [best] = choices(then).sort((a, b) => whole(a) - whole(b));
    const saves = best ? whole(l) - whole(best) : 0;
    return best && saves > 0 ? [{ leg, by: best.by, saves }] : [];
  });
}

/** The days of a journey in this order, when the right vehicle is taken every time. */
function daysInOrder(plan: Plan, order: Land[]): number {
  let t = newTrip({ ...plan, order: "free" });
  for (const aim of [...order, "home"] as Aim[]) {
    // It may have been on the way to another one.
    t = aimAt(t, aim);
    while (t.aim) {
      const end = placeOf(plan, t.aim);
      const whole = (c: Choice) => c.days + fewestBetween(c.to, end);
      const [best] = choices(t).sort((a, b) => whole(a) - whole(b));
      if (!best) return Number.POSITIVE_INFINITY;
      t = go(t, best.by);
    }
  }
  return daysSoFar(t);
}
const orders = <T>(of: T[]): T[][] =>
  of.length < 2 ? [of] : of.flatMap((x) => orders(of.filter((y) => y !== x)).map((rest) => [x, ...rest]));
/** The fewest days, and the days of the worst order that one may choose, always with the right vehicle. */
export function spanOf(plan: Plan): { fewest: number; most: number } {
  const all = (plan.order === "given" ? [plan.lands] : orders(plan.lands)).map((o) => daysInOrder(plan, o));
  return { fewest: Math.min(...all), most: Math.max(...all) };
}

/** Checks a journey, also one from outside the repository. One whose goal can't be met is refused. */
export const plan: z.ZodType<Plan> = z
  .object({
    id: z.string().min(1).max(48),
    title: z.string().min(1).max(60),
    home: z.string().refine(isPlace, `home must be one of ${Object.keys(places).join(", ")}`),
    lands: z
      .array(z.string().refine(isLand, `a country must be one of ${Object.keys(lands).join(", ")}`))
      .min(1)
      .max(6),
    order: z.enum(["given", "free"]),
    goal: z.number().int().min(1).max(365),
    begun: z
      .array(z.object({ aim: z.union([z.literal("home"), z.string().refine(isLand)]), by: z.enum(vehicles) }))
      .max(40)
      .optional(),
    until: z.string().refine(isLand).optional(),
  })
  .refine((p) => new Set(p.lands).size === p.lands.length, "a country is in the list twice")
  .refine((p) => !p.lands.some((l) => lands[l] === p.home), "home can't be one of the countries to visit")
  .refine((p) => spanOf(p).fewest <= p.goal, "nobody can be back in so few days")
  .refine((p) => !p.until || p.lands.includes(p.until), "it can't end in a country that isn't in the list")
  .refine((p) => begin(p).legs.length === (p.begun?.length ?? 0), "nobody can begin there")
  .refine((p) => !arrived(begin(p)), "it is over before it begins");

/** What is kept of a trip that waits in the middle: only what was chosen. The rest is counted again. */
export const toSave = (t: Trip) => ({
  plan: t.plan.id,
  aim: t.aim,
  legs: t.legs.map(({ aim, by }) => ({ aim, by })),
});
const aim = z.union([z.literal("home"), z.string().refine(isLand)]);
const kept = z.object({
  plan: z.string(),
  aim: aim.nullable(),
  legs: z.array(z.object({ aim, by: z.enum(vehicles) })).max(100),
});
/** The trip that was kept, or null when it is of another journey or doesn't fit the ways of today. */
export function fromSaved(of: Plan, saved: unknown): Trip | null {
  const old = kept.safeParse(saved);
  if (!old.success || old.data.plan !== of.id) return null;
  let t = of.leg ? begin(of) : newTrip(of);
  for (const l of old.data.legs.slice(t.legs.length)) {
    const on = go(aimAt(t, l.aim), l.by);
    if (on.legs.length === t.legs.length) return null;
    t = on;
  }
  return old.data.aim ? aimAt(t, old.data.aim) : t;
}
