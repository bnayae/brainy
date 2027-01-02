import {
  aboard,
  type By,
  floor,
  type Journey,
  type Pin,
  type Sight,
  view,
  type Way,
} from "@brainy/world/journey";
import type { Sound } from "@brainy/world/street";
import type { Offer, Town } from "@brainy/world/town";
import { places, type Session, type State, type Vehicle } from "../logic";
import { drawings } from "./signs";
import { days, km, placeName, vehicles } from "./words";

/** What the circles on the ground are, when one chooses. */
export type Pick = Vehicle | "other" | "again";
type Place = keyof typeof places;
type At = [lon: number, lat: number];
/** What each circle is called. */
export const names: Record<Pick, string> = {
  ship: vehicles.ship.name,
  train: vehicles.train.name,
  car: vehicles.car.name,
  other: "דרך אחרת",
  again: "מהתחלה",
};
const at = (p: Place): At => [...places[p].at] as At;
/** Where one looks, in the middle between two places, a little to the north or south as it needs. */
const sights: Record<string, At> = {
  "san-francisco halifax": [-93, 33],
  "halifax reykjavik": [-46, 52],
  "callao rio": [-60, -22],
  over: [-84, 38],
  opens: [-172, 30],
  panama: [-82, 14],
};
/**
 * Where the words beside a way stand: over the land the train, under it the car, and the ship on the open sea of the east,
 * because in the west there are points to press.
 */
const beside: Record<Vehicle, Omit<NonNullable<Way["says"]>, "text">> = {
  ship: { at: 0.76, right: 50, up: -12 },
  train: { at: 0.5, right: -14, up: 19 },
  car: { at: 0.5, right: -4, up: -36 },
};
/** In the example the land is narrow, and the names of both places lie under it. */
const shown: typeof beside = {
  ship: { at: 0.4, right: -66, up: -6 },
  train: beside.train,
  car: { at: 0.5, right: 44, up: 24 },
};
const short = { at: 0.5, right: 46, up: -24 };
/** At the end nothing is pressed there, and the two lengths are far from each other. */
const west = { at: 0.3, right: -58, up: 2 };
const sayOf = (by: Vehicle, text: string, long = true): Way["says"] => ({
  text,
  ...(long ? beside[by] : short),
});
const middle = (a: Place, b: Place): At =>
  sights[`${a} ${b}`] ??
  sights[`${b} ${a}`] ?? [(places[a].at[0] + places[b].at[0]) / 2, (places[a].at[1] + places[b].at[1]) / 2];
/** From so far away from the circles one is not at the globe any more, and from so near one is again. In metres. */
const AWAY = 9;
const BACK = 6.5;

/** From which side one looks at the circles, and how much longer a drawing on the floor is made (town/picks.ts). */
const TURN = -0.55;
const LONG = 1.5;
const paint = (d: string) => (c: CanvasRenderingContext2D, wide: number) => {
  c.scale(wide / 24, wide / 24);
  c.translate(12, 12);
  // The camera looks at the globe from its side, and what lies on the floor is made longer along the street. Here the
  // drawing is turned first, so that it comes out straight.
  const [s, k] = [Math.sin(TURN), Math.cos(TURN)];
  c.transform(k, -s / LONG, s * LONG, k, 0, 0);
  c.scale(0.78, 0.78);
  c.translate(-12, -12);
  const line = new Path2D(d);
  c.lineCap = c.lineJoin = "round";
  for (const [thick, ink] of [
    [3.6, "rgba(28,18,40,.62)"],
    [1.9, "#fff8e6"],
  ] as const) {
    c.lineWidth = thick;
    c.strokeStyle = ink;
    c.stroke(line);
  }
};

/** What the street shows for what is done. It follows the session, and never decides anything. */
export class Scene {
  readonly #session: Session;
  readonly #sound: Sound;
  #town: Town | null = null;
  #world: Journey | null = null;
  #was: State;
  /** The circles that are there now. */
  #picks: readonly Pick[] = [];
  #key = "";
  #spot: Pick | null = null;
  #far = false;
  #onSpot: (p: Pick | null) => void;
  readonly #stop: () => void;

  constructor(session: Session, sound: Sound, onSpot: (p: Pick | null) => void) {
    this.#session = session;
    this.#sound = sound;
    this.#onSpot = onSpot;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  attach(town: Town | null, world: Journey | null) {
    this.#town = town;
    this.#world = world;
    this.#key = "";
    this.#picks = [];
    if (!town || !world) return;
    world.every = () => this.#near();
    this.#far = false;
    town.look(view);
    this.#follow();
  }
  dispose() {
    this.#stop();
  }
  /** The player came to a circle, or left it. */
  came(i: number) {
    this.#spot = this.#picks[i] ?? null;
    this.#onSpot(this.#spot);
    this.#shows();
  }
  /** Whoever walks away from the globe sees the street, and the globe again when they are back. */
  #near() {
    const town = this.#town;
    if (!town || this.#session.state.phase === "rides") return;
    const { x, z } = town.at;
    const [a, b] = this.#start;
    const far = Math.hypot(x - a, z - b) > (this.#far ? BACK : AWAY);
    if (far === this.#far) return;
    this.#far = far;
    town.look(far ? null : view);
  }

  get #start(): readonly [x: number, z: number] {
    return floor.start[this.#world?.tall ? "tall" : "wide"];
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    const world = this.#world;
    const town = this.#town;
    if (!world || !town) return;
    if (now.ride && !was.ride) this.#leaves(now.ride.by);
    else if (!now.ride && was.ride) this.#arrives();
    this.#circles(now);
    this.#shows();
    // What comes next, while one thinks.
    for (const { by } of now.choices) void world.bring(by).catch(() => {});
  }
  #leaves(by: Vehicle) {
    const [world, town] = [this.#world, this.#town];
    if (!world || !town) return;
    this.#sound.play("enter");
    this.#far = false;
    const at = town.at;
    town.look(world.ride(by, at) ? aboard(at) : view);
  }
  #arrives() {
    const at = this.#world?.lands();
    if (at) this.#town?.put(at.x, at.z);
    this.#sound.play("right");
    this.#town?.look(view);
    this.#town?.glad();
  }
  #circles({ phase, choices }: State) {
    const town = this.#town;
    if (!town) return;
    const picks: Pick[] = this.#session.example.on
      ? []
      : phase === "choose"
        ? choices.map((c) => c.by)
        : phase === "over"
          ? ["other", "again"]
          : [];
    const key = picks.join(" ");
    if (key === this.#key) return;
    this.#key = key;
    this.#picks = picks;
    this.#spot = null;
    this.#onSpot(null);
    const offer: Offer | null = picks.length
      ? {
          at: picks.length === 3 ? floor.three : floor.two,
          size: 0.72,
          draw: picks.map((p) => paint(drawings[p])),
          reach: 99,
          start: picks.length === 3 ? this.#start : floor.between[this.#world?.tall ? "tall" : "wide"],
        }
      : null;
    town.choose(offer);
  }

  /** The ways on the globe, for what is asked or shown now. */
  #shows() {
    const places = this.#picks.length === 3 ? floor.three : floor.two;
    const under = this.#picks.flatMap((p, i) => {
      const [tall, wide] = [places.tall[i], places.wide[i]];
      return tall && wide ? { text: names[p], lit: p === this.#spot, tall, wide } : [];
    });
    this.#world?.show({ ...sightOf(this.#session, this.#was, this.#spot), under }, this.#session.stickers);
  }
}

type Part = { by: Vehicle; from: Place; to: Place };
const wayOf = (l: Part, look: Way["look"], more: Partial<Way> = {}): Way => ({
  by: l.by as By,
  from: l.from,
  to: l.to,
  look,
  ...more,
});

const pin = (p: Place, name = placeName(p)): Pin => ({ at: at(p), name });

/** What is on the globe. The days are written only on what was travelled: how long it takes is what one finds out. */
export function sightOf(session: Session, state: State, spot: Pick | null): Sight {
  const { trip, phase, choices, ride, tried, point, fork } = state;
  const step = session.example.now;
  if (step) {
    const { other, step: n } = step;
    const best = other.ways.at(-1)?.by;
    return {
      ways: other.ways.map((w) =>
        wayOf({ ...w, from: other.from, to: other.to }, w.by, {
          lit: n === 2 && w.by === best,
          says: { text: n === 0 ? km(w.km) : days(w.days), ...(other.ways.length > 1 ? shown[w.by] : short) },
        }),
      ),
      pins: [pin(other.from), pin(other.to)],
      to: middle(other.from, other.to),
    };
  }
  const gone = trip.legs.map((l) => wayOf(l, "gold"));
  const home: Pin = { at: at("haifa"), home: true };
  const iceland = pin("reykjavik");
  if (phase === "opens") return { ways: gone, pins: [home, pin(trip.at), iceland], to: sights.opens as At };
  if (phase === "choose") {
    const [to] = choices;
    const ways = choices.map((c) => {
      const was = tried.find((t) => t.by === c.by);
      const lit = c.by === spot;
      return wayOf({ by: c.by, from: trip.at, to: c.to }, c.by, {
        lit,
        says: lit ? sayOf(c.by, km(c.km)) : was && sayOf(c.by, days(was.days)),
      });
    });
    if (point === "sea")
      return {
        ways: ways.map((w) => ({ ...w, lit: w.by === "ship", says: undefined })),
        pins: [pin(trip.at), { at: [-79.6, 9.1], name: "תעלת פנמה" }],
        to: sights.panama as At,
      };
    return {
      ways: [...gone.slice(-1), ...ways],
      pins: [pin(trip.at), ...(to ? [pin(to.to)] : []), iceland],
      to: to ? middle(trip.at, to.to) : at(trip.at),
    };
  }
  if (phase === "count" || phase === "rides" || phase === "came") {
    const now = ride ?? (phase === "came" ? trip.legs.at(-1) : null);
    const way = now ?? (choices[0] && { ...choices[0], from: trip.at });
    if (!way) return { ways: gone, pins: [pin(trip.at)], to: at(trip.at) };
    const part = ride ? ride.gone / ride.days : 1;
    return {
      ways: [
        ...(phase === "came" ? gone.slice(0, -1) : gone),
        ...(phase === "came"
          ? []
          : [wayOf(way, way.by, phase === "count" ? { says: sayOf(way.by, km(way.km), false) } : {})]),
        ...(phase === "count" ? [] : [wayOf(way, "gold", { part })]),
      ],
      pins: [pin(way.from), pin(way.to)],
      to: middle(way.from, way.to),
    };
  }
  const since = fork ?? 0;
  return {
    ways: trip.legs.map((l, i) =>
      wayOf(
        l,
        "gold",
        i < since
          ? {}
          : { says: { text: days(l.days), ...(i > since ? short : l.by === "ship" ? west : beside[l.by]) } },
      ),
    ),
    pins: [pin("san-francisco"), iceland],
    to: sights.over as At,
  };
}
