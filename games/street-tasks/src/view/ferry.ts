import type { Act } from "@brainy/world/town";
import { FERRY_QUAY, Ferry, type FerryLook, type PlayOptions } from "@brainy/world/town/plays";
import { type FerryTask, ferry } from "../logic";
import { CHOOSE } from "./acts";
import { FERRY } from "./drawings";
import { shown as example, reasonsOf, words } from "./ferry-words";
import { circles } from "./fractions/circles";
import type { Pads, Station } from "./fractions/station";
import { reach } from "./reach";

const BIG = 0.84;
/** A boat under sail. */
const SAIL: Act = {
  name: "להזמין סירות",
  drawing: "M4 15.500h16l-2.500 4.500h-11zM11.500 15.500V4l6 8.500h-6",
};
/** A bar of so many places, and so many of them are full: what is left over, beside what one boat needs. */
const bar = (each: number, full: number) => (c: CanvasRenderingContext2D, w: number) => {
  const wide = (w * 0.66) / each;
  const [x, y, high] = [w * 0.17, w * 0.52, w * 0.2];
  c.strokeStyle = c.fillStyle = "#fff8e6";
  c.lineWidth = w * 0.02;
  for (let i = 0; i < each; i++) {
    c.beginPath();
    c.roundRect(x + i * wide + wide * 0.1, y, wide * 0.8, high, w * 0.02);
    if (i < full) c.fill();
    c.stroke();
  }
};
/** What one sees of a task now. `picked`: the number that was chosen last. */
export function dockOf({ task: t, phase, solved, shows }: ferry.State, picked: number | null): FerryLook {
  const { full, left } = ferry.parted(t);
  const wrong = phase === "off";
  const look: FerryLook = {
    // Once it is solved it is counted, and what stands there stays as it is.
    name: `${t.id} ${phase === "done" && !shows ? solved - 1 : solved}`,
    things: t.things,
    each: t.each,
    boats: [0],
    lacks: { boat: 0, quay: 0 },
    left: false,
    empty: false,
    rope: null,
    rest: false,
    says: false,
    counted: 0,
  };
  if (t.ask === "back") {
    const { boats } = ferry.loaded(t, 0);
    const lacks = { boat: 0, quay: Math.max(0, (picked ?? 0) - t.things) };
    return { ...look, boats, lacks, left: wrong && !lacks.quay, says: true, counted: picked ?? 0 };
  }
  if (t.ask === "rope") {
    if (picked === null) return { ...look, rope: [t.things] };
    const cut = Math.min(picked, full);
    const rest = t.things - cut * t.each;
    return {
      ...look,
      boats: Array.from({ length: picked }, (_, i) => (i < full ? t.each : 0)),
      rope: [...Array.from({ length: cut }, () => t.each), ...(rest ? [rest] : [])],
      rest: rest > 0,
      empty: picked > full,
    };
  }
  if (picked === null) return look;
  const { boats, lacks } = ferry.loaded(t, picked);
  return {
    ...look,
    boats,
    says: true,
    left: wrong,
    empty: wrong && t.ask === "boats",
    lacks: {
      // Whoever says that one is full sees what is missing in it.
      boat: lacks || (wrong && t.ask === "full" && picked === full + 1 ? t.each - left : 0),
      quay: 0,
    },
  };
}

/** The quay in the west, where one asks how many boats have to come. */
export const ferryStation =
  (tasks: readonly FerryTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<ferry.Ferry> => {
    const id = "ferry";
    const game = new ferry.Ferry({ tasks, kept: ferry.keptOf(kept(id)), keep });
    const quay = new Ferry(o.stage);
    const { craft, pads: at } = quay;
    const circle = circles();
    let pads: Pads = { all: [], at };
    let shown = "";
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase]);
      if (key === shown) return;
      shown = key;
      quay.show(dockOf(s, game.picked));
      pads = {
        at,
        all: game.options.map((n, i) => ({ draw: circle(`${n}`), off: s.did.tried.includes(i) })),
      };
    };
    show();
    return {
      id,
      title: "כמה סירות צריך?",
      drawing: FERRY,
      game,
      door: craft.spot(0, FERRY_QUAY.line),
      name: craft.out([0, 2.6, 1]),
      side: FERRY_QUAY.ground[2],
      big: BIG,
      holds: (x, z, on) => reach.ferry(on, x, z),
      shot: (_at, upright) => quay.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: BIG,
        draw(r) {
          const { task } = game.state;
          const under = reasonsOf(task)[`${r}`];
          if (!under) return { draw: circle(`${r}`) };
          const { left } = ferry.parted(task);
          return { under, draw: bar(task.each, r === "short" ? left : r === "more" ? task.each : 0) };
        },
      },
      button: (i) => ({
        act: game.state.task.ask === "last" || game.state.task.ask === "back" ? CHOOSE : SAIL,
        ready: game.can(i),
        press() {
          game.choose(i);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      words: () => words(game.state, game.picked),
      example,
      step(dt, me, cam) {
        show();
        quay.step(dt, cam, !!me);
      },
      dispose: () => quay.dispose(),
    };
  };
