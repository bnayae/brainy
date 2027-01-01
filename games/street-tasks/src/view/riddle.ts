import type { Task } from "@brainy/world/town";
import {
  CAFE_SIDE,
  Cafe,
  type Chalk,
  type ChalkLine,
  type Choice,
  Choices,
  cafeAt,
  fromCafe,
  LINES,
  lineIn,
  type MakePlay,
  Mark,
  NUMBERS,
  onGround,
  Watch,
} from "@brainy/world/town/plays";
import {
  bothOf,
  type Line,
  Riddle,
  type RiddleState,
  type RiddleTask,
  riddleKeptOf,
  sumOf,
  tryOut,
} from "../logic";
import { CHOOSE, NEXT } from "./acts";
import { riddle as street } from "./riddle-street";
import { riddleWords } from "./riddle-words";

/** What lies under the feet means something else now, so a second press that came too fast chooses nothing. */
const FRESH = 1;

export { street };

const isLetter = (t: RiddleTask) => t.signs[0] === "x";

/** One side of a line: cup + cup, or with letters 2x. `values`: what was tried for each of them. */
function side(t: RiddleTask, line: Line, values: readonly (number | null)[] = []): Chalk[] {
  const all: { minus: boolean; one: Chalk }[] = [];
  line.forEach((n, k) => {
    const value = values[k];
    const under = value === null || value === undefined ? {} : { under: `${value}` };
    const sign = t.signs[k] ?? "";
    if (isLetter(t) && Math.abs(n) > 1)
      all.push({ minus: n < 0, one: { what: `${Math.abs(n)}${sign}`, ...under } });
    else for (let i = 0; i < Math.abs(n); i++) all.push({ minus: n < 0, one: { what: sign, ...under } });
  });
  all.sort((a, b) => Number(a.minus) - Number(b.minus));
  return all.flatMap(({ minus, one }, i) => (i ? [{ what: minus ? "−" : "+" }, one] : [one]));
}
/** The board as it is now: with a number that was tried under each thing, and what comes out of each line. */
function boardOf({ task: t, ask, phase, chosen }: RiddleState): ChalkLine[] {
  const solved = ask.is !== "value";
  const guess = solved
    ? t.values[t.asks]
    : phase === "unsure" && chosen !== null
      ? ask.of[chosen]
      : undefined;
  const tried = guess === undefined ? null : tryOut(t, guess);
  const lines = t.lines.map((line, i): ChalkLine => {
    const sum = sumOf(t, i);
    const comes = tried?.sums[i];
    const right = tried ? comes === sum : null;
    return {
      all: [
        ...side(t, line, tried?.values),
        { what: "=" },
        // What comes out is written only where it isn't what it should be.
        { what: `${sum}`, ...(right === false && comes !== null ? { under: `${comes}` } : {}) },
      ],
      right,
    };
  });
  const sign = t.signs[t.asks];
  lines.push({
    all: [{ what: sign }, { what: "=" }, { what: guess === undefined ? "?" : `${guess}`, asked: true }],
    right: solved,
  });
  return lines;
}

const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const game = new Riddle({
    tasks: street.packs[0]?.items ?? [],
    kept: riddleKeptOf(o.memory.read()),
    keep: (k) => o.memory.write(k),
  });
  const cafe = new Cafe(o.stage);
  const choices = new Choices(3, o.color);
  const [nx, nz] = cafeAt(0, 0);
  const name = new Mark(street.title, [nx, 6.5, nz], 0.9);
  const watch = new Watch(calm);
  scene.scene.add(cafe.group, choices.group, name.mesh);
  scene.glows.push(choices.group, name.mesh);

  let on = false;
  let shown: RiddleState | null = null;
  let said = "";
  let fresh = 0;

  const tell = () => {
    if (!on) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const { here } = choices;
    const done = s.phase === "done";
    const task: Task = {
      ...riddleWords(s),
      act: done ? NEXT : CHOOSE,
      ready: fresh <= 0 && (done || (here >= 0 && !s.tried.includes(here))),
      asks: { id: `${s.task.id}-${s.solved}-${s.ask.is}`, missed: s.phase === "unsure", hints: s.hints },
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };
  const choicesOf = ({ task, ask, tried, phase }: RiddleState): Choice[] => {
    if (phase === "done") return [];
    if (ask.is === "value") return ask.of.map((n, i) => ({ text: `${n}`, off: tried.includes(i) }));
    if (ask.is === "start")
      return ask.of.map((k, i) => ({ draw: lineIn(side(task, task.lines[k])), off: tried.includes(i) }));
    const sum = bothOf(task);
    const says = { twice: `2x=${sum}`, once: `x=${sum}`, other: `2y=${sum}` };
    return ask.of.map((k, i) => ({ text: says[k], off: tried.includes(i) }));
  };
  const show = () => {
    const s = game.state;
    if (s === shown) return;
    const was = shown;
    shown = s;
    cafe.show(boardOf(s));
    if (was && was.ask !== s.ask && was.phase !== "done") fresh = FRESH;
    if (was && was.ask === s.ask && was.tried === s.tried && was.phase === s.phase) return;
    const two = s.ask.is === "start";
    choices.show(choicesOf(s), two ? LINES : NUMBERS, two ? 1.25 : 1, CAFE_SIDE);
  };
  show();

  return {
    get on() {
      return on;
    },
    side: CAFE_SIDE,
    facing: () => CAFE_SIDE + Math.PI,
    step(dt, { x, z }, cam) {
      const was = on;
      const [right, near] = fromCafe(x, z);
      // The gate beside it is left alone.
      on = Math.abs(right + 0.95) < (on ? 4 : 3) && near > 0.8 && near < (on ? 5.4 : 4.4);
      if (was && !on) game.leave();
      if (on && !was) o.onSound("tap");
      fresh -= dt;
      show();
      watch.step(dt, on, cafe.shot(x, z, cam.aspect < 1), cam);
      choices.step(dt, [x, z], 0.5, calm);
      const far = Math.hypot(x - nx, z - nz);
      name.step((1 - watch.look) * Math.min(1, Math.max(0, (13 - far) / 3)), cam);
      tell();
    },
    act() {
      const { here } = choices;
      if (fresh > 0) return;
      const s = game.state;
      if (s.phase === "done") {
        game.next();
        o.onSound("place");
        return;
      }
      if (here < 0 || s.tried.includes(here)) return;
      game.choose(here);
      const now = game.state;
      const went = now.phase === "done" || now.ask !== s.ask;
      o.onSound(went ? "right" : "tap");
      if (went) o.glad();
    },
    hint: () => game.hint(),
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
