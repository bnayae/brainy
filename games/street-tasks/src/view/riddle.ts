import type { Task } from "@brainy/world/town";
import {
  CAFE_SIDE,
  Cafe,
  type Chalk,
  type ChalkLine,
  type Choice,
  Choices,
  cafeAt,
  cafeShot,
  fromCafe,
  LINES,
  lineIn,
  type MakePlay,
  Mark,
  NUMBERS,
  onGround,
  SMALL,
  Watch,
} from "@brainy/world/town/plays";
import {
  EXAMPLE_STEPS,
  type Example,
  type Line,
  RIDDLE_HINTS,
  Riddle,
  type RiddleState,
  type RiddleTask,
  riddleKeptOf,
  soFar,
  startOf,
  sumOf,
  tryOut,
} from "../logic";
import { CHOOSE, NEXT, OPENS } from "./acts";
import { RIDDLE } from "./drawings";
import { onePlace } from "./goal";
import { reach } from "./reach";
import { riddle as street } from "./riddle-street";
import { riddleWords } from "./riddle-words";

/** What lies under the feet means something else now, so a second press that came too fast chooses nothing. */
const FRESH = 1;
/** After so many that weren't it the help calls, and not after one: then the board itself asks where one begins. */
const CALLS = 2;
/** Where the board leads that swings open. */
const BEHIND = "math";
/** How long one reads that it is right, before the button becomes the one of the door, in seconds. */
const GLAD = 1.5;
/** From how near the chalk wakes, and from where on it is fully awake, in metres. */
const [WAKES, AWAKE] = [7.5, 4.5];

export { street };

/** One side of a line: cup + cup. `worth`: what is known of each of them, or was tried. */
function side(t: RiddleTask, line: Line, worth: readonly (number | string | null)[] = []): Chalk[] {
  return line
    .flatMap((n, k) => {
      const under = worth[k] ?? null;
      const one: Chalk = { what: t.signs[k] ?? "", ...(under === null ? {} : { under: `${under}` }) };
      return Array<Chalk>(n).fill(one);
    })
    .flatMap((one, i) => (i ? [{ what: "+" }, one] : [one]));
}
/** The board while the help works out another riddle on it: what one looks at now is bright, and the rest waits. */
function exampleBoard({ task: t, values, step }: Example): ChalkLine[] {
  const start = startOf(t);
  const other = t.asks ? 0 : 1;
  const second = step > 2;
  const last = step === EXAMPLE_STEPS - 1;
  const lines = t.lines.map((line, i): ChalkLine => {
    const mine = (i === start) !== second;
    const under: [string | null, string | null] = [null, null];
    if (i === start ? step === 1 : step === 3) under[i === start ? other : t.asks] = "?";
    if (i === start ? step > 1 : second) under[other] = `${values[other]}`;
    if (i !== start && last) under[t.asks] = `${values[t.asks]}`;
    return {
      all: [...side(t, line, under), { what: "=" }, { what: `${sumOf(t, values, i)}` }],
      right: i === start ? step > 1 || null : last || null,
      waits: !mine,
    };
  });
  lines.push({
    all: [{ what: t.signs[t.asks] }, { what: "=" }, { what: last ? `${values[t.asks]}` : "?", asked: true }],
    right: last,
    waits: !last,
  });
  return lines;
}
/** The board as it is now: with a number that was tried under each thing, and what comes out of each line. */
function boardOf({ task: t, values, guess, phase, example }: RiddleState): ChalkLine[] {
  if (example) return exampleBoard(example);
  const tried = guess === null ? null : tryOut(t, values, guess);
  const lines = t.lines.map((line, i): ChalkLine => {
    const sum = sumOf(t, values, i);
    const comes = tried?.sums[i];
    const right = tried ? comes === sum : null;
    return {
      all: [
        ...side(t, line, tried?.values),
        { what: "=" },
        // What comes out is written only where it isn't what it should be.
        { what: `${sum}`, ...(right === false ? { under: `${comes}` } : {}) },
      ],
      right,
    };
  });
  const sign = t.signs[t.asks];
  lines.push({
    all: [{ what: sign }, { what: "=" }, { what: guess === null ? "?" : `${guess}`, asked: true }],
    right: phase === "done",
  });
  return lines;
}

const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const game = new Riddle({
    task: street.packs[0]?.items[0] as RiddleTask,
    kept: riddleKeptOf(o.memory.read()),
    keep: (k) => o.memory.write(k),
  });
  const cafe = new Cafe(o.stage);
  const choices = new Choices(3, o.color);
  const [nx, nz] = cafeAt(0, 0);
  const name = new Mark(street.title, [nx, 6.1, nz], 0.9);
  const watch = new Watch(calm);
  const door = o.door?.(BEHIND) ?? null;
  scene.scene.add(cafe.group, choices.group, name.mesh);
  scene.glows.push(choices.group, cafe.glow, name.mesh);

  let on = false;
  let shown: RiddleState | null = null;
  let said = "";
  let fresh = 0;
  /** For how long it has been solved, in seconds. */
  let solved = 0;
  /** Somebody went away since then. */
  let left = false;
  const done = () => game.state.phase === "done";
  /** The board stands open, and what the button does belongs to the way through it. */
  const opens = () => !!door && done() && solved > GLAD;

  const tell = () => {
    if (!on || opens()) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const { here } = choices;
    const over = done();
    const task: Task = {
      ...riddleWords(s),
      act: over ? (door ? OPENS : NEXT) : CHOOSE,
      ready: fresh <= 0 && !s.example && (over ? !door : here >= 0 && !s.tried.includes(here)),
      asks: {
        id: `${s.values}-${s.solved}-${s.ask.is}`,
        missed: s.misses >= CALLS,
        hints: s.hints,
        more: s.hints < RIDDLE_HINTS,
        example: !over,
        so: soFar(s),
      },
      ...(s.example ? { example: { step: s.example.step, of: EXAMPLE_STEPS } } : {}),
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };
  const choicesOf = ({ task, ask, of, tried, phase, example }: RiddleState): Choice[] => {
    if (phase === "done" || example) return [];
    if (ask.is === "value") return of.map((n, i) => ({ text: `${n}`, off: tried.includes(i) }));
    return task.lines.map((line, i) => ({ draw: lineIn(side(task, line)), off: tried.includes(i) }));
  };
  const show = () => {
    const s = game.state;
    if (s === shown) return;
    const was = shown;
    shown = s;
    cafe.show(boardOf(s));
    if (was && was.ask !== s.ask && was.phase !== "done") fresh = FRESH;
    if (
      was &&
      was.ask === s.ask &&
      was.tried === s.tried &&
      was.phase === s.phase &&
      !was.example === !s.example
    )
      return;
    const two = s.ask.is === "start";
    choices.show(choicesOf(s), two ? LINES : NUMBERS, two ? 1.25 : SMALL, CAFE_SIDE);
  };
  show();

  return {
    get on() {
      return on && !opens();
    },
    ...onePlace(
      { id: street.id, name: street.title, drawing: RIDDLE, at: cafeAt(0, 2.5), sight: [nx, 2.5, nz] },
      (on) => {
        choices.calls = on ? "all" : -1;
      },
    ),
    side: CAFE_SIDE,
    facing: () => CAFE_SIDE + Math.PI,
    step(dt, { x, z }, cam, hint = 0) {
      const was = on;
      on = reach.square(on, x, z);
      // Whoever walks away from the help finds the riddle there again.
      if (!on) game.close();
      if (on && !was && !done()) o.onSound("tap");
      if (done()) {
        solved += dt;
        // Whoever walks away leaves it shut, and the next time there are other numbers: also for whoever is back before it has
        // closed.
        if (!on && !door?.beside) left = true;
        if (left) {
          door?.lock();
          if (!door?.open) {
            game.next();
            solved = 0;
            left = false;
          }
        }
      }
      fresh -= dt;
      show();
      watch.step(dt, on, cafeShot(x, z, cam.aspect), cam);
      choices.step(dt, [x, z], 0.5, calm);
      const far = Math.hypot(...fromCafe(x, z));
      name.step((1 - hint) * (1 - watch.look) * Math.min(1, Math.max(0, (13 - far) / 3)), cam, true);
      const near = Math.min(1, Math.max(0, (WAKES - far) / (WAKES - AWAKE)));
      cafe.step(dt, near * near * (3 - 2 * near), door?.open ?? 0, calm, cam);
      tell();
    },
    act() {
      const { here } = choices;
      if (fresh > 0) return;
      const s = game.state;
      if (done()) {
        if (door) return;
        game.next();
        o.onSound("place");
        return;
      }
      if (here < 0 || s.tried.includes(here)) return;
      game.choose(here);
      if (done()) {
        solved = 0;
        door?.unlock();
      }
      const now = game.state;
      const went = done() || (now.known && !s.known);
      o.onSound(went ? "right" : "tap");
      if (went) o.glad();
    },
    hint: () => game.hint(),
    example(way) {
      if (way === "close") game.close();
      else if (way === "open") game.learn();
      else game.turn(way === "on" ? 1 : -1);
      o.onSound("tap");
    },
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      return to && choices.tap(to);
    },
    dispose() {
      cafe.dispose();
      choices.dispose();
      name.dispose();
    },
  };
};
export default make;
