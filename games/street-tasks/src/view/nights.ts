import type { Act } from "@brainy/world/town";
import {
  drawNeed,
  NIGHTS,
  type Plant,
  type PlayOptions,
  type PotLook,
  Pots,
  type PotsLook,
} from "@brainy/world/town/plays";
import { NEEDS, type Need, type NightsTask, nights } from "../logic";
import { CHOOSE } from "./acts";
import { circles } from "./fractions/circles";
import type { Pads, Station } from "./fractions/station";
import { designs, PASSING, REASONS, words } from "./nights-words";
import { reach } from "./reach";

const BIG = 0.84;
const INK = "#fff8e6";
/** A moon. */
const MOON: Act = {
  name: "להעביר שבעה לילות",
  drawing: "M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z",
};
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
/** What is drawn over the words of a reason. */
function drawingOf(reason: nights.Reason): Draw | undefined {
  const only = reason.startsWith("only-") ? (reason.slice(5) as Need) : null;
  if (only) return needs(only);
  if (reason === "both") return undefined;
  const of: Partial<Record<nights.Reason, Need>> = {
    seeks: "light",
    thirsty: "water",
    slow: "warm",
    dark: "light",
  };
  const need = of[reason];
  return need && needs(need);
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
export function benchOf({ task: t, phase, solved }: nights.State, offer: string | null): PotsLook {
  const { pots, grown } = nights.potsOf(t, offer);
  const over = phase === "why" || phase === "unsure" || phase === "done";
  const tells: readonly Need[] = t.ask === "design" ? [t.about] : NEEDS;
  return {
    // Once it is solved it is counted, and what stands there stays as it is.
    name: `${t.id} ${phase === "done" ? solved - 1 : solved}`,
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
    const told = new Map<string, { under: string; draw?: Draw }>();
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
    return {
      id,
      title: "ניסוי לילה",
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
      words: () => (waits === null ? words(game.state, game.picked) : PASSING),
      step(dt, me, cam) {
        // Whoever goes away in the middle finds it as it was.
        if (!me) waits = null;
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
