import type { Act } from "@brainy/world/town";
import type { PlayOptions } from "@brainy/world/town/plays";
import { type FractionsTask, mosaic } from "../../logic";
import { TILES } from "../drawings";
import { circles } from "./circles";
import { floorOf } from "./floor";
import { shown as example, words } from "./mosaic-words";
import { holds, LINES } from "./reach";
import { plain } from "./say";
import type { Station } from "./station";

const LIGHT: Act = {
  name: "להאיר עד כאן",
  drawing:
    "M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.600 10.800c.700.600 1 1.300 1 2.200h5.200c0-.900.300-1.600 1-2.200A6 6 0 0 0 12 3.500z",
};
const PADS = [-1.7, 0, 1.7];
const LINE = LINES.mosaic;

/** The floor of light: a part of an amount, and a part of a part. */
export const mosaicStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<mosaic.Mosaic> => {
    const id = "mosaic";
    const game = new mosaic.Mosaic({
      tasks: tasks.filter((t) => t.at === "mosaic"),
      kept: mosaic.keptOf(kept(id)),
      keep,
    });
    const floor = floorOf(o.stage, id);
    const { tiles } = floor;
    const { craft } = tiles;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const drawOf = circles();
    let on: { row: number; column: number } | null = null;
    const show = () => {
      const { task, did, phase, shows } = game.state;
      const all = mosaic.size(task);
      tiles.cut(all.rows, all.columns);
      // Before it is said the tiles show what it would be from here.
      const said = phase === "do" && !shows ? null : did;
      const lit = said ?? (on && game.open ? mosaic.litAt(task, on) : { rows: 0, columns: 0 });
      const name = (n: number, of: number) => plain({ n, of });
      tiles.show(
        lit.rows,
        lit.columns,
        said
          ? {
              ...(task.down ? { rows: name(lit.rows, all.rows) } : {}),
              columns: name(lit.columns, all.columns),
              ...(game.open ? {} : { both: `${lit.rows * lit.columns}` }),
            }
          : {},
        phase === "off",
      );
    };
    show();
    return {
      id,
      title: "רצפת האור",
      drawing: TILES,
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 2.6, 0]),
      side: Math.PI / 2,
      big: 0.82,
      holds: holds.mosaic,
      shot: (_at, upright) => tiles.shot(upright),
      doing: () => null,
      reasons: { at, draw: (r) => ({ draw: drawOf(r as mosaic.Reason) }) },
      button: () => ({
        act: LIGHT,
        ready: game.open && !!on,
        press: () => {
          if (on) game.light(on);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      example,
      words: () => words(game.state),
      step(dt, me, cam) {
        if (me) floor.by = id;
        if (floor.by !== id) return;
        on = me ? tiles.tileAt(me[0], me[1]) : null;
        show();
        tiles.step(dt, cam, !!me);
      },
      tap(to) {
        const tile = tiles.tileAt(to[0], to[1]);
        return tile && game.open ? tiles.tile(tile.row, tile.column) : null;
      },
      dispose: () => floor.dispose(),
    };
  };
