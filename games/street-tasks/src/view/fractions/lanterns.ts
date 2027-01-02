import type { Act } from "@brainy/world/town";
import {
  barsInCircle,
  type Choice,
  InHand,
  type LanternHue,
  type PlayOptions,
  Lanterns as Rope,
  type RopeLook,
} from "@brainy/world/town/plays";
import { Clues, type FractionsTask, lanterns } from "../../logic";
import { ROPE } from "../drawings";
import { CLUES, shown as example, words } from "./lanterns-words";
import { pointsOf } from "./points";
import { holds, LINES } from "./reach";
import type { Pads, Point, Station } from "./station";

const HANG: Act = {
  name: "לתלות כאן",
  drawing:
    "M3 4c6 2.500 12 2.500 18 0M12 6v3M8.500 11.500L12 9l3.500 2.500zM9 11.500l.800 7.500h4.400l.800-7.500",
};
const LINE = LINES.lanterns;
/** Before each of the gaps lies a circle. */
const PADS: Readonly<Record<number, readonly number[]>> = { 2: [-1.325, 1.325], 3: [-1.75, 0, 1.75] };

/** A rope from 0 on, and lanterns on it: every number has its place, however it is written. */
export const lanternsStation =
  (tasks: readonly FractionsTask[]) =>
  (
    o: PlayOptions,
    kept: (id: string) => unknown,
    keep: (kept: unknown) => void,
  ): Station<lanterns.Lanterns> => {
    const id = "lanterns";
    const game = new lanterns.Lanterns({
      tasks: tasks.filter((t) => t.at === "lanterns"),
      kept: lanterns.keptOf(kept(id)),
      keep,
    });
    const rope = new Rope(o.stage);
    const { craft } = rope;
    const hand = new InHand(o.over);
    const spots = (n: number): readonly Point[] => (PADS[n] ?? []).map((x) => craft.spot(x, LINE));
    const at = { 2: spots(2), 3: spots(3) };
    const drawn = new Map<string, NonNullable<Choice["draw"]>>();
    let pads: Pads = { all: [], at: [] };
    let made: unknown = null;
    const points = pointsOf(game, new Clues(lanterns.cluesOf), CLUES, () => pads);

    const hues = (hung: readonly string[], mine: string): [LanternHue[], LanternHue] => [
      hung.map((h, i) =>
        h === "1/2" ? "half" : h.includes(".") ? "point" : i || hung.length < 2 ? "half" : "first",
      ),
      mine.includes(".") ? "point" : "mine",
    ];
    const look = (): RopeLook => {
      const { task, did } = game.state;
      const { hung, mine, most } = task;
      const f = (text: string) => lanterns.placeOf(text) / most;
      const [others, own] = hues(hung, mine);
      const gap = did.pick;
      const right = lanterns.gapOf(task);
      const ends = [0, ...hung.map(f), 1];
      // In the middle of the gap that was chosen, when it doesn't belong there.
      const to =
        gap === null ? null : gap === right ? f(mine) : ((ends[gap] ?? 0) + (ends[gap + 1] ?? 1)) / 2;
      return {
        most,
        hung: hung.map((text, i) => ({ text, f: f(text), hue: others[i] ?? "half" })),
        mine: { text: mine, f: f(mine), hue: own },
        to,
      };
    };
    const show = () => {
      const s = game.state;
      if (made === s) return;
      made = s;
      const all = lanterns.gaps(s.task);
      pads = {
        at: at[all.length as 2 | 3],
        all: all.map((i) => ({ draw: () => {}, off: s.did.tried.includes(i) })),
      };
      rope.show(look());
    };
    const drawOf = (r: lanterns.Reason) => {
      const { task } = game.state;
      const near = lanterns.beside(task);
      const [others, own] = hues(task.hung, task.mine);
      const key = JSON.stringify([near, r, task.most, others, own]);
      const draw =
        drawn.get(key) ??
        barsInCircle(
          [
            { ...lanterns.partsOf(near), hue: others[task.hung.indexOf(near)] ?? "half" },
            { ...r, hue: own },
          ],
          task.most,
        );
      drawn.set(key, draw);
      return draw;
    };
    show();
    return {
      id,
      title: "פנסים על חבל",
      drawing: ROPE,
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 2.6, 0]),
      side: Math.PI / 2,
      big: 0.82,
      holds: holds.lanterns,
      shot: (_at, upright) => rope.shot(upright),
      doing: () => pads,
      reasons: { at: at[3], draw: (r) => ({ draw: drawOf(r as lanterns.Reason) }) },
      button: (here) => ({
        act: HANG,
        ready: game.can(here),
        press: () => {
          game.choose(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      example,
      words: () => points.words() ?? words(game.state),
      more: points.more,
      step(dt, me, cam) {
        points.step(!!me);
        show();
        rope.step(dt, cam, !!me, hand.step(dt, !!me && game.state.did.pick === null));
      },
      dispose() {
        hand.drop();
        rope.dispose();
      },
    };
  };
