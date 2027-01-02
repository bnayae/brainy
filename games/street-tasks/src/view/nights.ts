import type { Act } from "@brainy/world/town";
import {
  drawNeed,
  drawPlant,
  NIGHTS,
  type Plant,
  type PlayOptions,
  type PotLook,
  Pots,
  type PotsLook,
} from "@brainy/world/town/plays";
import { NEEDS, type Need, type NightsTask, nights, plants } from "../logic";
import { CHOOSE, NEXT } from "./acts";
import { POT } from "./drawings";
import { circles } from "./fractions/circles";
import type { Button, Pads, Station } from "./fractions/station";
import { designs, PASSING, REASONS, shown as shownOf, words } from "./nights-words";
import { drawWay, NAMES, pictureOf, plantsWords, pointsOf, WAYS } from "./plants-words";
import { reach } from "./reach";

const BIG = 0.84;
/** The circles of the explanation lie nearer to each other, each under its plant. */
const LEARNS = 0.63;
const INK = "#fff8e6";
/** A moon. */
const MOON: Act = {
  name: "להעביר שבעה לילות",
  drawing: "M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z",
};
/** Back to the pots. */
const DONE: Act = { name: "לחזור לניסוי", drawing: "M4.500 12.500l5 5L19.500 7" };
const goes = (act: Act, then: () => void): Button => ({
  act,
  ready: true,
  press() {
    then();
    return "place";
  },
});
const DEGREES = plants.DEGREES.map((d) => `${d}°`);
type Draw = (c: CanvasRenderingContext2D, w: number) => void;
const pen = (c: CanvasRenderingContext2D) => {
  c.strokeStyle = c.fillStyle = INK;
};
/** One or two of the things that a plant needs, in the near half of a circle. */
const needs =
  (...all: Need[]): Draw =>
  (c, w) => {
    pen(c);
    all.forEach((n, i) => {
      const x = w / 2 + (i - (all.length - 1) / 2) * w * 0.33;
      drawNeed(c, n, x, w * 0.6, w * (all.length > 1 ? 0.33 : 0.42));
    });
  };
/** Pots in two rows: those above have everything, and those below lack something. */
const rows =
  (offer: string): Draw =>
  (c, w) => {
    pen(c);
    c.lineWidth = w * 0.02;
    offer.split(":").forEach((many, row) => {
      for (let i = 0; i < +many; i++) {
        const [x, y] = [
          w / 2 + (i - (+many - 1) / 2) * w * (+many > 3 ? 0.12 : 0.17),
          w * (row ? 0.66 : 0.4),
        ];
        c.beginPath();
        const k = w * (+many > 3 ? 0.05 : 0.07);
        c.moveTo(x - k, y);
        c.lineTo(x + k, y);
        c.lineTo(x + k * 0.7, y + k * 2.4);
        c.lineTo(x - k * 0.7, y + k * 2.4);
        c.closePath();
        if (!row) c.fill();
        c.stroke();
      }
    });
  };
type Small = "heart" | "air" | "sun" | "waves" | "clock" | "star" | "two";
/** What no plant needs, but a reason is about: lines in a square of 100 around the middle. */
const SMALL: Readonly<Record<Small, (c: CanvasRenderingContext2D) => void>> = {
  heart(c) {
    c.moveTo(0, 34);
    c.bezierCurveTo(-52, 0, -36, -38, 0, -14);
    c.bezierCurveTo(36, -38, 52, 0, 0, 34);
  },
  /** Bubbles that go up. */
  air(c) {
    for (const [x, y, r] of [
      [-14, 20, 16],
      [18, 2, 12],
      [-8, -24, 9],
    ] as const) {
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, 7);
    }
  },
  sun(c) {
    c.moveTo(17, 0);
    c.arc(0, 0, 17, 0, 7);
    for (let i = 0; i < 8; i++) {
      const [a, b] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      c.moveTo(a * 28, b * 28);
      c.lineTo(a * 39, b * 39);
    }
  },
  waves(c) {
    for (const y of [-20, 2, 24]) {
      c.moveTo(-38, y);
      c.bezierCurveTo(-24, y - 16, -14, y - 16, 0, y);
      c.bezierCurveTo(14, y + 16, 24, y + 16, 38, y);
    }
  },
  clock(c) {
    c.moveTo(34, 0);
    c.arc(0, 0, 34, 0, 7);
    c.moveTo(0, -20);
    c.lineTo(0, 0);
    c.lineTo(15, 9);
  },
  star(c) {
    for (let i = 0; i <= 10; i++) {
      const [a, r] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? 16 : 38];
      i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  },
  /** Two pots that aren't alike. */
  two(c) {
    for (const [x, y] of [
      [-22, -34],
      [22, -8],
    ] as const) {
      c.moveTo(x - 15, 14);
      c.lineTo(x + 15, 14);
      c.lineTo(x + 10, 38);
      c.lineTo(x - 10, 38);
      c.closePath();
      c.moveTo(x, 14);
      c.lineTo(x, y);
    }
  },
};
const small =
  (what: Small): Draw =>
  (c, w) => {
    pen(c);
    c.save();
    c.translate(w / 2, w * 0.6);
    c.scale((w * 0.42) / 100, (w * 0.42) / 100);
    c.lineWidth = 8;
    c.lineJoin = c.lineCap = "round";
    c.beginPath();
    SMALL[what](c);
    c.stroke();
    c.restore();
  };
/** A plant as it looks after the nights. A low one is drawn larger, or nobody would see its leaves. */
const looks =
  (fate: nights.Fate): Draw =>
  (c, w) => {
    const plant = { ...START.leafy, ...FATES[fate] };
    const high = (w * 0.66) / Math.max(0.58, plant.tall);
    const sheet = document.createElement("canvas");
    [sheet.width, sheet.height] = [Math.round((high * 2) / 3), Math.round(high)];
    const on = sheet.getContext("2d");
    if (on) drawPlant(on, sheet.width, sheet.height, plant);
    c.filter = "brightness(1.25)";
    c.drawImage(sheet, (w - sheet.width) / 2, w * 0.9 - sheet.height);
    c.filter = "none";
  };
/** What is drawn in the circle of a reason, over its words. */
function drawingOf(reason: nights.Reason): Draw {
  switch (reason) {
    case "seeks":
    case "only-light":
      return needs("light");
    case "thirsty":
    case "only-water":
      return needs("water");
    case "slow":
    case "only-warm":
    case "cold":
      return needs("warm");
    case "dark":
      return needs("light");
    case "both":
      return small("two");
    case "healthy":
      return small("heart");
    case "air":
      return small("air");
    case "desert":
      return small("sun");
    case "swamp":
      return small("waves");
    case "chance":
      return small("two");
    case "faster":
      return small("clock");
    case "nicer":
      return small("star");
    default:
      return looks(reason.slice(6) as nights.Fate);
  }
}

/** How a plant of each kind looks when the nights begin, and after them. */
const START: Readonly<Record<NonNullable<PotLook>["from"]["kind"], Plant>> = {
  leafy: { kind: "leafy", tall: 0.42, leaves: 3, large: 0.82, pale: 0, hangs: 0, brown: 0 },
  cactus: { kind: "cactus", tall: 0.6, leaves: 1.3, large: 1, pale: 0, hangs: 0, brown: 0 },
  papyrus: { kind: "papyrus", tall: 0.55, leaves: 3, large: 0.8, pale: 0, hangs: 0, brown: 0 },
};
const FATES: Readonly<Record<nights.Fate, Partial<Plant>>> = {
  well: { tall: 0.74, leaves: 5, large: 1 },
  pale: { tall: 1, leaves: 4, large: 0.44, pale: 0.95 },
  dry: { tall: 0.46, leaves: 3, large: 0.72, hangs: 1, brown: 0.82 },
  small: { tall: 0.45, leaves: 3, large: 0.82 },
  drowned: { tall: 0.5, leaves: 3, large: 0.8, hangs: 0.74, pale: 0.75, brown: 0.18 },
};
const CACTUS: Readonly<Record<nights.Fate, Partial<Plant>>> = {
  well: { tall: 0.95, leaves: 2 },
  pale: { tall: 1, pale: 0.8 },
  dry: { tall: 0.58, pale: 0.2, brown: 0.35 },
  small: { tall: 0.66 },
  drowned: { tall: 0.56, hangs: 0.9, pale: 0.5, brown: 0.4 },
};
export const grownOf = (pot: nights.Pot): Plant => ({
  ...START[pot.kind],
  ...(pot.kind === "cactus" ? CACTUS : FATES)[nights.fateOf(pot)],
});
/** What one sees of a task now. */
export function benchOf({ task: t, phase, solved, shows }: nights.State, offer: string | null): PotsLook {
  const { pots, grown } = nights.potsOf(t, offer);
  const over = phase === "why" || phase === "unsure" || phase === "done";
  const tells: readonly Need[] = t.ask === "design" ? [t.about] : NEEDS;
  return {
    // Once it is solved it is counted, and what stands there stays as it is.
    name: `${t.id} ${phase === "done" && !shows ? solved - 1 : solved}`,
    first: t.ask === "design" ? pots.filter((p) => p.has[t.about]).length : pots.length,
    grown,
    before: t.ask === "read",
    asks: t.ask === "read" && !over ? 1 : null,
    pots: pots.map((p, i) => {
      // What it lacked isn't to be seen around it either, as long as one asks for it.
      const hides = t.ask === "read" && !over && i === 1;
      return {
        from: START[p.kind],
        to: grownOf(p),
        has: hides ? { light: true, water: true, warm: true } : p.has,
        cups: p.cups ?? null,
        tells,
        wet: grown && (p.cups ?? 0) > nights.BEST[p.kind],
      };
    }),
  };
}

/** Pots in the garden, and nights that go by. */
export const nightsStation =
  (tasks: readonly NightsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<nights.Nights> => {
    const id = "nights";
    const game = new nights.Nights({ tasks, kept: nights.keptOf(kept(id)), keep });
    const bench = new Pots(o.stage);
    const { craft, pads: at } = bench;
    const circle = circles();
    let pads: Pads = { all: [], at };
    let shown = "";
    /** What was chosen, as long as the nights go by. Only then one sees what came of it. */
    let waits: number | null = null;

    const draws = (t: NightsTask, offer: string) =>
      t.ask === "dose"
        ? { draw: circle(offer) }
        : t.ask === "design"
          ? { draw: rows(offer), under: designs(t.about)[offer] as string }
          : { draw: needs(...nights.partsOf(offer)) };
    const drawn = new Map<string, ReturnType<typeof draws>>();
    const drawOf = (t: NightsTask, offer: string) => {
      const key = `${t.ask} ${t.ask === "design" ? t.about : ""} ${offer}`;
      const old = drawn.get(key) ?? draws(t, offer);
      drawn.set(key, old);
      return old;
    };
    const told = new Map<string, { under: string; draw: Draw }>();
    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, waits]);
      if (key === shown) return;
      shown = key;
      const offer = waits === null ? game.picked : (game.options[waits] ?? null);
      bench.show(benchOf(s, offer));
      pads = {
        at,
        all: game.options.map((one, i) => ({
          ...drawOf(s.task, one),
          off: s.did.tried.includes(i) || (waits !== null && waits !== i),
        })),
      };
    };
    show();
    const learns = new plants.Explained();
    const spots = bench.spots.map(([x, z]) => craft.spot(x, z));
    /** The circles of the explanation are made once for each of its states. */
    let lying: { of: string; pads: Pads | null } = { of: "", pads: null };
    const more: NonNullable<Station["more"]> = {
      get open() {
        return learns.open;
      },
      pads() {
        const { step, tried, found } = learns.state;
        // What isn't on this device yet can't be gone to, and its circle says so.
        const shut = plants.WAYS.map((w) => step === "on" && o.leads?.(w) === false);
        const of = `${step} ${tried} ${found} ${shut}`;
        if (lying.of === of) return lying.pads;
        const names = step === "on" ? plants.WAYS.map((w) => WAYS[w]) : step === "home" ? NAMES : DEGREES;
        const some = step === "on" || (plants.isGuess(step) && !found);
        lying = {
          of,
          pads: some
            ? {
                at: spots,
                big: LEARNS,
                all: names.map((under, i) => ({
                  under,
                  draw: drawWay(step, i),
                  off: tried.includes(i) || shut[i],
                })),
              }
            : null,
        };
        return lying.pads;
      },
      button(i) {
        const { step, point } = learns.state;
        if (point) return goes(NEXT, () => learns.shut());
        if (learns.asks)
          return {
            act: CHOOSE,
            ready: learns.can(i),
            press: () => (learns.pick(i) ? "right" : "place"),
          };
        if (step !== "on") return goes(NEXT, () => learns.next());
        const way = plants.WAYS[i];
        // Nobody is taken anywhere: one stands in a circle and presses, or goes back to the pots.
        if (way && o.leads?.(way) !== false)
          return goes({ name: WAYS[way], drawing: NEXT.drawing }, () => o.go?.(way));
        return goes(DONE, () => learns.close());
      },
      press(what) {
        if (what === "open") learns.start();
        else if (what === "close") learns.close();
        else if (what === "back") learns.back();
        else learns.press(what);
      },
      hint: () => learns.hint(),
      asks() {
        const { step, tried, seen } = learns.state;
        return learns.asks
          ? { id: `${id}-learns-${step}`, missed: tried.length > 0, hints: seen.size }
          : undefined;
      },
      shows() {
        const { open, state } = learns;
        if (!open && (game.state.phase !== "done" || game.state.shows)) return {};
        const step = (plants.STEPS as readonly plants.Step[]).indexOf(state.step);
        return {
          guide: { name: "הצמחים", at: craft.out([0, 1.5, 0.9]), open, back: open && !learns.first },
          ...(open && step >= 0 ? { steps: { step, of: plants.STEPS.length } } : {}),
          ...(open ? { points: pointsOf(state) } : {}),
        };
      },
    };
    return {
      id,
      more,
      title: "ניסוי לילה",
      drawing: POT,
      game,
      door: craft.spot(0, NIGHTS.line),
      name: craft.out([0, 5.7, 0]),
      side: NIGHTS.ground[2],
      big: BIG,
      holds: (x, z, on) => reach.nights(on, x, z),
      shot: (_at, upright) => bench.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: BIG,
        draw(r) {
          const reason = r as nights.Reason;
          const old = told.get(reason) ?? { under: REASONS[reason], draw: drawingOf(reason) };
          told.set(reason, old);
          return old;
        },
      },
      button: (i) => ({
        act: game.state.task.ask === "read" ? CHOOSE : MOON,
        ready: waits === null && game.can(i),
        press() {
          if (game.state.task.ask === "read") {
            game.choose(i);
            return game.state.phase === "why" ? "right" : "place";
          }
          waits = i;
          return "throw";
        },
      }),
      words: () =>
        learns.open ? plantsWords(learns.state) : waits === null ? words(game.state, game.picked) : PASSING,
      example: shownOf,
      step(dt, me, cam) {
        // Whoever goes away in the middle finds it as it was.
        if (!me || game.state.shows) {
          waits = null;
          if (learns.open) learns.close();
        }
        bench.learns(learns.open ? pictureOf(learns.state) : null);
        show();
        bench.step(dt, cam, !!me);
        if (waits === null || bench.waits) return;
        const i = waits;
        waits = null;
        game.choose(i);
        o.onSound(game.state.phase === "why" ? "right" : "place");
      },
      dispose: () => bench.dispose(),
    };
  };
