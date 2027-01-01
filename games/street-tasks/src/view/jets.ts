import type { Act } from "@brainy/world/town";
import { JETS_ROW, type Jet, type JetsLook, JetsRow, type PlayOptions } from "@brainy/world/town/plays";
import { type JetsTask, jets } from "../logic";
import { circles } from "./fractions/circles";
import type { Pads, Station } from "./fractions/station";
import { REASONS, words } from "./jets-words";
import { reach } from "./reach";

const BIG = 0.84;
/** A drop: the water rises. */
const RISE: Act = {
  name: "להעלות את המים",
  drawing: "M12 3.500c3.400 4.300 6 7.300 6 10.500a6 6 0 0 1-12 0c0-3.200 2.600-6.200 6-10.500z",
};
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
/** What one sees of a task now. `picked`: what was chosen last. */
export function rowOf({ task: t, phase, solved, hints }: jets.State, picked: jets.Offer | null): JetsLook {
  const at = jets.askedAt(t);
  const many = jets.manyOf(t);
  const right = picked !== null && phase !== "off";
  const over = phase === "done";
  const far = t.ask === "far";
  const row = Array.from({ length: many }, (_, i): Jet => {
    const high = jets.highOf(t, i);
    if (i === at)
      return picked === null
        ? { high: null, says: "?", hue: "water" }
        : { high: jets.worth(t, picked), says: `${jets.worth(t, picked)}`, hue: right ? "right" : "off" };
    // Those between the fourth and the tenth one come once one has reached it.
    if (far && i > 3) return { high: right ? high : 0, says: null, hue: "water" };
    return { high, says: `${high}`, hue: "water" };
  });
  const seen = Array.from({ length: many }, (_, i) => jets.highOf(t, i));
  // The jumps are what one looks for, so they are written only for whoever asked, or when it is about them.
  const tells = !far && (over || (hints > 1 && !right) || (phase !== "do" && (!right || t.how === "grow")));
  return {
    // Once it is solved it is counted, and what stands there stays as it is.
    name: `${t.id} ${over ? solved - 1 : solved}`,
    jets: row,
    most: Math.max(...seen, ...t.offers.map((o) => jets.worth(t, o))),
    line: picked !== null || hints > 0,
    goes: far && phase === "off" ? jets.answerOf(t) : null,
    counts: far,
    jumps: Array.from({ length: many - 1 }, (_, i) => {
      const [a, b] = [row[i]?.high, row[i + 1]?.high];
      return tells && a !== null && b !== null && a !== undefined && b !== undefined ? signed(b - a) : null;
    }),
  };
}

/** The fountain in the square, whose jets are numbers in a row. */
export const jetsStation =
  (tasks: readonly JetsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<jets.Jets> => {
    const id = "jets";
    const game = new jets.Jets({ tasks, kept: jets.keptOf(kept(id)), keep });
    const fountain = new JetsRow(o.stage);
    const { craft, pads: at } = fountain;
    const circle = circles();
    let pads: Pads = { all: [], at };
    let shown = "";
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, s.hints]);
      if (key === shown) return;
      shown = key;
      fountain.show(rowOf(s, game.picked));
      pads = {
        at,
        all: game.options.map((n, i) => ({
          draw: circle(typeof n === "number" ? `${n}` : jets.sumOf(s.task, n)),
          off: s.did.tried.includes(i),
        })),
      };
    };
    show();
    return {
      id,
      title: "המזרקה שמציירת קו",
      game,
      door: craft.spot(0, JETS_ROW.line),
      name: craft.out([0, 5.2, 1]),
      side: JETS_ROW.ground[2],
      big: BIG,
      holds: (x, z, on) => reach.jets(on, x, z),
      shot: (_at, upright) => fountain.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: BIG,
        draw(r) {
          const under = REASONS[`${r}`];
          return under ? { under } : { draw: circle(`${r}`) };
        },
      },
      button: (i) => ({
        act: RISE,
        ready: game.can(i),
        press() {
          game.choose(i);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      words: () => words(game.state, game.picked),
      step(dt, me, cam) {
        show();
        fountain.step(dt, cam, !!me);
      },
      dispose: () => fountain.dispose(),
    };
  };
