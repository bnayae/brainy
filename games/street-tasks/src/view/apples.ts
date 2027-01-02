import {
  APPLE_CART,
  AppleCart,
  Crate,
  type CrateLook,
  type CratePlace,
  type PlayOptions,
} from "@brainy/world/town/plays";
import { type ApplesTask, apples } from "../logic";
import { CHOOSE } from "./acts";
import { shown as example, words } from "./apples-words";
import { handed, saidOf, swiped } from "./by-hand";
import { circles } from "./fractions/circles";
import type { Pads, Station } from "./fractions/station";
import { reach } from "./reach";

const BIG = 0.84;
/** With the last hint the edge of the cloth goes up over the lowest row. */
const PEEKS = 2;

/** What lies in the box, and how much of it the cloth covers. */
export function boxOf({ task: t, phase, hints }: apples.State, said: number | null) {
  const cols = apples.colsOf(t);
  const rows = Math.ceil(t.from / cols);
  const shown = phase === "why" || phase === "unsure" || phase === "done";
  const off = phase === "off" && said !== null ? apples.checked(t, said) : null;
  const lies = off?.places ?? apples.after(t);
  // What was taken leaves its place empty. Where there never was one there is nothing to see.
  const places = Array.from({ length: rows * cols }, (_, i): CratePlace => {
    const it = lies[i];
    return it === "gone" ? "empty" : (it ?? "gone");
  });
  const peeks = hints >= PEEKS && rows > 1;
  return {
    rows,
    cols,
    places,
    out: off?.out ?? 0,
    side: shown ? `${apples.leftOf(t)}` : "",
    over: [],
    cloth: shown || off ? 0 : peeks ? (rows - 1) / rows : 1,
  };
}

/** A cart with apples, a cloth over them, and a small monkey that takes some. */
export const applesStation =
  (tasks: readonly ApplesTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station<apples.Apples> => {
    const id = "apples";
    const game = new apples.Apples({ tasks, kept: apples.keptOf(kept(id)), keep });
    const crate = new Crate(o.stage, "apple");
    const cart = new AppleCart(crate, o.stage.calm);
    const { craft, pads: at } = crate;
    const circle = circles();
    let pads: Pads = { all: [], at };
    let shown = "";
    /** As long as one looks at how the cloth comes down the box is full. */
    let full = true;

    const show = () => {
      const s = game.state;
      const waits = s.phase === "do" && !cart.ready && s.hints < PEEKS;
      const key = JSON.stringify([s.task.id, s.solved, s.did, s.phase, s.hints >= PEEKS, waits]);
      if (key === shown) return;
      shown = key;
      const { task: t } = s;
      // An example is only looked at: nothing is counted, and nothing is done by hand.
      const over = s.phase === "done" && !s.shows;
      const nth = over ? s.solved - 1 : s.solved;
      const treat = !over ? null : apples.treatOf(s, nth) ? "prize" : "plain";
      const { cloth, ...box } = boxOf(s, game.picked);
      const name = `${t.id} ${nth}`;
      cart.show({ name, takes: t.ask === "took" ? null : t.take, cloth });
      full = s.phase === "do" && s.hints < PEEKS;
      const look: CrateLook = { name, turned: false, part: null, treat, ...box };
      // Under the cloth nothing is missing yet, as far as one can see.
      crate.show(
        full ? { ...look, places: look.places.map((_, i) => (i < t.from ? "fruit" : "gone")) } : look,
      );
      pads = {
        at,
        all: game.options.map((n, i) => ({ draw: circle(`${n}`), off: s.did.tried.includes(i) })),
      };
    };
    show();
    return {
      id,
      title: "דוכן התפוחים",
      game,
      door: craft.spot(0, APPLE_CART.line),
      name: craft.out([0, 3.9, 0.6]),
      side: APPLE_CART.ground[2],
      big: BIG,
      holds: (x, z, on) => reach.apples(on, x, z),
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
        const text = saidOf(crate, "apple");
        return text ? { ...said, text } : said;
      },
      example,
      step(dt, me, cam) {
        show();
        const near = me && craft.in(me[0], me[1]);
        crate.step(dt, cam, !!me, near);
        cart.step(dt, !!me, near);
      },
      dispose: () => crate.dispose(),
    };
  };
