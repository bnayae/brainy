import type { Act } from "@brainy/world/town";
import {
  type Cleave,
  type Corner,
  Crate,
  type CrateLook,
  type CratePlace,
  FRUIT,
  type FruitKind,
  type PlayOptions,
  type Squeeze,
  type Troupe,
} from "@brainy/world/town/plays";
import { type FruitTask, fruit } from "../logic";
import { CHOOSE } from "./acts";
import { handed, saidOf, swiped } from "./by-hand";
import { circles } from "./fractions/circles";
import type { Pads, Station, Words } from "./fractions/station";
import { REASONS, shown as shownOf, words } from "./fruit-words";
import { reach } from "./reach";

const BIG = 0.84;
/** A box, seen from a corner. */
const PACK: Act = {
  name: "לארוז",
  drawing: "M12 3.500 20 8v8.500L12 21l-8-4.500V8zM4 8l8 4.500L20 8M12 12.500V21",
};
const signed = (t: FruitTask, o: fruit.Offer) =>
  typeof o === "number" ? `${o}` : `${o.of}${t.ask === "near" ? "−" : "+"}${o.part}`;
const melons = (t: string) => t.replaceAll("תפוז", "אבטיח");
const all = (n: number, of: CratePlace): CratePlace[] => Array.from({ length: Math.max(0, n) }, () => of);

/** What one sees of a task now: how the box is packed, and what is wrong with it. */
export function boxOf({ task: t, phase, shows }: fruit.State, offer: fruit.Offer | null) {
  const over = phase === "why" || phase === "unsure" || phase === "done";
  // One finds another name for it once it is turned. An example only shows how it is packed.
  const turned = over && t.ask === "pack" && !shows;
  const look = (
    o: Omit<CrateLook, "name" | "turned" | "part" | "out" | "side" | "over" | "treat"> & Partial<CrateLook>,
  ) => ({
    turned: false,
    part: null,
    out: 0,
    treat: null,
    side: "",
    over: [],
    ...o,
  });
  if (t.ask === "pack" || t.ask === "half") {
    if (typeof offer !== "number") {
      // Before the first try: the box as it was, or an empty one.
      if (t.ask === "half")
        return look({
          rows: t.rows,
          cols: t.cols,
          places: all(t.rows * t.cols, "fruit"),
          side: `${t.rows}`,
          over: [`${t.cols}`],
        });
      return look({ rows: 4, cols: 5, places: all(20, "empty") });
    }
    const { rows, cols, empty, out } = fruit.packed(t, offer);
    return look({
      rows,
      cols,
      places: [...all(rows * cols - empty, "fruit"), ...all(empty, "lacks")],
      out,
      turned,
      // Once it was turned one counts it, and it says its name only when that was found.
      side: turned ? (phase === "done" ? `${cols}` : "") : `${rows}`,
      over: turned ? (phase === "done" ? [`${rows}`] : []) : [`${cols}`],
    });
  }
  const { each, of, part } = fruit.partOf(t);
  const said = typeof offer === "number" || !offer ? null : offer.part;
  const cols = t.ask === "split" ? t.cols : fruit.roundOf(t.cols);
  const first = cols - each;
  /** The number of a place in the second part, counted column after column, from the right when they are taken away. */
  const taken = said ?? 0;
  const places = Array.from({ length: t.rows * cols }, (_, i): CratePlace => {
    const [r, c] = [Math.floor(i / cols), i % cols];
    if (t.ask === "split") {
      if (c < first || said === null) return "fruit";
      return (c - first) * t.rows + r < taken ? "fruit" : "lost";
    }
    if (said === null) return "fruit";
    const n = (cols - 1 - c) * t.rows + r;
    if (n < taken) return c < first ? "lacks" : "gone";
    return c >= first ? "lost" : "fruit";
  });
  const plus = t.ask === "split";
  return look({
    rows: t.rows,
    cols,
    places,
    part: first,
    side: `${t.rows}`,
    // What the parts come to is said once it was found, and where it comes from stays to be told.
    over: over
      ? plus
        ? [`${of}`, `${part}`]
        : ["", `−${part}`]
      : plus
        ? ["10", `${each}`]
        : ["", `${each}`],
  });
}

/** What happens in the hands of those who are there, and the corner where it does. */
export interface Feats {
  corner: typeof Corner;
  orange?: typeof Squeeze;
  melon?: typeof Cleave;
  apple?: never;
}
/** What lies in the box, one after the other. */
const KINDS: readonly FruitKind[] = ["orange", "melon"];
/** An open box before the fruit stand, that is packed with rows that are all as long. */
export const fruitStation =
  (tasks: readonly FruitTask[], kinds = KINDS, feats?: Feats) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<fruit.Fruit> => {
    const id = "fruit";
    let kind = kinds[0] as FruitKind;
    /** The same words, about the fruit of this stand. */
    const named = ({ name, text }: Words): Words =>
      kind === "melon" ? { name: melons(name), text: melons(text) } : { name, text };
    const game = new fruit.Fruit({ tasks, kept: fruit.keptOf(kept(id)), keep });
    const { calm } = o.stage;
    const troupe: Troupe = { over: (make) => o.over?.(make), come: (x, z) => o.come?.(x, z) };
    const corners = new Map<Crate, Corner>();
    const crates = kinds.map((k) => {
      const Feat = feats?.[k];
      if (!feats || !Feat) return [k, new Crate(o.stage, k)] as const;
      let corner: Corner | null = null;
      const made = new Crate(o.stage, k, (c) => {
        corner = new feats.corner(c, calm);
        return new Feat(c, calm, troupe, corner);
      });
      if (corner) corners.set(made, corner);
      return [k, made] as const;
    });
    let [, crate] = crates[0] as (typeof crates)[number];
    const { craft, pads: at } = crate;
    const circle = circles();
    let pads: Pads = { all: [], at };
    let shown = "";

    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase]);
      if (key === shown) return;
      shown = key;
      // Once it is solved it is counted, and the box stays as it is.
      const over = s.phase === "done" && !s.shows;
      const nth = over ? s.solved - 1 : s.solved;
      const treat = !over ? null : fruit.treatOf(s, nth) ? "prize" : "plain";
      const now = crates[nth % crates.length];
      if (now) [kind, crate] = now;
      for (const [, other] of crates) if (other !== crate) other.hide();
      crate.show({ name: `${s.task.id} ${nth}`, ...boxOf(s, game.picked), treat });
      pads = {
        at,
        all: game.options.map((offer, i) => ({
          draw: circle(signed(s.task, offer)),
          off: s.did.tried.includes(i),
        })),
      };
    };
    show();
    return {
      id,
      title: "דוכן הפירות",
      game,
      door: craft.spot(0, FRUIT.line),
      name: craft.out([0.5, 3.9, 0.6]),
      side: FRUIT.ground[2],
      facing: () => (crate.hand.faces == null ? null : FRUIT.ground[2] + crate.hand.faces),
      big: BIG,
      holds: (x, z, on) => reach.fruit(on, x, z),
      shot: (_at, upright) => crate.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        big: BIG,
        draw: (r) => (REASONS[`${r}`] ? { under: REASONS[`${r}`] } : { draw: circle(`${r}`) }),
      },
      button: (i) => ({
        act: game.state.task.ask === "pack" || game.state.task.ask === "half" ? PACK : CHOOSE,
        ready: game.can(i),
        press() {
          game.choose(i);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      after: () => (game.state.phase === "done" && !game.state.shows ? handed(crate) : null),
      hold: (x, y, cam) => swiped(crate, x, y, cam, () => o.onSound("throw")),
      words: () => {
        const said = named(words(game.state, game.picked));
        const text = saidOf(crate, kind);
        return text ? { ...said, text } : said;
      },
      example: (task) => shownOf(task).map(named),
      step(dt, me, cam) {
        show();
        const near = me && craft.in(me[0], me[1]);
        crate.step(dt, cam, !!me, near);
        corners.get(crate)?.monkey.step(dt, near ? Math.max(-1, Math.min(1, (near[0] - 2.8) / 3)) : 0);
      },
      dispose() {
        for (const [, one] of crates) one.dispose();
      },
    };
  };
