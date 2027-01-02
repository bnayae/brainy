import {
  type Choice,
  fromGround,
  ISLAND,
  type IslandLook,
  IslandTable,
  type PlayOptions,
} from "@brainy/world/town/plays";
import { type HeightsTask, heights } from "../../logic";
import { CHOOSE } from "../acts";
import { MOUNTAIN } from "../drawings";
import type { Pads, Station } from "../fractions/station";
import { drawingOf, mapOf, sideOf } from "./heights-drawings";
import { shown as example, NAMES, REASONS, words } from "./heights-words";

const AT = [-1.85, 0, 1.85];
const BIG = 0.9;
/** The two ways up, each in its own colour. */
const COLORS = ["#e5493a", "#2f7ddb"] as const;
/** How far to both sides and from here to there one is still at it, and how near one comes to begin. */
const STAYS = [3.3, 1.7, 4.9] as const;
const BEGINS = 1.35;

/** Somebody is at it. `on`: they were before. */
export const atHeights = (x: number, z: number, on: boolean) => {
  const [a, b] = fromGround(ISLAND.ground, x, z);
  const [side, from, to] = STAYS;
  return on ? Math.abs(a) < side && b > from && b < to : Math.hypot(a, b - ISLAND.line) < BEGINS;
};

/** An island that sinks into its map, and stands up out of it. */
export const heightsStation =
  (tasks: readonly HeightsTask[]) =>
  (
    o: PlayOptions,
    kept: (id: string) => unknown,
    keep: (kept: unknown) => void,
  ): Station<heights.Heights> => {
    const id = "heights";
    const game = new heights.Heights({ tasks, kept: heights.keptOf(kept(id)), keep });
    const table = new IslandTable(o.stage);
    const { craft } = table;
    const at = AT.map((x) => table.spot(x));
    let pads: Pads = { all: [], at };
    let shown = "";

    const look = (): IslandLook => {
      const { task: t, did, phase, shows } = game.state;
      const step = shows?.step ?? 0;
      const over = !game.open;
      const all: IslandLook = {
        name: t.id,
        height: (x, z) => heights.heightOf(t.tops, x, z),
        flat: false,
        sea: 0,
        ways: [],
        counts: false,
        flag: null,
      };
      const [top] = t.tops;
      switch (t.ask) {
        case "shape":
          // It sinks into the map that was found, and then the sea shows what a line is.
          return {
            ...all,
            flat: phase === "why" || phase === "unsure" || step === 1,
            sea: phase === "done" ? 2 : 0,
          };
        case "steep":
          return {
            ...all,
            flat: did.pick === null,
            ways: t.ways.map((a, i) => ({
              points: heights.wayOf(t.tops, a),
              says: NAMES[i] ?? "",
              color: COLORS[i] ?? COLORS[0],
            })),
            flag: top ? [top.x, top.z] : null,
          };
        case "climb": {
          const way = heights.wayOf(t.tops, t.way, t.line);
          return {
            ...all,
            flat: phase !== "done",
            ways: [{ points: way, says: "", color: COLORS[0] }],
            counts: over || phase === "off" || step > 0,
            flag: way[1],
          };
        }
        case "sea":
          return { ...all, flat: did.pick === null, sea: did.pick === null ? 0 : t.up };
        case "side":
          return { ...all, flat: !over };
      }
    };
    const offers = (t: HeightsTask): Omit<Choice, "off">[] => {
      switch (t.ask) {
        case "shape":
          return heights.threeOf(t).map(({ tops }) => ({ draw: mapOf(tops) }));
        case "side":
          return heights.threeOf(t).map(({ tops }) => ({ draw: sideOf(tops) }));
        case "steep":
          return [{ text: NAMES[0] }, { text: "=", under: "אותו דבר" }, { text: NAMES[1] }];
        case "climb":
          return t.offers.map((n) => ({ text: `${n}`, under: "מטר" }));
        case "sea":
          return [1, 2, 3].map((n) => ({ text: `${n}`, under: n === 1 ? "אי אחד" : "איים" }));
      }
    };
    /** A map is painted once, and not again at each step. */
    let drawn: { of: string; all: Omit<Choice, "off">[] } = { of: "", all: [] };
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, s.shows?.step]);
      if (key === shown) return;
      shown = key;
      table.show(look());
      if (drawn.of !== s.task.id) drawn = { of: s.task.id, all: offers(s.task) };
      pads = { at, all: drawn.all.map((c, i) => ({ ...c, off: s.did.tried.includes(i) })) };
    };
    show();
    return {
      id,
      title: "קווי הגובה",
      drawing: MOUNTAIN,
      game,
      around: table.around,
      door: craft.spot(0, ISLAND.line),
      name: craft.out([0, 3.1, 0.2]),
      side: ISLAND.ground[2],
      big: BIG,
      holds: atHeights,
      shot: (_at, upright) => table.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: BIG,
        draw: (r) => {
          const reason = `${r}`;
          const draw = drawingOf(reason);
          return { ...(draw ? { draw } : {}), under: REASONS[reason] };
        },
      },
      button: (i) => ({
        act: CHOOSE,
        ready: game.can(i),
        press: () => {
          game.choose(i);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      words: () => words(game.state),
      example,
      step(dt, me, cam, player) {
        show();
        table.step(dt, cam, !!me, player);
      },
      dispose: () => table.dispose(),
    };
  };
