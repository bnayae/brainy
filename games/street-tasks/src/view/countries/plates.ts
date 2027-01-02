import {
  type Choice,
  fromGround,
  PLATES,
  Plates,
  type PlatesLook,
  type PlayOptions,
} from "@brainy/world/town/plays";
import { FIRES, LANDS, MOVES, type PlatesTask, plates, SPOTS } from "../../logic";
import { CHOOSE } from "../acts";
import { APART } from "../drawings";
import type { Pads, Station } from "../fractions/station";
import { drawingOf } from "./plates-drawings";
import { shown as example, LETTERS, REASONS, unders, words } from "./plates-words";

const AT = [-1.85, 0, 1.85];
const BIG = 0.88;
/** How far to both sides and from here to there one is still at it, and how near one comes to begin. */
const STAYS = [3.1, 1.3, 4.7] as const;
const BEGINS = 1.3;
/** The middle of the map lies in the ocean that the fires go around. */
const MID = 192;
/** What one sees far behind, by how its plates move. */
const BEHIND = { apart: "fire", together: "snow", aside: "fault" } as const;
const DREW: readonly string[] = ["rift", "mount", "broken"];

/** Somebody is at it. `on`: they were before. */
export const atPlates = (x: number, z: number, on: boolean) => {
  const [a, b] = fromGround(PLATES.ground, x, z);
  const [side, from, to] = STAYS;
  return on ? Math.abs(a) < side && b > from && b < to : Math.hypot(a, b - PLATES.line) < BEGINS;
};

/** A piece of the ground whose plates one moves, and sees what comes of it. */
export const platesStation =
  (tasks: readonly PlatesTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<plates.Plates> => {
    const id = "plates";
    const game = new plates.Plates({ tasks, kept: plates.keptOf(kept(id)), keep });
    const ground = new Plates(o.stage);
    const { craft } = ground;
    const at = AT.map((x) => ground.spot(x));
    let pads: Pads = { all: [], at };
    let shown = "";

    const look = (): PlatesLook => {
      const { task: t, did, solved } = game.state;
      const over = !game.open;
      const all: PlatesLook = {
        asked: `${t.id} ${solved}`,
        moves: null,
        sea: false,
        behind: "fire",
        arrows: null,
        says: [],
        map: null,
      };
      switch (t.ask) {
        // Whatever one chooses is done, and one sees what comes of it.
        case "make": {
          const moves = MOVES[did.pick ?? -1] ?? null;
          return { ...all, moves, arrows: moves, behind: BEHIND[LANDS[t.land].moves] };
        }
        case "comes": {
          const { moves } = LANDS[t.land];
          // What comes of it is the question, so it is seen only when it was answered.
          return {
            ...all,
            moves: over ? moves : null,
            arrows: moves,
            behind: over ? BEHIND[moves] : "hills",
          };
        }
        case "sinks":
        case "fire":
          return { ...all, sea: true, moves: over ? "sinks" : null, arrows: "sinks" };
        case "years":
          return {
            ...all,
            moves: over ? "apart" : null,
            arrows: "apart",
            says: over ? [{ text: `${t.years ? plates.comesTo(t) : t.far} ס״מ`, x: 0, y: 1.5 }] : [],
          };
        case "quakes":
          return {
            ...all,
            behind: "fault",
            map: {
              mid: MID,
              fires: FIRES,
              says: t.spots.map((s, i) => ({ text: LETTERS[i] ?? "", lon: SPOTS[s].lon, lat: SPOTS[s].lat })),
            },
          };
      }
    };
    const offers = (t: PlatesTask): Omit<Choice, "off">[] => {
      switch (t.ask) {
        case "make":
          return MOVES.map((m) => ({ draw: drawingOf(m), under: unders.MOVED[m] }));
        case "comes":
          return MOVES.map((m, i) => ({ draw: drawingOf(DREW[i] ?? ""), under: unders.COMES[m] }));
        case "sinks":
          return [
            { draw: drawingOf("sea"), under: "הים" },
            { draw: drawingOf("none"), under: "אף אחד" },
            { draw: drawingOf("land"), under: "היבשה" },
          ];
        case "fire":
          return [{ under: "בים" }, { under: "ליד החוף" }, { under: "רחוק מהים" }].map((c, i) => ({
            ...c,
            text: LETTERS[i],
          }));
        case "years":
          return t.offers.map((n) => ({ text: `${n}`, under: t.years === undefined ? "שנים" : "ס״מ" }));
        case "quakes":
          return t.spots.map((s, i) => ({ text: LETTERS[i], under: SPOTS[s].name }));
      }
    };
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase]);
      if (key === shown) return;
      shown = key;
      ground.show(look());
      pads = { at, all: offers(s.task).map((c, i) => ({ ...c, off: s.did.tried.includes(i) })) };
    };
    show();
    return {
      id,
      title: "הלוחות שזזים",
      drawing: APART,
      game,
      around: ground.around,
      door: craft.spot(0, PLATES.line),
      name: craft.out([0, 2.6, 0.6]),
      side: PLATES.ground[2],
      big: BIG,
      holds: atPlates,
      shot: (_at, upright) => ground.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: BIG,
        draw: (r) => ({ draw: drawingOf(`${r}`), under: REASONS[`${r}`] }),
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
        ground.step(dt, cam, !!me, player);
      },
      dispose: () => ground.dispose(),
    };
  };
