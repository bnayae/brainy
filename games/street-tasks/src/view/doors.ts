import type { Act } from "@brainy/world/town";
import { type Choice, DOORWAYS, type DoorsLook, DoorsRow, type PlayOptions } from "@brainy/world/town/plays";
import { Clues, type DoorsTask, doors, outlineOf } from "../logic";
import { CHOOSE } from "./acts";
import { drawingOf, go } from "./doors-drawings";
import { CLUES, shown as example, NAMES, REASONS, words } from "./doors-words";
import { SAYS } from "./fractions/say";
import type { Pads, Point, Station } from "./fractions/station";
import { reach } from "./reach";

const BIG = 0.92;
/** Whoever runs through a door on the way here didn't read yet what is asked, so that is no answer, in seconds. */
const READS = 1.5;
/** What one pressed at the sides is read, and one goes on. */
const READ: Act = { name: "הבנתי, לשערים", drawing: "M4.500 12.500l5 5L19.500 7" };
/** Three shapes, as they stand there. */
const SHAPES = "M12 3l4.500 8h-9zM3 14.500l2-1.200h3l2 1.200v3.500l-2 2H5l-2-2zM14 13.500h7v7h-7z";

/** Three doors, each of them a shape, and one goes through the one that is asked for. */
export const doorsStation =
  (tasks: readonly DoorsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<doors.Doors> => {
    const id = "doors";
    const game = new doors.Doors({ tasks, kept: doors.keptOf(kept(id)), keep });
    const clues = new Clues();
    const row = new DoorsRow(o.stage);
    const { craft } = row;
    const whys = row.reasons;
    let pads: Pads = { all: [], at: row.pads };
    let shown = "";
    let was: Point | null = null;
    /** For how long somebody is here. */
    let here = 0;

    /** One looks for the door, and may find out more at the sides. */
    const finds = () => game.open && !game.state.shows;
    const reads = () => finds() && !!clues.open;
    const look = (): DoorsLook => {
      const { task: t, did, phase, hints, solved } = game.state;
      const { pick } = did;
      const off = phase === "off";
      const over = !game.open;
      const seen = off || over ? pick : null;
      const door = seen === null ? null : t.doors[seen];
      const n = door ? doors.sidesOf(door) : 0;
      const tiled =
        t.ask === "floor" && door ? { sides: n, angle: doors.angleOf(n), ...doors.around(n) } : null;
      const clue = reads() ? clues.open : null;
      return {
        name: `${t.id} ${solved}`,
        lit: clue === "corner" ? 2 : clue === "side" || clue === "straight" ? 1 : 0,
        slice: clue === "triangle" || clue === "cut",
        doors: t.doors.map(outlineOf),
        // One sees what to do until one did it once, and again for whoever asks for help.
        calls: t.doors.map((_, i) => game.can(i) && !off && !clue && (solved < SAYS || hints > 0)),
        counts: clue || t.ask === "angles" || t.ask === "floor" ? null : seen,
        cut: !clue && t.ask === "angles" ? seen : null,
        alone: over ? pick : null,
        tiles: clue ? null : tiled,
      };
    };
    const show = () => {
      const s = game.state;
      if (!s.shows) clues.begin(`${s.task.id} ${s.solved}`);
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, s.hints, reads() && clues.open]);
      if (key === shown) return;
      shown = key;
      row.show(look());
      const all: Choice[] = s.task.doors.map((_, i) => ({ draw: go, off: s.did.tried.includes(i) }));
      pads = { at: row.pads, all };
    };
    const choose = (i: number) => {
      clues.close();
      game.choose(i);
      row.passed(i);
      return game.state.phase === "why" ? "right" : "place";
    };
    show();
    return {
      id,
      title: "מכירים צורות",
      drawing: SHAPES,
      game,
      door: craft.spot(0, DOORWAYS.line),
      name: craft.out([0, 3.9, 0]),
      side: DOORWAYS.ground[2],
      big: BIG,
      holds: (x, z, on) => reach.geometry(on, x, z),
      shot: (at, upright, aspect) => row.shot(upright, [at[0], at[1]], aspect),
      doing: () => pads,
      reasons: {
        at: whys,
        big: BIG,
        draw: (r) => {
          const reason = `${r}`;
          if (reason.startsWith("#")) return { text: NAMES[Number(reason.slice(1))] };
          const draw = drawingOf(reason);
          return { ...(draw ? { draw } : {}), under: REASONS[reason] };
        },
      },
      button: (i) => ({ act: CHOOSE, ready: game.can(i), press: () => choose(i) }),
      words: () => (clues.open && reads() ? CLUES[clues.open].says(game.state.task) : words(game.state)),
      more: {
        get open() {
          return reads();
        },
        // The doors stay where they are, and one may go through them at once.
        pads: () => pads,
        button: () => ({
          act: READ,
          ready: true,
          press() {
            clues.close();
            return "place";
          },
        }),
        press: (what) => clues.press(game.state.task, what),
        shows() {
          if (!finds()) return {};
          const { task, phase } = game.state;
          return {
            points: clues.all(task, phase === "off").map(({ id: clue, open, seen, next }, i) => ({
              id: clue,
              name: CLUES[clue].name,
              drawing: CLUES[clue].drawing,
              side: i % 2 ? ("right" as const) : ("left" as const),
              ...(open && { open: "last" as const }),
              seen,
              next,
            })),
          };
        },
        asks: () => undefined,
        hint() {
          clues.close();
          game.hint();
        },
      },
      example,
      step(dt, me, cam, player) {
        // One may also simply walk through a door, from either side.
        here = me ? here + dt : 0;
        if (me && was && game.open && here > READS) {
          const i = row.through([was[0], was[1]], [me[0], me[1]]);
          if (game.can(i)) o.onSound(choose(i));
        }
        was = me;
        // Whoever goes away or looks at an example comes back to the question itself.
        if (!me || game.state.shows) clues.close();
        show();
        row.step(dt, cam, !!me, player);
      },
      dispose: () => row.dispose(),
    };
  };
