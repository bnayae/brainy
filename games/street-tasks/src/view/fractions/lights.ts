import type { Act } from "@brainy/world/town";
import type { Hundred, PlayOptions } from "@brainy/world/town/plays";
import { Clues, type FractionsTask, lights } from "../../logic";
import { HUNDRED } from "../drawings";
import { circles } from "./circles";
import { floorOf } from "./floor";
import { alsoAs, CLUES, shown as example, rightOf, words } from "./lights-words";
import { pointsOf } from "./points";
import { ASIDE, holds } from "./reach";
import type { Pads, Point, Station } from "./station";

const LIGHT: Act = {
  name: "להדליק עד כאן",
  drawing:
    "M15.500 12a3.500 3.500 0 1 0-7 0a3.500 3.500 0 1 0 7 0M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100",
};
const PICK: Act = { name: "לבחור בעיגול הזה", drawing: "M4.500 12.500l5 5L19.500 7" };
const PADS = [-1.75, 0, 1.75];
const LINE = 2.95;
const BLUE = "#9be9f0";
/** Just before the floor one lights a whole column, so that nobody has to stand on its very last light. */
const BEFORE = 0.55;
/** A tile that a finger pointed at is the one that is meant, as long as one stands so near to it, in metres. */
const NEAR = 0.34;

/** The floor of light in ten columns of ten: decimal numbers and percents are ways of writing the same lights. */
export const lightsStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<lights.Lights> => {
    const id = "lights";
    const game = new lights.Lights({
      tasks: tasks.filter((t) => t.at === "lights"),
      kept: lights.keptOf(kept(id)),
      keep,
    });
    const floor = floorOf(o.stage, "mosaic");
    const { tiles } = floor;
    const { craft } = tiles;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const drawOf = circles();
    let on: { row: number; column: number } | null = null;
    let meant: { row: number; column: number } | null = null;
    /** Where one came to rest at it. From there every step counts again. */
    let rest: Point | null = null;
    let was: Point | null = null;
    let pads: Pads | null = null;
    let made: unknown = null;
    let glad = false;
    const points = pointsOf(game, new Clues(lights.cluesOf), CLUES, () => pads);

    /** Over the middle of so many lights. */
    const over = (n: number) => Math.max(1, Math.ceil(n / lights.COLUMN)) / 2;
    const look = (): Hundred => {
      const { task, did, phase, shows, reasons, chosen } = game.state;
      const { open } = points;
      if (open) {
        const clue = CLUES[open];
        return {
          lit: clue.lit?.(task) ?? 0,
          ...(clue.around && { around: [{ lights: clue.around, color: BLUE }] }),
        };
      }
      const [asked = "", other = ""] = task.asked;
      const [a = 0, b = 0] = lights.wants(task);
      if (task.does === "compare") {
        if (did.pick === null)
          return {
            lit: did.lit,
            ...(did.lit ? { says: [{ text: did.lit === a ? asked : other, at: over(did.lit) }] } : {}),
          };
        // The smaller one is lit, and a line around the larger one shows what is missing.
        const [[less, small], [much, large]] = (
          a <= b
            ? [
                [a, asked],
                [b, other],
              ]
            : [
                [b, other],
                [a, asked],
              ]
        ) as [[number, string], [number, string]];
        return {
          lit: less,
          says: [
            { text: small, at: over(less) },
            { text: large, at: Math.max(2 * over(much) + 0.9, over(less) + 2.6), color: BLUE },
          ],
          around: [{ lights: much, color: BLUE }],
        };
      }
      if (phase === "do" && !shows) {
        const lit = on ? lights.upTo(on) : 0;
        return { lit, ...(lit && { says: [{ text: `${lit}`, at: over(lit) }] }) };
      }
      const wrong = phase === "unsure" ? reasons?.all[chosen ?? -1] : undefined;
      const n = wrong === undefined ? 0 : lights.lightsIn(wrong);
      const text =
        phase === "off"
          ? alsoAs(asked, did.lit)
          : phase === "done"
            ? rightOf(task)
            : did.lit === a
              ? asked
              : `${did.lit}`;
      return {
        lit: did.lit,
        says: [
          ...(did.lit ? [{ text, at: over(did.lit), ...(phase === "off" && { color: "#ffd0c6" }) }] : []),
          ...(wrong && n < 100 ? [{ text: wrong, at: -1.25, row: 1.5, color: "#ffd0c6" }] : []),
        ],
        around:
          wrong && Number.isInteger(n) && n < 100
            ? [{ lights: n, wrong: true }]
            : phase === "why" || phase === "done"
              ? [{ lights: did.lit }]
              : [],
      };
    };
    const show = () => {
      const s = game.state;
      if (made !== s) {
        made = s;
        const all = lights.options(s.task);
        pads =
          all.length && !s.shows
            ? { at, all: all.map((text, i) => ({ draw: drawOf(text), off: s.did.tried.includes(i) })) }
            : null;
        const over = s.phase === "done" && !s.shows;
        if (over && !glad) tiles.glad();
        glad = over;
      }
      tiles.hundred(look());
    };
    show();
    return {
      id,
      title: "מאה אורות",
      drawing: HUNDRED,
      game,
      door: craft.spot(...ASIDE),
      name: craft.out([ASIDE[0], 2.4, ASIDE[1]]),
      side: Math.PI / 2,
      big: 0.82,
      holds: holds.lights,
      // The lights are smaller than the tiles, so a wide picture comes nearer. It goes along with whoever is beside them.
      shot(at, upright) {
        const aside = Math.max(0, craft.in(at[0], at[1])[0] - (upright ? 2.3 : 3.4));
        return upright
          ? craft.shot([aside, 8.9, 8.9], [aside, 0, 0.3], 58)
          : craft.shot([aside, 5.5, 5.9], [aside, 0, 0.35], 46);
      },
      doing: () => pads,
      reasons: { at, draw: (r) => ({ draw: drawOf(r as lights.Reason) }) },
      button: (here) =>
        game.compares
          ? {
              act: PICK,
              ready: game.can(here),
              press: () => {
                game.choose(here);
                return game.state.phase === "why" ? "right" : "place";
              },
            }
          : {
              act: LIGHT,
              ready: game.free && !!on,
              press: () => {
                if (on) game.light(on);
                return game.state.phase === "why" ? "right" : "place";
              },
            },
      example,
      words: () => points.words() ?? words(game.state, !!on),
      more: points.more,
      step(dt, me, cam) {
        points.step(!!me);
        if (me) floor.by = id;
        if (floor.by !== id) return;
        on = me ? tiles.tileAt(me[0], me[1], BEFORE) : null;
        if (me && meant) {
          const [x, z] = tiles.tile(meant.row, meant.column);
          if (Math.hypot(me[0] - x, me[1] - z) < NEAR) {
            on = meant;
            if (!rest && was && Math.hypot(me[0] - was[0], me[1] - was[1]) < 0.001) rest = me;
          }
          if (rest && Math.hypot(me[0] - rest[0], me[1] - rest[1]) > 0.06) meant = null;
        }
        was = me;
        show();
        tiles.step(dt, cam, !!me);
      },
      tap(to) {
        const tile = tiles.tileAt(to[0], to[1]);
        if (!tile || !game.free || game.compares) return null;
        meant = tile;
        rest = null;
        return tiles.tile(tile.row, tile.column);
      },
      dispose: () => floor.dispose(),
    };
  };
