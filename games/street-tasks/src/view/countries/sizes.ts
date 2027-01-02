import { divide } from "@brainy/language";
import {
  type Choice,
  figures,
  fromGround,
  type PlayOptions,
  SIZES,
  type SizesLook,
  SizesMap,
} from "@brainy/world/town/plays";
import { PLACES, type SizesTask, sizes, TOWNS } from "../../logic";
import { CHOOSE } from "../acts";
import { LARGER } from "../drawings";
import type { Pads, Station } from "../fractions/station";
import { drawingOf } from "./sizes-drawings";
import { shown as example, km, latOf, REASONS, waysOf, words } from "./sizes-words";

const AT = [-1.85, 0, 1.85];
/** The country that lies far from the equator, and the other one. */
const COLORS = ["#8fd8f2", "#f6b44a"] as const;
/** How far to both sides and from here to there one is still at it, and how near one comes to begin. */
const STAYS = [3.9, 0.6, 6.2] as const;
const BEGINS = 1.4;
/** The middle of each map that isn't about two countries. */
const MIDS = { where: 20, times: 10, real: 10 } as const;

/** Somebody is at it. `on`: they were before. */
export const atSizes = (x: number, z: number, on: boolean) => {
  const [a, b] = fromGround(SIZES.ground, x, z);
  const [side, from, to] = STAYS;
  return on ? Math.abs(a) < side && b > from && b < to : Math.hypot(a, b - SIZES.line) < BEGINS;
};
/** What is reckoned fills its circle, as it is longer than one number. */
const reckoned = (text: string) => (c: CanvasRenderingContext2D, w: number) =>
  figures(c, text, w / 2, w * 0.62, w * 0.5, { most: w * 0.78 });
/** Where the middle of each country lies, so that the map is turned to both of them. */
const LON: Readonly<Record<keyof typeof PLACES, number>> = {
  greenland: -41,
  africa: 17,
  congo: 24,
  algeria: 3,
  sweden: 17,
  madagascar: 47,
  norway: 14,
  kenya: 38,
  finland: 26,
  vietnam: 106,
  russia: 100,
  canada: -102,
  brazil: -53,
  india: 80,
  kazakhstan: 67,
  ecuador: -78,
  britain: -2,
  uganda: 32,
};

/** A flat map that lies: what is pushed over it is stretched, and shrinks to its real size at the equator. */
export const sizesStation =
  (tasks: readonly SizesTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<sizes.Sizes> => {
    const id = "sizes";
    const game = new sizes.Sizes({ tasks, kept: sizes.keptOf(kept(id)), keep });
    const map = new SizesMap(o.stage);
    const { craft } = map;
    const at = AT.map((x) => map.spot(x));
    let pads: Pads = { all: [], at };
    let shown = "";

    const look = (): SizesLook => {
      const { task: t, did, phase } = game.state;
      const picked = did.pick !== null;
      const over = phase === "why" || phase === "unsure" || phase === "done";
      const nothing = {
        asked: `${t.id} ${game.state.solved}`,
        peeled: false,
        lands: [],
        lats: [],
        tiles: null,
        way: null,
        says: [],
      };
      if (t.ask === "larger") {
        const moves = sizes.movesOf(t.two);
        const stays = t.two[0] === moves ? t.two[1] : t.two[0];
        // Both on the line of the one that stays, one on the other.
        const to: [number, number] = [LON[stays], PLACES[stays].lat];
        const mid = (LON[moves] + LON[stays]) / 2;
        return {
          ...nothing,
          mid,
          peeled: phase === "why" || phase === "unsure",
          lands: [
            { ids: PLACES[stays].ids, color: COLORS[1], at: null },
            { ids: PLACES[moves].ids, color: COLORS[0], at: picked ? to : null },
          ],
          says: picked
            ? []
            : [
                { text: PLACES[moves].name, at: [LON[moves], PLACES[moves].lat] },
                { text: PLACES[stays].name, at: to },
              ],
        };
      }
      if (t.ask === "where") {
        const lat = t.offers[did.pick ?? -1];
        const lon = LON[t.land];
        return {
          ...nothing,
          mid: lon + MIDS.where,
          lats: t.offers,
          lands: [{ ids: PLACES[t.land].ids, color: COLORS[1], at: lat === undefined ? null : [lon, lat] }],
          says: t.offers.map((l) => ({
            text: latOf(l).split(" ")[0] ?? "",
            at: [lon + MIDS.where + 104, l],
          })),
        };
      }
      if (t.ask === "way") {
        const [a, b] = [TOWNS[t.from], TOWNS[t.to]];
        const { round, straight } = waysOf(t);
        const same = sizes.rightOf(t) === 1;
        const mid = (a.lon + b.lon) / 2;
        const says: SizesLook["says"][number][] = [
          { text: a.name, at: [a.lon, a.lat], up: -0.3 },
          { text: b.name, at: [b.lon, b.lat], up: -0.3 },
        ];
        if (picked && !same)
          says.push(
            { text: km(round), at: [mid, top(t)], up: 0.26 },
            { text: km(straight), at: [mid, (a.lat + b.lat) / 2], up: -0.28 },
          );
        return {
          ...nothing,
          mid,
          way: { from: [a.lon, a.lat], to: [b.lon, b.lat], told: picked && !same },
          says,
        };
      }
      const k = sizes.timesAt(t.lat);
      const [wide, high] = t.ask === "real" ? [t.wide, t.high] : [1, 1];
      const offer = t.offers[did.pick ?? -1] ?? 0;
      return {
        ...nothing,
        mid: MIDS[t.ask],
        lats: [t.lat],
        tiles: {
          wide,
          high,
          lat: t.lat,
          times: k,
          // How many one sees is said before, and then one sees them.
          cut: t.ask === "real" ? !over : picked,
          full: t.ask === "real" ? 0 : over ? k * k : offer,
          down: t.ask === "real" && over,
        },
        says: [
          { text: `${t.lat}°`, at: [MIDS[t.ask] - 104, t.lat] },
          { text: "אמיתי", at: [MIDS[t.ask] + SIZES.real, 0], up: -0.42 },
        ],
      };
    };
    const offers = (): Omit<Choice, "off">[] => {
      const { task: t } = game.state;
      if (t.ask === "larger") {
        const one = (i: 0 | 1) => {
          const { name, ids } = PLACES[t.two[i]];
          return { draw: map.shape(ids), under: name };
        };
        return [one(0), { text: "=", under: "כמעט שוות" }, one(1)];
      }
      if (t.ask === "where")
        return t.offers.map((l) => {
          const [deg, side] = latOf(l).split(" ");
          return { text: deg, under: side ?? (l ? "צפון" : "המשווה") };
        });
      if (t.ask === "way")
        return [
          { draw: drawingOf("round", "#ffd166") ?? undefined, under: "הצהוב" },
          { text: "=", under: "אותה דרך" },
          { draw: drawingOf("straight") ?? undefined, under: "הישר" },
        ];
      return t.offers.map((n) => ({ text: `${n}` }));
    };
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, map.ready]);
      if (key === shown) return;
      shown = key;
      map.show(look());
      pads = { at, all: offers().map((c, i) => ({ ...c, off: s.did.tried.includes(i) })) };
    };
    show();
    return {
      id,
      title: "המפה משקרת",
      drawing: LARGER,
      game,
      door: craft.spot(0, SIZES.line),
      name: craft.out([0, 3.4, 0.6]),
      around: map.around,
      side: SIZES.ground[2],
      big: 0.86,
      holds: atSizes,
      shot: (_at, upright) => map.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: 0.86,
        draw: (r) => {
          const text = `${r}`;
          if (text.startsWith("=")) return { draw: reckoned(text.slice(1).replace(":", divide)) };
          const draw = drawingOf(text);
          return { ...(draw ? { draw } : {}), under: REASONS[text] };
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
        map.step(dt, cam, !!me, player);
      },
      dispose: () => map.dispose(),
    };
  };
/** How far north the shortest way between two cities goes. */
function top(t: Extract<SizesTask, { ask: "way" }>) {
  const [a, b] = [TOWNS[t.from], TOWNS[t.to]];
  const r = Math.PI / 180;
  const half = ((b.lon - a.lon) / 2) * r;
  // In the middle between both, as if they lay on the same latitude.
  const lat = ((a.lat + b.lat) / 2) * r;
  return Math.atan(Math.tan(lat) / Math.cos(half)) / r;
}
