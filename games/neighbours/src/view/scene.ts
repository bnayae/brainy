import {
  blowsOf,
  Canyon,
  type CanyonSight,
  floor,
  Inlet,
  type InletSight,
  type Inside,
  type Journey,
  type Room,
  SeaWindow,
  type Sight,
  view,
  Yard,
  type YardSight,
} from "@brainy/world/journey";
import type { Sound } from "@brainy/world/street";
import type { Offer, Town, View } from "@brainy/world/town";
import {
  type Choice,
  type From,
  layers,
  type Neighbour,
  type Place,
  places,
  type Rock,
  type Session,
  type State,
  type Was,
  type Wood,
  ways,
  type woods,
} from "../logic";
import { drawings, isShape } from "./signs";
import { answers } from "./words";

/** The places that one comes into: three stops in countries, and the window under the sea. Null: before the globe. */
export const downs = ["paper", "sea", "rock", "canoe"] as const;
export type Down = (typeof downs)[number];
type Rooms = { paper: Yard; sea: SeaWindow; rock: Canyon; canoe: Inlet };
/** What the circles on the ground are, when one chooses. */
export type Pick = Choice | "again";
export const nameOf = (p: Pick) => (p === "again" ? "עוד פעם" : answers(p));

/** Where the form is missing, of the eight of the flower: where a hand reaches it, and no head hides it. */
const HIGH = [2, 6] as const;
/** Where the circles lie behind the window: so many of them, from left to right. In metres from the middle of the floor. */
type Spot = readonly [x: number, z: number];
const circles: Record<2 | 3, { tall: readonly Spot[]; wide: readonly Spot[]; size: number }> = {
  3: {
    tall: [[-0.92, 0.42], [0, 0.42], [0.92, 0.42]], // biome-ignore format: from left to right
    wide: [[-1.35, 0.3], [0, 0.3], [1.35, 0.3]], // biome-ignore format: from left to right
    size: 0.343,
  },
  2: { tall: [[-0.62, 0.42], [0.62, 0.42]], wide: [[-0.9, 0.3], [0.9, 0.3]], size: 0.38 }, // biome-ignore format: from left to right
};
/** In a country they lie a little nearer to us, but never so near that a name comes under the stick. */
const NEARER = { tall: 0.06, wide: 0.12 } as const;
/** Behind the circles or between them, so that none of them is hidden. */
const WAITS: Record<Down, { tall: Spot; wide: Spot }> = {
  // Lower in the picture, so that one sees the board over whoever stands there.
  paper: { tall: [0.46, 1.72], wide: [0.68, 1.3] },
  rock: { tall: [0.46, 1.72], wide: [0.68, 1.3] },
  canoe: { tall: [0.46, 1.72], wide: [0.68, 1.3] },
  sea: { tall: [0, -0.17], wide: [-0.68, 0.05] },
};
/** How far under the middle of a circle its name is, in metres of the floor and in pixels: the circles here are small. */
const DOWN = [0.04, 20] as const;

/** From which side one looks at the circles, and how much longer a drawing on the floor is made (town/picks.ts). */
const TURN = -0.55;
const LONG = 1.5;
const paint = (p: Pick) => (c: CanvasRenderingContext2D, wide: number) => {
  c.scale(wide / 24, wide / 24);
  c.translate(12, 12);
  // The camera looks from the side of the street, and what lies on the floor is made longer along the street. Here the
  // drawing is turned first, so that it comes out straight.
  const [s, k] = [Math.sin(TURN), Math.cos(TURN)];
  c.transform(k, -s / LONG, s * LONG, k, 0, 0);
  c.scale(0.84, 0.84);
  c.translate(-12, -12);
  const line = new Path2D(drawings[p]);
  c.lineCap = c.lineJoin = "round";
  const shape = isShape(p);
  c.fillStyle = "#fff8e6";
  for (const [thick, ink] of [
    [shape ? 2 : 3.6, "rgba(28,18,40,.62)"],
    [shape ? 0.3 : 1.9, "#fff8e6"],
  ] as const) {
    c.lineWidth = thick;
    c.strokeStyle = ink;
    c.stroke(line);
    if (shape) c.fill(line);
  }
};

interface Told {
  onSpot(p: Pick | null): void;
  /** Where one is now. Null: before the globe. */
  onDown(where: Down | null): void;
  /** What it is made of didn't come. */
  onOff(why: unknown): void;
}
/** What the street and the sea show for what is done. It follows the session, and never decides anything. */
export class Scene {
  readonly #session: Session;
  readonly #sound: Sound;
  readonly #calm: boolean;
  readonly #told: Told;
  #town: Town | null = null;
  #world: Journey | null = null;
  #rooms: Rooms | null = null;
  /** Where one is. */
  #where: Down | null = null;
  #inside: Inside | null = null;
  #view: View | null = null;
  #was: State;
  #picks: readonly Pick[] = [];
  #key = "";
  #spot: Pick | null = null;
  #off: AbortController | null = null;
  readonly #stop: () => void;

  constructor(session: Session, sound: Sound, calm: boolean, told: Told) {
    this.#session = session;
    this.#sound = sound;
    this.#calm = calm;
    this.#told = told;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  attach(town: Town | null, world: Journey | null) {
    this.#leaves();
    this.#town = town;
    this.#world = world;
    this.#key = "";
    this.#picks = [];
    if (!town || !world) return;
    town.look(view);
    this.#off = new AbortController();
    const { signal } = this.#off;
    const rooms: Rooms = {
      paper: new Yard(signal, this.#calm),
      sea: new SeaWindow(signal, this.#calm),
      rock: new Canyon(signal, this.#calm),
      canoe: new Inlet(signal, this.#calm),
    };
    this.#rooms = rooms;
    this.#brings();
    this.#follow();
  }
  /** Where one is now, or goes next, comes first. The one after it comes quietly while one is busy there. */
  #brings() {
    const [rooms, world] = [this.#rooms, this.#world];
    if (!rooms || !world) return;
    const at = places.indexOf(this.#session.state.phase as Place);
    const next = [...places.slice(Math.max(0, at)), ...places].flatMap((p) => downs.filter((d) => d === p));
    const key = next.slice(0, 2).join();
    if (key === this.#brought) return;
    this.#brought = key;
    const [now, then] = next as [Down, Down];
    rooms[now]
      .bring(world.tall)
      .then(() => {
        this.#follow();
        return rooms[then].bring(world.tall);
      })
      .then(() => this.#follow())
      .catch(this.#told.onOff);
  }
  #brought = "";
  shut(boxes: Parameters<Journey["shut"]>[0]) {
    this.#world?.shut(boxes);
  }
  dispose() {
    this.#stop();
    this.#leaves();
  }
  #leaves() {
    this.#off?.abort();
    for (const room of Object.values(this.#rooms ?? {})) room.dispose();
    this.#rooms = this.#inside = this.#view = this.#off = this.#where = null;
    this.#brought = "";
  }
  /** The player came to a circle, or left it. */
  came(i: number) {
    this.#spot = this.#picks[i] ?? null;
    this.#told.onSpot(this.#spot);
    // Whoever stands in the circle of a layer sees which one it is.
    if (this.#where === "rock") this.#rooms?.rock.show(this.#rock());
    this.#names();
  }
  /** Where the animal that one may touch is on a page of this size, and how wide it is there. Null: it isn't there. */
  touch(of: "jelly" | "lily", wide: number, high: number): { x: number; y: number; r: number } | null {
    const [rooms, inside] = [this.#rooms, this.#inside];
    const where = of === "jelly" ? "sea" : "rock";
    if (!rooms || !inside || this.#where !== where || !wide || !high) return null;
    const { at, size } = of === "jelly" ? rooms.sea.jelly(wide < high) : rooms.rock.lily(wide < high);
    const [x, y] = inside.page(at, [wide, high]);
    const [side] = inside.page(at.clone().setX(at.x + size / 2), [wide, high]);
    return { x, y, r: Math.abs(side - x) };
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    const [world, town, rooms] = [this.#world, this.#town, this.#rooms];
    if (!world || !town || !rooms) return;
    if (now.phase !== was.phase) this.#brings();
    const where = downs.find((d) => d === now.phase) ?? null;
    if (where === "sea") this.#shows(now);
    if (where === "paper") rooms.paper.show(this.#paper());
    if (where === "rock") rooms.rock.show(this.#rock());
    if (where === "canoe") rooms.canoe.show(this.#canoe());
    if (where !== this.#where) this.#goes(where, where && rooms[where]);
    if (where && !this.#inside) return;
    this.#stands();
    if (where) {
      const [a, b] = [now[where].phase, was[where].phase];
      if (a === "right" && b !== "right") {
        this.#sound.play("right");
        town.glad();
      }
    } else world.show(this.#globe());
    this.#circles();
    this.#names();
  }
  /** Whoever plays goes to where the work is done, and is free again afterwards. */
  #stands() {
    const [town, world, inside, land] = [this.#town, this.#world, this.#inside, this.#land];
    if (!town || !world || !inside || !land) return;
    const to = land.stand(world.tall);
    const key = JSON.stringify(to);
    if (key === this.#stood) return;
    this.#stood = key;
    this.#view = to ? inside.stands(to.at, to.to) : inside.view;
    town.look(this.#view);
  }
  #stood = "null";
  /** The country that one is in. */
  get #land(): Yard | Canyon | Inlet | null {
    return this.#where && this.#where !== "sea" ? (this.#rooms?.[this.#where] ?? null) : null;
  }
  /** Into a room as soon as it is here, or out to the globe. */
  #goes(where: Down | null, room: Room | null) {
    const [world, town] = [this.#world, this.#town];
    if (!world || !town) return;
    if (this.#inside) {
      const at = world.lands();
      this.#inside = this.#view = this.#where = null;
      town.over(null);
      if (at) town.put(at.x, at.z);
      if (!room) {
        this.#sound.play("right");
        town.look(view);
        town.glad();
        this.#told.onDown(null);
      }
    }
    if (!room?.has(world.tall)) return;
    this.#inside = world.enter(room, town.at);
    if (!this.#inside) return;
    this.#where = where;
    this.#view = this.#inside.view;
    this.#sound.play("enter");
    town.look(this.#view);
    this.#stood = "null";
    town.over(this.#land?.does ?? null);
    this.#told.onDown(where);
  }
  /** What one sees in the yard. */
  #paper(): YardSight {
    const { paper } = this.#session;
    const { task, round, phase, point, chosen } = paper.state;
    const { colour, form: cut } = task;
    const spot = HIGH[task.spot] ?? null;
    const step = paper.example.now;
    const asks = task.craft === "blows" ? [paper.tool] : task.tools;
    // Whoever looks for a chisel finds three on the ledge, and whoever counts has one in front of them.
    const edges = round === 1 ? asks : [];
    const sheet = { colour, cut, spot, done: 0, open: false };
    if (step !== null && round) {
      const done = [0, 1, blowsOf("square")][step] ?? 0;
      return {
        petals: true,
        tools: [],
        sheet: { colour: (colour + 1) % 5, cut: "square", spot: 1, done, open: step === 2 },
      };
    }
    if (!round) {
      const right = phase === "right" || (phase === "looks" && paper.correct);
      const near = point === "table" ? "day" : point === "evening" ? "evening" : null;
      return { table: true, goes: phase === "looks", petals: right, near, tools: [], sheet };
    }
    const made = { ...sheet, open: round === 2 || phase === "right" || phase === "over" };
    if (round === 2) {
      const hang = phase !== "guess";
      return { petals: true, tools: [], sheet: made, hang, card: point === "side" ? { kind: "side" } : null };
    }
    const now = { petals: true, tools: edges, sheet: made };
    const { blows } = paper;
    if (point === "chisels") return { ...now, card: { kind: "edges", edges, cut } };
    if (task.craft === "tool" && chosen && chosen !== paper.tool)
      return {
        ...now,
        blows: blows && { edge: blows.tool, many: 1, tries: true },
        card: { kind: "trace", edge: chosen as typeof paper.tool, cut, done: phase === "saw" },
      };
    if (blows) return { ...now, blows: { edge: blows.tool, many: blows.many, tries: false } };
    // Too few blows: what they left is still there while one reads that.
    const n = phase === "saw" ? Number(chosen?.split("-")[1]) : 0;
    return { ...now, sheet: { ...made, done: n, open: made.open || n >= blowsOf(cut) } };
  }
  /** What one sees in the canyon. */
  #rock(): CanyonSight {
    const { rock: c } = this.#session;
    const { task, round, phase, point, chosen } = c.state;
    const step = c.example.now;
    const looks = phase === "looks";
    if (step !== null) return { around: !round, near: round ? `bowl-${step as 0 | 1 | 2}` : null };
    if (!round) {
      const scope = task.care === "whose" ? "condor" : "cliffs";
      return {
        around: true,
        goes: looks,
        near: point === "scope" ? scope : point === "bench" ? "bench" : null,
      };
    }
    const near = point === "lens" ? "grains" : point === "layers" ? "bowl-2" : null;
    if (round === 1) {
      const at = chosen as Rock | null;
      const spot = (this.#spot as Rock | null) ?? null;
      if (task.find !== "trace")
        return { near, falls: looks || phase !== "guess", lit: looks ? null : (at ?? spot) };
      const reads = phase === "saw" || phase === "right";
      return { near: reads ? at : near, lens: looks ? at : null, lit: reads ? at : looks ? null : spot };
    }
    const was = (phase === "over" ? layers[task.rock] : chosen) as Was | null;
    // Whoever thinks of another time sees once more what stayed, and that it doesn't belong there.
    const again = point === "trace" || phase === "saw";
    return { near: again ? task.rock : near, lit: task.rock, was };
  }
  /** What one sees at the canoe. */
  #canoe(): InletSight {
    const { canoe } = this.#session;
    const { task, round, phase, point, chosen } = canoe.state;
    const step = canoe.example.now;
    const [looks, right] = [phase === "looks", phase === "right"];
    if (step !== null) return { near: round === 1 ? `pasta-${step as 0 | 1 | 2}` : null, steams: round > 1 };
    if (!round) return { goes: looks, near: point ?? (right && task.tree === "bark" ? "bark" : null) };
    if (round === 1) {
      const steams = task.wood === "steam" || (right && chosen === "stones");
      const works = looks ? (chosen as (typeof woods)[Wood][number]) : null;
      return { near: point, works, steams, covered: right && chosen === "cover" };
    }
    const over = phase === "over";
    return { near: point, steams: !over, opens: phase !== "guess", floats: over };
  }
  /** What one sees through the window. */
  #shows({ sea: s }: State) {
    const { sea } = this.#session;
    const { far } = sea;
    const tells = s.point === "tail" || s.point === "head" ? s.point : null;
    this.#rooms?.sea.show({
      pair: s.task.pair,
      tells: far ? null : tells,
      follows: sea.follows,
      large: far ? { kind: far, bared: s.phase !== "guess" } : null,
      school: sea.example.on,
    });
    if (s.point === "jelly") this.#rooms?.sea.touch();
  }
  #circles() {
    const town = this.#town;
    if (!town) return;
    const { phase } = this.#session.state;
    const picks: readonly Pick[] = phase === "over" ? ["again"] : this.#session.answers;
    const inside = this.#inside;
    const key = `${this.#where} ${picks.join(" ")}`;
    if (key !== this.#key) {
      this.#key = key;
      this.#picks = picks;
      this.#spot = null;
      this.#told.onSpot(null);
      town.choose(picks.length ? this.#offer(picks, inside) : null);
    }
    for (const a of this.#session.tried) {
      const i = picks.indexOf(a);
      if (i >= 0) town.chose(i, false);
    }
  }
  #offer(picks: readonly Pick[], inside: Inside | null): Offer {
    const draw = picks.map(paint);
    const tall = !!this.#world?.tall;
    if (!inside)
      return { at: this.#before, size: 0.72, draw, reach: 99, start: floor.waits[tall ? "tall" : "wide"] };
    const { size, ...at } = circles[picks.length === 2 ? 2 : 3];
    const place = ([x, z]: Spot, now: "tall" | "wide") => inside.at([x, z + (this.#land ? NEARER[now] : 0)]);
    return {
      at: { tall: at.tall.map((p) => place(p, "tall")), wide: at.wide.map((p) => place(p, "wide")) },
      size,
      together: true,
      draw,
      reach: 99,
      start: inside.at(WAITS[this.#where ?? "sea"][tall ? "tall" : "wide"]),
    };
  }
  /** The circles before the globe: three to choose from, or one in the middle of their places. */
  get #before(): Offer["at"] {
    const { tall, wide } = floor.three;
    return this.#picks.length === 3 ? { tall, wide } : ({ tall: [tall[1]], wide: [wide[1]] } as Offer["at"]);
  }
  /** What is written under each circle. */
  #names() {
    const inside = this.#inside;
    const at = inside ? this.#offer(this.#picks, inside).at : this.#before;
    const under = this.#picks.flatMap((p, i) => {
      const [tall, wide] = [at.tall[i], at.wide[i]];
      return tall && wide ? { text: nameOf(p), lit: p === this.#spot, tall, wide } : [];
    });
    if (inside) inside.under = under.map((u) => ({ ...u, down: DOWN }));
    else this.#world?.show({ ...this.#globe(), under });
  }
  /** What the globe shows: all three countries, or who of the neighbours is the next one. */
  #globe(): Sight {
    const { way } = this.#session;
    const s = way.state;
    const { phase } = this.#session.state;
    if (phase !== "way" && phase !== "north")
      return { ways: [], pins: [HERE.MX.pin, ...COAST], to: [-112, 38] };
    const step = way.example.now;
    if (step !== null)
      return { ways: [], pins: RHINE.slice(0, step === 2 ? 2 : 1), to: [6, 49], tints: tints(["FR", "DE"]) };
    // Without their names one only sees that there are three. They come when one looks at the borders.
    const names = s.point === "border";
    const here = HERE[s.task.from];
    const shown = (id: Neighbour) => names || id === s.chosen || s.tried.includes(id);
    const pins = ways[s.task.from].near.map((id) =>
      shown(id) ? { at: NEXT[id].at, name: answers(id) } : { at: NEXT[id].at },
    );
    const to = s.chosen ? NEXT[s.chosen].looks : here.to;
    const all = [s.task.from, ...ways[s.task.from].near];
    return { ways: [], pins: [here.pin, ...pins], to: [...to], tints: tints(all) };
  }
}
/** The colour of each country on the globe: no two that touch each other have the same one. */
const COLOURS = {
  MX: "#f6b21f",
  US: "#8d63d8",
  CA: "#e4507c",
  GT: "#3fae63",
  BZ: "#e4507c",
  CU: "#3fae63",
  FR: "#f6b21f",
  DE: "#8d63d8",
} as const;
const tints = (all: readonly (keyof typeof COLOURS)[]) => all.map((id) => ({ id, color: COLOURS[id] }));
/** Where one is, when one looks for the next one. */
const HERE: Record<From, { pin: Sight["pins"][number]; to: readonly [number, number] }> = {
  MX: { pin: { at: [-102, 23.5], name: "מקסיקו" }, to: [-98, 25] },
  US: { pin: { at: [-98, 39], name: "ארצות הברית" }, to: [-97, 40] },
};
/** The coast along which the grey whale goes. */
const COAST: Sight["pins"] = [
  { at: [-98, 39], name: "ארצות הברית" },
  { at: [-105, 57], name: "קנדה" },
];
/** The countries around them: where each is written, and what one looks at then. */
const NEXT = {
  US: { at: [-98, 38.5], looks: [-100, 32] },
  GT: { at: [-90.4, 15.6], looks: [-94, 19] },
  BZ: { at: [-88.7, 17.2], looks: [-93, 20] },
  CA: { at: [-106, 57], looks: [-100, 49] },
  MX: { at: [-102, 23.5], looks: [-100, 30] },
  CU: { at: [-79, 21.7], looks: [-84, 28] },
} as const satisfies Record<Neighbour, { at: [number, number]; looks: [number, number] }>;
/** The example: two others with a river between them. */
const RHINE: Sight["pins"] = [
  { at: [2.5, 46.8], name: "צרפת" },
  { at: [10.3, 51], name: "גרמניה" },
];
