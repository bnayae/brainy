import type { Act } from "@brainy/world/town";
import { type PlayOptions, Race } from "@brainy/world/town/plays";
import { boats, type FractionsTask } from "../../logic";
import { words } from "./boats-words";
import { circles } from "./circles";
import { plain } from "./say";
import type { Pads, Station } from "./station";

const SAIL: Act = {
  name: "להשיט",
  drawing:
    "M12 3v12M12 4.500c3.500 1.500 5.500 4.500 6 8.500h-6M10 7c-2 1.500-3.200 3.500-3.700 6H10M3.500 16.500h17c-.800 2.500-2.500 4-5 4h-7c-2.500 0-4.200-1.500-5-4z",
};
const PADS = [-2.35, 0, 2.35];

/** The canal: two boats show which of two fractions is larger. */
export const boatsStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<boats.Boats> => {
    const id = "boats";
    const game = new boats.Boats({
      tasks: tasks.filter((t) => t.at === "boats"),
      kept: boats.keptOf(kept(id)),
      keep,
    });
    const race = new Race(o.stage);
    const { craft } = race;
    const at = PADS.map((x) => race.pad(x));
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { two, by } = s.task;
      const rest = by === "rest" && !game.open;
      race.show(two, s.did.pick !== null, rest ? [boats.rest(two[0]), boats.rest(two[1])] : null);
      pads = {
        at,
        all: [plain(two[0]), "=", plain(two[1])].map((t, i) => ({
          draw: drawOf(t),
          off: s.did.tried.includes(i),
        })),
      };
    };
    show();
    return {
      id,
      title: "איזה שבר גדול יותר?",
      game,
      door: race.pad(0),
      name: craft.out([0, 2.6, 0]),
      side: Math.PI,
      big: 0.98,
      holds(x, z, on) {
        const [a, b] = craft.in(x, z);
        return on ? Math.abs(a) < 4.9 && Math.abs(b) < 2 : Math.hypot(a, b) < 1.3;
      },
      shot: (_at, upright) => race.shot(upright),
      doing: () => pads,
      reasons: { at, draw: (r) => ({ draw: drawOf(r as boats.Reason) }) },
      button: (here) => ({
        act: SAIL,
        ready: game.can(here),
        press: () => {
          game.choose(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      words: () => words(game.state),
      step(dt, at, cam) {
        show();
        race.step(dt, cam, !!at);
      },
      dispose: () => race.dispose(),
    };
  };
