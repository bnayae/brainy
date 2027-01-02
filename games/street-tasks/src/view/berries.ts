import {
  BERRY_STAND,
  BerryVan,
  berryHand,
  Crate,
  type CratePlace,
  Friend,
  type PlayOptions,
  type Troupe,
} from "@brainy/world/town/plays";
import { type BerriesTask, berries, type fruitMade } from "../logic";
import { CHOOSE } from "./acts";
import { shown as example, words } from "./berries-words";
import { handed, saidOf, swiped } from "./by-hand";
import { BERRY } from "./drawings";
import { circles } from "./fractions/circles";
import type { Pads, Station } from "./fractions/station";
import { reach } from "./reach";

const BIG = 0.84;

/** What lies in the box. Until one has said how many places it takes they are all still empty. */
export function boxOf({ task: t, phase }: berries.State, said: number | null) {
  const sum = berries.sumOf(t);
  const most = Math.max(...t.offers, berries.roundOf(sum));
  const cols = berries.colsOf(sum);
  const rows = Math.ceil(most / cols);
  const shown = phase === "why" || phase === "unsure" || phase === "done";
  const is = shown ? sum : phase === "off" ? said : null;
  const { places: lies, out } = is === null ? { places: null, out: 0 } : berries.packed(t, is);
  const places = Array.from({ length: rows * cols }, (_, i): CratePlace => {
    if (!lies) return "empty";
    const it = lies[i];
    if (it === undefined) return "gone";
    // A place that was made ready, and nothing came there.
    return it === "empty" ? "lacks" : it === "spare" ? "empty" : "fruit";
  });
  return { rows, cols, places, out, side: shown ? `${sum}` : "", over: [], of: berries.order(t) };
}

/** A stand with baskets of strawberries, and all of them go into one box with places in rows of ten. */
export const berriesStation =
  (tasks: readonly BerriesTask[], make?: typeof fruitMade.makeBerries) =>
  (
    o: PlayOptions,
    kept: (id: string) => unknown,
    keep: (kept: unknown) => void,
  ): Station<berries.Berries> => {
    const id = "berries";
    const game = new berries.Berries({ tasks, ...(make && { make }), kept: berries.keptOf(kept(id)), keep });
    const troupe: Troupe = { over: (make) => o.over?.(make), come: (x, z) => o.come?.(x, z) };
    const friend = new Friend();
    const crate = new Crate(o.stage, "berry", (c) => berryHand(c, o.stage.calm, troupe, friend));
    const stand = new BerryVan(crate, o.stage);
    friend.monkey = stand.monkey;
    friend.basket.copy(stand.basket);
    const { craft, pads: at } = crate;
    const circle = circles();
    let pads: Pads = { all: [], at };
    let shown = "";

    const show = () => {
      const s = game.state;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, s.shows]);
      if (key === shown) return;
      shown = key;
      const { task: t } = s;
      const over = s.phase === "done" && !s.shows;
      const nth = over ? s.solved - 1 : s.solved;
      const treat = !over ? null : berries.treatOf(s, nth) ? "prize" : "plain";
      // The ones are what the monkey plays with.
      crate.hand.many = berries.sumOf(t) % berries.TRAY;
      stand.show(t);
      crate.show({ name: `${t.id} ${nth}`, turned: false, part: null, treat, ...boxOf(s, game.picked) });
      pads = {
        at,
        all: game.options.map((n, i) => ({ draw: circle(`${n}`), off: s.did.tried.includes(i) })),
      };
    };
    show();
    return {
      id,
      title: "דוכן התותים",
      drawing: BERRY,
      game,
      door: craft.spot(0, BERRY_STAND.line),
      name: craft.out([0, 3.9, 0.6]),
      side: BERRY_STAND.ground[2],
      facing: () => (crate.hand.faces === null ? null : BERRY_STAND.ground[2] + crate.hand.faces),
      big: BIG,
      holds: (x, z, on) => reach.berries(on, x, z),
      shot: (_at, upright) => crate.shot(upright),
      doing: () => pads,
      reasons: { at, big: BIG, draw: (r) => ({ draw: circle(`${r}`) }) },
      button: (i) => ({
        act: CHOOSE,
        ready: game.can(i),
        press() {
          game.choose(i);
          return game.state.phase === "why" ? "right" : "place";
        },
      }),
      after: () => (game.state.phase === "done" && !game.state.shows ? handed(crate) : null),
      hold: (x, y, cam) => swiped(crate, x, y, cam, () => o.onSound("throw")),
      words: () => {
        const said = words(game.state, game.picked);
        const text = saidOf(crate);
        return text ? { ...said, text } : said;
      },
      example,
      step(dt, me, cam, at) {
        show();
        const near = me && craft.in(me[0], me[1]);
        crate.step(dt, cam, !!me, near);
        stand.step(dt, cam, !!me, near, at && craft.in(at[0], at[1]));
      },
      dispose() {
        stand.dispose();
        crate.dispose();
      },
    };
  };
