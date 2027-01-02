import { type Electric, picks, views } from "@brainy/world/electric";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import type { Board } from "../logic";
import { flows, opening, STAGES, type Street, shines, tears, works } from "../logic";
import { drawingOf } from "./picks";
import { firstPlan, plans } from "./plan";

/** How long one sees the circuit work before the picture goes out to its lamp, in milliseconds. */
const LOOKS = 300;
/** What a meter shows at last is read before that. */
const READS = 1900;

/** And how long one sees what stops it, before one that works takes its place. */
const STOPS = 1700;

/** So long a lamp bears more than it can, and then its thread tears. */
const BEARS = 700;

/** What the circuits of each stage light. */
const GOES = {
  loop: "moths",
  source: "shops",
  same: "rows",
  volts: "homes",
  ohms: "cafe",
  ways: "strings",
  law: "clock",
  power: "lamps",
  fuse: "bridge",
} as const;
/** And from where one sees all of it at the end of the stage. */
const ENDS = {
  loop: "lamp",
  source: "street",
  same: "street",
  volts: "street",
  ohms: "cafe",
  ways: "strings",
  law: "clock",
  power: "street",
  fuse: "street",
} as const satisfies Record<keyof typeof GOES, keyof typeof views>;

/** Shows in the street what the lesson says. It asks what is now, and changes only what is different. */
export class Scene {
  readonly #street: Street;
  readonly #sound: Sound;
  #town: Town | null = null;
  #live: Electric | null = null;
  /** What is on the wall, and what was asked about it on the pavement. */
  #wall = "";
  #tried: string | null = null;
  #plan: ReturnType<typeof plans> | null = null;
  #asks = false;
  #later = 0;
  /** The right answer is what stops the circuit, and it is seen first. */
  #stops = false;
  /** What is tried is too much for the lamp. */
  #burns: { board: Board; torn: string } | null = null;

  constructor(street: Street, sound: Sound) {
    this.#street = street;
    this.#sound = sound;
  }
  enter(town: Town | null, live: Electric | null) {
    [this.#town, this.#live, this.#wall, this.#tried, this.#asks] = [town, live, "", null, false];
    if (!town || !live) return clearTimeout(this.#later);
    town.over(live.works);
    this.update();
  }
  /** One walks: the picture goes back to whoever plays, but while one chooses it stays. */
  walks() {
    clearTimeout(this.#later);
    this.#live?.lets();
    if (!this.#asks) this.#town?.look(null, "switch");
  }
  press() {
    const { closed } = this.#street;
    this.#town?.look(views.circuit, "switch");
    // The hand is on the switch only once the feet have come there.
    this.#stands(() => this.#live?.press(closed));
  }
  #stands(then: () => void) {
    const since = performance.now();
    const waits = () => {
      if (!this.#town) return;
      if (this.#town.stands || performance.now() - since > 1600) return then();
      this.#later = window.setTimeout(waits, 40);
    };
    clearTimeout(this.#later);
    waits();
  }
  /** The hand has closed the circuit. */
  touched() {
    const { scene, closed } = this.#street;
    const burns = this.#burns;
    this.#burns = null;
    if (burns) {
      clearTimeout(this.#later);
      this.#later = window.setTimeout(
        () => this.#plan && this.#live?.breaks(this.#plan(burns.board, burns.torn)),
        BEARS,
      );
      return;
    }
    if (scene !== "solved" && !(scene === "first" && closed)) return;
    clearTimeout(this.#later);
    if (this.#stops) {
      const { exercise } = this.#street.lesson;
      this.#stops = false;
      this.#later = window.setTimeout(
        () => this.#plan && this.#live?.tries(this.#plan(works(exercise))),
        STOPS,
      );
      return;
    }
    this.#later = window.setTimeout(
      () => this.#town?.look(views[this.#live?.sees ?? "street"]),
      flows(this.#street.lesson.exercise) ? READS : LOOKS,
    );
  }
  /** Somebody stands in a circle: there the hand goes to the wall. */
  at(i: number, count: number) {
    const z = picks(count).at.wide[i]?.[1];
    if (z !== undefined) this.#live?.at(z);
  }
  #choose(ids: readonly string[] | null) {
    const e = this.#street.lesson.exercise;
    this.#asks = !!ids;
    this.#town?.choose(
      ids
        ? {
            ...picks(ids.length),
            draw: e.choices.map((c) => drawingOf(e, c)),
          }
        : null,
    );
  }
  update() {
    const [town, live, street] = [this.#town, this.#live, this.#street];
    if (!town || !live) return;
    const { scene, lesson, stage } = street;
    // Everything that was lit before stays so, and what is on the wall lights the next of its stage.
    const lit = {
      lit: {
        // The first one is there already when the others are added to it.
        lamps: Number(street.lamp) + street.kept("power"),
        moths: street.kept("loop"),
        shops: street.kept("source"),
        rows: street.kept("same"),
        homes: street.kept("volts"),
        cafe: street.kept("ohms"),
        strings: street.kept("ways"),
        clock: street.kept("law"),
        bridge: street.kept("fuse"),
      },
      // Every circuit of the first stage is that of the first lamp, and each time one more moth comes to it.
      to: stage === "loop" ? ("lamps" as const) : GOES[stage],
      ...(stage === "loop" && { at: 0, brings: true }),
    };
    /** Here the current flows while one is asked what comes of it. */
    const runs = flows((scene === "example" && lesson.example?.exercise) || lesson.exercise);
    town.beckon(scene === "first" && !street.closed ? "switch" : null);
    live.calls(scene === "first");
    live.still = !!street.open;
    const e = lesson.example;
    const { exercise } = lesson;
    const wall =
      scene === "first"
        ? "first"
        : scene === "meet"
          ? `meet ${street.meet?.word}`
          : scene === "example"
            ? `example ${e?.exercise.id} ${e?.end}`
            : scene === "street"
              ? this.#wall
              : `${scene === "opens"} ${exercise.id}`;
    if (this.#asks && scene !== "ask") this.#choose(null);
    // Whoever lit all of it once finds all of it lit.
    if (street.whole && scene !== "street") live.all(true);
    if (wall !== this.#wall) {
      this.#wall = wall;
      this.#tried = null;
      clearTimeout(this.#later);
      if (scene === "first") live.draw(firstPlan(opening(true)), { hand: true, live: street.closed });
      else if (scene === "meet") {
        const sign = street.meet?.sign;
        const volts = STAGES.indexOf(stage) >= STAGES.indexOf("volts");
        live.draw(firstPlan(street.shown, sign === "gap" || sign === "maybe" ? undefined : sign, { volts }), {
          ...lit,
          to: "lamps",
          brings: false,
          at: 0,
          live: true,
        });
        town.look(views.asks);
      } else if (scene === "example" && e) {
        const plan = plans(e.exercise);
        const end = e.exercise.choices.find((c) => c.id === e.exercise.answer)?.board;
        live.draw(plan(e.end ? (end ?? works(e.exercise)) : undefined), { ...lit, live: e.end || runs });
        town.look(views.asks);
      } else {
        this.#plan = plans(exercise);
        live.draw(this.#plan(), { ...lit, runs });
        town.look(scene === "opens" ? views.street : views.asks);
      }
    }
    if (scene === "ask") {
      if (!this.#asks) this.#choose(exercise.choices.map((c) => c.id));
      const { chosen } = lesson;
      if (chosen && chosen !== this.#tried) this.#try(chosen);
    } else if (scene === "solved" && lesson.chosen !== this.#tried) this.#try(lesson.chosen);
    else if (scene === "street") {
      live.ends(GOES[stage]);
      // With the last one all of the city comes back.
      if (street.whole) live.all();
      town.look(views[ENDS[stage]]);
    }
  }
  /** The hand does it, and then one sees what comes of it. */
  #try(id: string | null) {
    this.#tried = id;
    const { exercise } = this.#street.lesson;
    const choice = exercise.choices.find((c) => c.id === id);
    const right = id === exercise.answer;
    const i = exercise.choices.findIndex((c) => c.id === id);
    if (!right) {
      this.#town?.chose(i, false);
      this.#sound.play("thud");
    }
    // A place that isn't where the way is cut is only looked at. Everything else is tried on the wall.
    const board =
      choice?.board ??
      (right && flows(exercise)
        ? works(exercise)
        : right || id === "lights"
          ? exercise.boards[0]
          : undefined);
    // Three that are compared shine all at once, each as strong as it can.
    const torn = board ? tears(board) : null;
    this.#stops = right && !!board && exercise.boards.length < 2 && (!shines(board) || !!torn);
    this.#burns = board && torn ? { board, torn } : null;
    if (this.#plan && board) this.#live?.tries(this.#plan(board));
  }
}
