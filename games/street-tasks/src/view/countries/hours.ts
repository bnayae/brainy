import { divide } from "@brainy/language";
import type { Act } from "@brainy/world/town";
import { figures, fromGround, HOURS, HoursMap, type PlayOptions } from "@brainy/world/town/plays";
import { CITIES, type HoursTask, hours } from "../../logic";
import { CLOCK } from "../drawings";
import type { Pads, Station } from "../fractions/station";
import { drawingOf } from "./hours-drawings";
import { degOf, shown as example, REASONS, words } from "./hours-words";

const TELL: Act = {
  name: "כאן",
  drawing: "M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17zM12 7.500v4.500l3.500 2",
};
const SIGNS: Readonly<Record<string, string>> = { later: "+", same: "=", earlier: "−" };
const REASONS_AT = [-2.05, 0, 2.05];
/** How far to both sides and from here to there one is still at it, and how near one comes to begin. */
const STAYS = [3.7, 1.5, 5.2] as const;
const BEGINS = 1.4;

/** Somebody is at it. `on`: they were before. */
export const atHours = (x: number, z: number, on: boolean) => {
  const [a, b] = fromGround(HOURS.ground, x, z);
  const [side, from, to] = STAYS;
  return on ? Math.abs(a) < side && b > from && b < to : Math.hypot(a, b - HOURS.line) < BEGINS;
};

/** What is reckoned fills its circle, as it is longer than one number. */
const reckoned = (text: string) => (c: CanvasRenderingContext2D, w: number) =>
  figures(c, text, w / 2, w * 0.62, w * 0.5, { most: w * 0.78 });

/** What time it is there: a map, the sun over one line of it, and an hour for every other line. */
export const hoursStation =
  (tasks: readonly HoursTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<hours.Hours> => {
    const id = "hours";
    const game = new hours.Hours({ tasks, kept: hours.keptOf(kept(id)), keep });
    const map = new HoursMap(o.stage, o.color);
    const { craft } = map;
    const at = REASONS_AT.map((x) => craft.spot(x, HOURS.line));
    let pads: Pads = { all: [], at: [] };
    let shown = "";
    /** In which circle one stands, and since when it is so. */
    let here = -1;

    const mid = (t: HoursTask) => {
      const seen = t.ask === "hour" ? [...hours.linesOf(t), t.from] : hours.linesOf(t);
      return (Math.min(...seen) + Math.max(...seen)) / 2;
    };
    const show = () => {
      const s = game.state;
      const { task, did, phase } = s;
      // One sees what is on a line that one stands on. What was chosen stays until one goes on to another.
      const stands = game.free && here >= 0 && !did.tried.includes(here) ? here : null;
      const i = stands ?? did.pick;
      const key = JSON.stringify([task.id, s.solved, i, phase, did.tried]);
      if (key === shown) return;
      shown = key;
      const lines = hours.linesOf(task);
      const lon = lines[i ?? -1];
      const tells = task.ask !== "hour" || stands === null;
      const sun = lon === undefined ? 0 : hours.sunAt(task, lon);
      const noon = hours.noonOf(task);
      const middle = mid(task);
      const from = task.ask === "hour" ? task.from : noon;
      const clock = i === null ? null : hours.clockAt(task, i);
      map.show({
        mid: middle,
        noon,
        known: { lon: from, says: hours.say(hours.sunAt(task, from)) },
        line:
          lon === undefined || lon === from
            ? null
            : { lon, says: tells ? hours.say(sun) : "", right: phase === "off" ? false : null },
        board:
          lon === undefined || !tells
            ? hours.say(hours.sunAt(task, from))
            : hours.say(clock === null ? sun : clock),
        // In a circle the sky is the one of its line, and between two of them it goes on from one hour to the next.
        sky:
          task.ask !== "hour"
            ? lon === undefined
              ? null
              : sun
            : hours.sunAt(task, lines[did.pick ?? -1] ?? task.from),
        cities:
          task.ask === "clock"
            ? task.offers.map((c) => ({ text: CITIES[c].name, at: [CITIES[c].lon, CITIES[c].lat] }))
            : [],
      });
      pads = {
        at: lines.map((l) => map.spot(l, middle)),
        all: lines.map((l, k) => {
          const [deg, under] = degOf(l);
          return { text: deg, under, off: did.tried.includes(k) };
        }),
      };
    };
    show();
    return {
      id,
      title: "מה השעה שם?",
      drawing: CLOCK,
      game,
      door: craft.spot(0, HOURS.line),
      name: craft.out([0, 2.6, 0]),
      around: map.around,
      side: HOURS.ground[2],
      big: 0.7,
      holds: atHours,
      shot: (_at, upright) => map.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: 0.94,
        draw: (r) => {
          const text = `${r}`;
          if (text.startsWith("=")) return { draw: reckoned(text.slice(1).replace(":", divide)) };
          const draw = drawingOf(text);
          return { ...(draw ? { draw } : { text: SIGNS[text] }), under: REASONS[text] };
        },
      },
      button: (i) => ({
        act: TELL,
        ready: game.can(i),
        press: () => {
          game.choose(i);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      words: (i) => words(game.state, i),
      example,
      step(dt, me, cam, player) {
        here = me && game.free ? nearest(me, pads.at) : -1;
        show();
        map.step(dt, cam, !!me, player);
      },
      dispose: () => map.dispose(),
    };
  };
/** The circle that somebody stands in, or -1. */
function nearest([x, z]: readonly [number, number, number?], all: Pads["at"]) {
  const far = all.map(([a, b]) => Math.hypot(a - x, b - z));
  const least = Math.min(...far);
  return least < 0.95 ? far.indexOf(least) : -1;
}
