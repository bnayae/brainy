import type { Act } from "@brainy/world/town";
import { JETS_ROW, type Jet, type JetsLook, JetsRow, type PlayOptions } from "@brainy/world/town/plays";
import { type JetsTask, jets } from "../logic";
import { JETS } from "./drawings";
import { circles } from "./fractions/circles";
import type { Pads, Station } from "./fractions/station";
import { comes, shown as example, reasonOf, words } from "./jets-words";
import { reach } from "./reach";

const BIG = 0.84;
/** A drop: the water rises. */
const RISE: Act = {
  name: "להעלות את המים",
  drawing: "M12 3.500c3.400 4.300 6 7.300 6 10.500a6 6 0 0 1-12 0c0-3.200 2.600-6.200 6-10.500z",
};
const NONE: Pads = { all: [], at: [] };
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
/** What one sees of a task now. `picked`: what was chosen last. `slow`: they come one by one, so that one sees what they are. */
export function rowOf(
  { task: t, phase, solved, hints, shows }: jets.State,
  picked: jets.Offer | null,
  slow = false,
): JetsLook {
  const at = jets.askedAt(t);
  const many = jets.manyOf(t);
  const right = picked !== null && phase !== "off";
  const over = phase === "done";
  const far = t.ask === "far";
  const first = jets.isFirst(t);
  const row = Array.from({ length: many }, (_, i): Jet => {
    const high = jets.highOf(t, i);
    const asked: Jet = { high: null, says: "?", hue: "water" };
    if (far) {
      // So many jumps were chosen, and they lead that far.
      const goes = picked === null ? 3 : picked;
      if (i < 4) return { high, says: `${high}`, hue: "water" };
      if (i > goes) return i === at ? asked : { high: 0, says: null, hue: "water" };
      const says = i < at ? null : right ? (over ? `${high}` : "?") : "";
      return { high, says, hue: right && i === at ? "right" : right ? "water" : "off" };
    }
    // The one after it is for whoever found the first one.
    if (i > at && first)
      return over
        ? { high, says: `${high}`, hue: "right" }
        : right
          ? asked
          : { high: 0, says: null, hue: "water" };
    if (i === at)
      return picked === null ? asked : { high: picked, says: `${picked}`, hue: right ? "right" : "off" };
    return { high, says: `${high}`, hue: "water" };
  });
  const seen = Array.from({ length: many }, (_, i) => jets.highOf(t, i));
  // In the first level one sees how much is added. Later that is what one looks for, so it is written only in an
  // example, or when it is about it.
  const steps = (shows?.step ?? 0) > 0;
  const tells = first || far || over || steps || (phase !== "do" && (!right || t.how === "grow"));
  const begins = phase === "do" && !hints && !steps;
  return {
    // Once it is solved it is counted, and what stands there stays as it is.
    name: `${t.id} ${over && !shows ? solved - 1 : solved}`,
    jets: row,
    most: Math.max(...seen, ...(far ? [] : t.offers)),
    line: !far && (picked !== null || hints > 0 || steps),
    goes: null,
    counts: far,
    pace: begins && slow ? "slow" : far || begins ? "quick" : "once",
    jumps: Array.from({ length: many - 1 }, (_, i) => {
      const [a, b] = [row[i]?.high, row[i + 1]?.high];
      if (!tells || !a || !b) return null;
      // Ten jets have no room for more words, and there the colour says it.
      return far ? "" : signed(b - a);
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
    /** The levels that one has seen come slowly in this visit. */
    const met = new Set<string>();
    /** The task that came so. */
    let slowly = "";
    let here = false;
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, s.hints, s.shows?.step, here]);
      if (key === shown) return;
      shown = key;
      // What is new comes slowly, and begins once somebody is there to see it.
      const kind = s.task.ask === "far" ? "far" : "first";
      const slow =
        here && !s.shows && s.phase === "do" && (kind === "far" || jets.isFirst(s.task)) && !met.has(kind);
      const look = rowOf(s, game.picked, slow);
      if (slow) {
        met.add(kind);
        slowly = look.name;
      }
      fountain.show(look.name === slowly ? { ...look, name: `${look.name} slowly` } : look);
      pads = {
        at,
        all: game.options.map((n, i) => ({
          draw: circle(`${n}`),
          off: s.did.tried.includes(i),
        })),
      };
    };
    show();
    return {
      id,
      title: "מה הסילון הבא?",
      drawing: JETS,
      game,
      door: craft.spot(0, JETS_ROW.line),
      name: craft.out([0, 8.1, 0.5]),
      side: JETS_ROW.ground[2],
      big: BIG,
      holds: (x, z, on) => reach.jets(on, x, z),
      shot: (_at, upright) => fountain.shot(upright),
      // First one sees what stands there, and then one is asked.
      doing: () => (fountain.comes ? NONE : pads),
      reasons: {
        at,
        big: BIG,
        draw: (r) => ({ draw: circle(reasonOf(game.state.task, `${r}`)) }),
      },
      button: (i) => ({
        act: RISE,
        ready: game.can(i),
        press() {
          game.choose(i);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      words: () => (fountain.comes ? comes(game.state.task) : words(game.state, game.picked)),
      example,
      step(dt, me, cam) {
        here = !!me;
        show();
        fountain.step(dt, cam, !!me);
      },
      dispose: () => fountain.dispose(),
    };
  };
