import type { Act } from "@brainy/world/town";
import { fromGround, type PlayOptions, TROVE, TroveField } from "@brainy/world/town/plays";
import { type Spot, sideOfTurn, type TroveTask, trove } from "../../logic";
import { COMPASS } from "../drawings";
import type { Point, Station } from "../fractions/station";
import { drawingOf } from "./trove-drawings";
import { shown as example, REASONS, words } from "./trove-words";

const DIG: Act = {
  name: "לחפור כאן",
  drawing: "M14.500 3.500l6 6M17.500 6.500 9.500 14.500M6.500 11.500l6 6c-2 3-5.500 4-9 3 -1-3.500 0-7 3-9z",
};
const AT = [-1.75, 0, 1.75];
/** How far to both sides and from here to there one is still at it, and how near one comes to begin. */
const STAYS = [3.3, -4.4, 5.1] as const;
const BEGINS = 1.35;

/** Somebody is at it. `on`: they were before. */
export const atTrove = (x: number, z: number, on: boolean) => {
  const [a, b] = fromGround(TROVE.ground, x, z);
  const [side, from, to] = STAYS;
  return on ? Math.abs(a) < side && b > from && b < to : Math.hypot(a, b - TROVE.line) < BEGINS;
};

/** A map, a compass, and something that is hidden in the snow. */
export const troveStation =
  (tasks: readonly TroveTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<trove.Trove> => {
    const id = "trove";
    const game = new trove.Trove({ tasks, kept: trove.keptOf(kept(id)), keep });
    const field = new TroveField(o.stage, o.color);
    const { craft } = field;
    const at = AT.map((x) => craft.spot(x, TROVE.line));
    let shown = "";
    /** The step that somebody stands on. */
    let here: Spot | null = null;

    const show = () => {
      const s = game.state;
      const { task, did, phase, hints } = s;
      const key = JSON.stringify([task.id, s.solved, did, phase, hints]);
      if (key === shown) return;
      shown = key;
      const over = !game.open;
      field.show({
        stands: task.stands,
        dug: did.dug,
        found: over ? task.hidden : null,
        digs: game.free,
        map: {
          turned: task.ask === "turned" ? task.turned : 0,
          cross: task.ask === "map" || task.ask === "turned" ? task.hidden : null,
          scale: trove.scaleOf(task),
          says: task.ask === "scale" ? `1 ס״מ = ${task.scale} צעדים` : "",
          // Once it was found one sees how one went, and with a map in centimetres one always sees how long one of them is.
          way:
            over && task.ask !== "turned" && task.ask !== "steps"
              ? [task.stands[task.from], task.hidden]
              : null,
        },
        dot: hints > 1,
      });
    };
    show();
    return {
      id,
      title: "מפה, מצפן ואוצר",
      drawing: COMPASS,
      game,
      door: craft.spot(0, TROVE.line),
      name: craft.out([-0.35, 2.3, -4.2]),
      side: TROVE.ground[2],
      big: 0.8,
      holds: atTrove,
      shot: (_at, upright) => field.shot(upright),
      doing: () => null,
      reasons: {
        at,
        big: 0.8,
        draw: (r) => {
          const reason = r as trove.Reason;
          const draw = drawingOf(reason);
          return {
            ...(draw ? { draw } : {}),
            under: typeof reason === "string" ? REASONS[reason] : undefined,
          };
        },
      },
      button: () => ({
        act: DIG,
        ready: game.can(here),
        press: () => {
          game.dig(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      words: () => words(game.state),
      example,
      step(dt, me: Point | null, cam) {
        const cell = me && field.cell(me[0], me[1]);
        here = cell ? [cell[0], cell[1]] : null;
        show();
        field.step(dt, cam, me ? [me[0], me[1]] : null);
      },
      // One jump is one centimetre of the map, and with a map that has none it is one step.
      leaps([x, z], turn) {
        const cell = game.free ? field.cell(x, z) : null;
        if (!cell) return null;
        const [a, b] = sideOfTurn(turn - TROVE.ground[2]);
        const many = trove.scaleOf(game.state.task);
        const to = [cell[0] + a * many, cell[1] + b * many] as const;
        const [p, q] = field.spot(to);
        // Nobody comes down on what stands there, or beside the field.
        return field.cell(p, q) && !Object.values(game.state.task.stands).some((s) => trove.same(s, [...to]))
          ? [p, q]
          : null;
      },
      /** A finger on a step brings one to its middle. */
      tap: ([x, z]) => {
        const cell = game.free ? field.cell(x, z) : null;
        return cell ? field.spot(cell) : null;
      },
      dispose: () => field.dispose(),
    };
  };
