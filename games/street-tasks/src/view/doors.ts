import { type Choice, DOORWAYS, type DoorsLook, DoorsRow, type PlayOptions } from "@brainy/world/town/plays";
import { type DoorsTask, doors, outlineOf } from "../logic";
import { CHOOSE } from "./acts";
import { drawingOf, go } from "./doors-drawings";
import { shown as example, NAMES, REASONS, words } from "./doors-words";
import { SAYS } from "./fractions/say";
import type { Pads, Point, Station } from "./fractions/station";
import { reach } from "./reach";

const BIG = 0.92;

/** Three doors, each of them a shape, and one goes through the one that is asked for. */
export const doorsStation =
  (tasks: readonly DoorsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<doors.Doors> => {
    const id = "doors";
    const game = new doors.Doors({ tasks, kept: doors.keptOf(kept(id)), keep });
    const row = new DoorsRow(o.stage);
    const { craft } = row;
    const at = row.pads;
    const whys = row.reasons;
    let pads: Pads = { all: [], at };
    let shown = "";
    let was: Point | null = null;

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
      return {
        name: `${t.id} ${solved}`,
        doors: t.doors.map(outlineOf),
        // One sees what to do until one did it once, and again for whoever asks for help.
        calls: t.doors.map((_, i) => game.can(i) && !off && (solved < SAYS || hints > 0)),
        counts: t.ask === "angles" || t.ask === "floor" ? null : seen,
        cut: t.ask === "angles" ? seen : null,
        alone: over ? pick : null,
        tiles: tiled,
      };
    };
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, s.hints]);
      if (key === shown) return;
      shown = key;
      row.show(look());
      const all: Choice[] = s.task.doors.map((_, i) => ({ draw: go, off: s.did.tried.includes(i) }));
      pads = { at, all };
    };
    const choose = (i: number) => {
      game.choose(i);
      row.passed(i);
      return game.state.phase === "why" ? "right" : "place";
    };
    show();
    return {
      id,
      title: "עוברים בצורה",
      game,
      door: craft.spot(0, DOORWAYS.line),
      name: craft.out([0, 3.9, 0]),
      side: DOORWAYS.ground[2],
      big: BIG,
      holds: (x, z, on) => reach.geometry(on, x, z),
      shot: (_at, upright) => row.shot(upright),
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
      words: () => words(game.state),
      example,
      step(dt, me, cam, player) {
        // One may also simply walk through a door, from either side.
        if (me && was && game.open) {
          const i = row.through([was[0], was[1]], [me[0], me[1]]);
          if (game.can(i)) o.onSound(choose(i));
        }
        was = me;
        show();
        row.step(dt, cam, !!me, player);
      },
      dispose: () => row.dispose(),
    };
  };
