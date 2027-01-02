import {
  blowsOf,
  floor,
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
import type { Choice, Session, State } from "../logic";
import { drawings, isShape } from "./signs";
import { answers } from "./words";

/** What the circles on the ground are, when one chooses. */
export type Pick = Choice | "again";
export const nameOf = (p: Pick) => (p === "again" ? "עוד פעם" : answers(p));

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
/** Behind the circles or between them, so that none of them is hidden. */
const WAITS: Record<"paper" | "sea", { tall: Spot; wide: Spot }> = {
  paper: { tall: [0.46, -0.14], wide: [1.98, 0.1] },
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
  /** One is in the yard now, or behind the window. Null: before the globe. */
  onDown(where: "paper" | "sea" | null): void;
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
  #sea: SeaWindow | null = null;
  #yard: Yard | null = null;
  /** Where one is. */
  #where: "paper" | "sea" | null = null;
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
    this.#sea = new SeaWindow(this.#off.signal, this.#calm);
    this.#yard = new Yard(this.#off.signal, this.#calm);
    // Each comes quietly while one reads what it is about, and the next one while one is busy in the first.
    const [now, then] =
      this.#session.state.phase === "sea" ? [this.#sea, this.#yard] : [this.#yard, this.#sea];
    now
      .bring(world.tall)
      .then(() => {
        this.#follow();
        return then.bring(world.tall);
      })
      .then(() => this.#follow())
      .catch(this.#told.onOff);
    this.#follow();
  }
  shut(boxes: Parameters<Journey["shut"]>[0]) {
    this.#world?.shut(boxes);
  }
  dispose() {
    this.#stop();
    this.#leaves();
  }
  #leaves() {
    this.#off?.abort();
    this.#sea?.dispose();
    this.#yard?.dispose();
    this.#sea = this.#yard = this.#inside = this.#view = this.#off = this.#where = null;
  }
  /** The player came to a circle, or left it. */
  came(i: number) {
    this.#spot = this.#picks[i] ?? null;
    this.#told.onSpot(this.#spot);
    this.#names();
  }
  /** Where the jelly is on a page of this size, and how wide it is there. Null: one isn't behind the window. */
  jelly(wide: number, high: number): { x: number; y: number; r: number } | null {
    const [sea, inside] = [this.#sea, this.#inside];
    if (!sea || !inside || this.#where !== "sea" || !wide || !high) return null;
    const { at, size } = sea.jelly(wide < high);
    const [x, y] = inside.page(at, [wide, high]);
    const [side] = inside.page(at.clone().setX(at.x + size / 2), [wide, high]);
    return { x, y, r: Math.abs(side - x) };
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    const [world, town, sea, yard] = [this.#world, this.#town, this.#sea, this.#yard];
    if (!world || !town || !sea || !yard) return;
    const where = now.phase === "sea" || now.phase === "paper" ? now.phase : null;
    if (where === "sea") this.#shows(now);
    if (where === "paper") yard.show(this.#paper());
    if (where !== this.#where) this.#goes(where, where === "sea" ? sea : where ? yard : null);
    if (where && !this.#inside) return;
    if (where) {
      const [a, b] = [now[where].phase, was[where].phase];
      if (a === "right" && b !== "right") {
        this.#sound.play("right");
        town.glad();
      }
    } else world.show(globe());
    this.#circles();
    this.#names();
  }
  /** Into a room as soon as it is here, or out to the globe. */
  #goes(where: "paper" | "sea" | null, room: Room | null) {
    const [world, town] = [this.#world, this.#town];
    if (!world || !town) return;
    if (this.#inside) {
      const at = world.lands();
      this.#inside = this.#view = this.#where = null;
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
    this.#told.onDown(where);
  }
  /** What one sees in the yard. */
  #paper(): YardSight {
    const { paper } = this.#session;
    const { task, round, phase, point, chosen } = paper.state;
    const colour = (task.colour + (round ? 1 : 0)) % 5;
    const step = paper.example.now;
    if (step !== null) {
      const done = [0, 1, blowsOf("square")][step] ?? 0;
      return { sheet: { colour: 1, cut: "square", spot: 1, done, open: step === 2 } };
    }
    const cut = paper.form;
    // Once it is cut it stays so, and the next question is about what is there.
    const made = round === 2 || phase === "right" || phase === "over";
    const sheet = { colour, cut, spot: task.spot, done: 0, open: made };
    if (round === 2) {
      const hang = phase === "cuts" || phase === "saw" || phase === "right" || phase === "over";
      return { sheet, hang, card: point === "side" ? { kind: "side" } : null };
    }
    const { blows } = paper;
    const edges = round ? [paper.tool] : task.tools;
    if (point === "chisels") return { sheet, card: { kind: "edges", edges, cut } };
    if (!round && chosen && chosen !== paper.tool)
      return {
        sheet,
        blows: blows && { edge: blows.tool, many: 1, tries: true },
        card: { kind: "trace", edge: chosen as typeof paper.tool, cut, done: phase === "saw" },
      };
    if (blows) return { sheet, blows: { edge: blows.tool, many: blows.many, tries: false } };
    // Too few blows: what they left is still there while one reads that.
    const n = phase === "saw" ? Number(chosen?.split("-")[1]) : 0;
    return { sheet: { ...sheet, done: n, open: made || n >= blowsOf(cut) } };
  }
  /** What one sees through the window. */
  #shows({ sea: s }: State) {
    const { sea } = this.#session;
    const { far } = sea;
    const tells = s.point === "tail" || s.point === "head" ? s.point : null;
    this.#sea?.show({
      pair: s.task.pair,
      tells: far ? null : tells,
      follows: sea.follows,
      large: far ? { kind: far, bared: s.phase !== "guess" } : null,
      school: sea.example.on,
    });
    if (s.point === "jelly") this.#sea?.touch();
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
      return { at: this.#one, size: 0.72, draw, reach: 99, start: floor.waits[tall ? "tall" : "wide"] };
    const { size, ...at } = circles[picks.length === 2 ? 2 : 3];
    return {
      at: { tall: at.tall.map((p) => inside.at(p)), wide: at.wide.map((p) => inside.at(p)) },
      size,
      draw,
      reach: 99,
      start: inside.at(WAITS[this.#where ?? "sea"][tall ? "tall" : "wide"]),
    };
  }
  /** One circle before the globe, in the middle of the places for three. */
  get #one() {
    return { tall: [floor.three.tall[1]], wide: [floor.three.wide[1]] } as Offer["at"];
  }
  /** What is written under each circle. */
  #names() {
    const inside = this.#inside;
    const at = inside ? this.#offer(this.#picks, inside).at : this.#one;
    const under = this.#picks.flatMap((p, i) => {
      const [tall, wide] = [at.tall[i], at.wide[i]];
      return tall && wide ? { text: nameOf(p), lit: p === this.#spot, tall, wide } : [];
    });
    if (inside) inside.under = under.map((u) => ({ ...u, down: DOWN }));
    else this.#world?.show({ ...globe(), under });
  }
}
/** The coast along which the grey whale goes. */
const globe = (): Sight => ({
  ways: [],
  pins: [
    { at: [-99.1, 19.4], name: "מקסיקו" },
    { at: [-98, 39], name: "ארצות הברית" },
    { at: [-105, 57], name: "קנדה" },
  ],
  to: [-112, 38],
});
