import type { Act } from "@brainy/world/town";
import {
  Crate,
  type CrateLook,
  type CratePlace,
  type Does,
  FRUIT,
  type FruitKind,
  type PlayOptions,
} from "@brainy/world/town/plays";
import { type FruitTask, fruit } from "../logic";
import { CHOOSE } from "./acts";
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
/** What one does by hand with one of the fruits, as the button says it. */
const HANDS: Readonly<Record<Does, Act>> = {
  // A fruit with its leaf, in a hand that is open.
  take: {
    name: "לקחת אחד",
    drawing:
      "M7.500 8.500a4.500 4.500 0 1 0 9 0 4.500 4.500 0 1 0-9 0M12 4c.3-1.300 1.200-2 2.500-2M3.500 14.500c3 5.500 14 5.500 17 0M12 18.600V22",
  },
  // Half a fruit that is turned on a cone, over a glass.
  squeeze: {
    name: "לסחוט",
    drawing:
      "M6.500 9a5.500 5.500 0 0 1 11 0zM12 9v3M8 14.500l.8 7h6.400l.8-7zM19 4.500c1.500 1 2 2.500 1.700 4.200M20.700 8.700l-1.900-1M20.700 8.700l1.300-1.700",
  },
  cut: {
    name: "לחתוך",
    drawing:
      "M3.500 16.500C8 17 14 13 17 7.500l-2.500-2C11.500 10 7.500 14 3.500 16.500zM17 7.500l3.500-3.500M6 20.500h12",
  },
  again: {
    name: "לחתוך שוב",
    drawing:
      "M3.500 16.500C8 17 14 13 17 7.500l-2.500-2C11.500 10 7.500 14 3.500 16.500zM17 7.500l3.500-3.500M6 20.500h12",
  },
  // A quarter with a bite in it.
  bite: {
    name: "לנגוס",
    drawing:
      "M3 9.500c1 6 5 9.500 9 9.500s8-3.500 9-9.500h-4.500a2 2 0 0 1-3.300 1.300 2 2 0 0 1-3.200-.2A2 2 0 0 1 7.500 9.500zM9 14.500v.1M14.500 15v.1",
  },
};
/** And what is said meanwhile. */
const SAID: Readonly<Record<FruitKind, Partial<Record<Does, string>>>> = {
  orange: { take: "רוצה מיץ? לוקחים תפוז אחד", squeeze: "לוחצים וסוחטים" },
  melon: {
    take: "לוקחים אבטיח אחד הצידה",
    cut: "מחליקים עליו אצבע, או לוחצים",
    again: "יש חצי. חותכים גם אותו לשניים",
    bite: "חצי של חצי הוא רבע. טועמים?",
  },
};
const signed = (t: FruitTask, o: fruit.Offer) =>
  typeof o === "number" ? `${o}` : `${o.of}${t.ask === "near" ? "−" : "+"}${o.part}`;
const GOT = { orange: "מיץ טרי, לדרך!", melon: "טעים! רבע, פחות ביס אחד" } as const;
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

/** What lies in the box, one after the other. */
const KINDS: readonly FruitKind[] = ["orange", "melon"];
/** An open box before the fruit stand, that is packed with rows that are all as long. */
export const fruitStation =
  (tasks: readonly FruitTask[], kinds = KINDS) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<fruit.Fruit> => {
    const id = "fruit";
    let kind = kinds[0] as FruitKind;
    /** The same words, about the fruit of this stand. */
    const named = ({ name, text }: Words): Words =>
      kind === "melon" ? { name: melons(name), text: melons(text) } : { name, text };
    const game = new fruit.Fruit({ tasks, kept: fruit.keptOf(kept(id)), keep });
    const crates = kinds.map((k) => [k, new Crate(o.stage, k)] as const);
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
      after() {
        const { does, waits } = crate.hand;
        if (!does || game.state.phase !== "done" || game.state.shows) return null;
        return {
          act: HANDS[does],
          ready: waits,
          press() {
            crate.hand.press();
            return does === "cut" || does === "again" ? "throw" : "place";
          },
        };
      },
      hold(x, y, cam) {
        const { does } = crate.hand;
        // A finger cuts, and the one button does the same.
        if ((does !== "cut" && does !== "again") || !crate.under(x, y, cam)) return null;
        let done = false;
        return (to, down) => {
          if (done || !crate.through([x, y], [to, down], cam)) return;
          done = true;
          if (!crate.hand.waits) return;
          crate.hand.press();
          o.onSound("throw");
        };
      },
      words: () => {
        const said = named(words(game.state, game.picked));
        const { does, got } = crate.hand;
        const text = got ? GOT[kind] : does && SAID[kind][does];
        return text ? { ...said, text } : said;
      },
      example: (task) => shownOf(task).map(named),
      step(dt, me, cam) {
        show();
        crate.step(dt, cam, !!me, me && craft.in(me[0], me[1]));
      },
      dispose() {
        for (const [, one] of crates) one.dispose();
      },
    };
  };
