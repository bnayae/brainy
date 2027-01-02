import type { Act } from "@brainy/world/town";
import { type Barrel, JUICE, type PlayOptions, Barrels as Tubes } from "@brainy/world/town/plays";
import { barrels, type FractionsTask } from "../../logic";
import { BARREL } from "../drawings";
import { shown as example, words } from "./barrels-words";
import { circles } from "./circles";
import { holds, LINES } from "./reach";
import { many, plain } from "./say";
import type { Pads, Station } from "./station";

const POUR: Act = {
  name: "לשפוך",
  drawing:
    "M5 5.500l8-2.500 2.500 8-8 2.500zM13 4.500c3 .500 5 2.500 5.500 6M18.500 13.500s-2 2.300-2 3.900a2 2 0 0 0 4 0c0-1.600-2-3.900-2-3.900zM4.500 20.500h9",
};
const PADS = [-1.5, 0, 1.5];
const LINE = LINES.barrels;
const text = (f: { n: number; of: number }) => {
  const { whole, rest } = barrels.whole(f);
  return whole ? `${whole}${rest.n ? ` ${plain(rest)}` : ""}` : plain(f);
};

/** Barrels in a circle on the ground: so many parts of so many are full. */
const drawn = (r: barrels.Reason) => (c: CanvasRenderingContext2D, w: number) => {
  const [high, wide] = [w * 0.6, w * 0.22];
  const one = (x: number, of: number, n: number, color: (i: number) => string) => {
    for (let i = 0; i < of; i++) {
      const y = w * 0.84 - ((i + 1) * high) / of;
      c.fillStyle = i < n ? color(i) : "rgb(255 248 230 / 0.26)";
      c.fillRect(x - wide / 2, y, wide, high / of);
      c.strokeStyle = "#fff3d6";
      c.lineWidth = w * 0.015 * Math.min(1, 9 / of);
      c.strokeRect(x - wide / 2, y, wide, high / of);
    }
  };
  if (r.kind === "before") {
    const wide = r.all.length > 2 ? 0.26 : 0.3;
    r.all.forEach((n, i) => {
      one(w * (0.5 + (i - (r.all.length - 1) / 2) * wide), r.of, n, () => JUICE[i] ?? JUICE[0]);
    });
  } else if (r.n > r.of) {
    one(w * 0.35, r.of, r.of, () => JUICE[1]);
    one(w * 0.65, r.of, r.n - r.of, () => JUICE[1]);
  } else one(w / 2, r.of, r.n, () => JUICE[1]);
};

/** The barrels of glass: parts of one size together, and apart. */
export const barrelsStation =
  (tasks: readonly FractionsTask[]) =>
  (
    o: PlayOptions,
    kept: (id: string) => unknown,
    keep: (kept: unknown) => void,
  ): Station<barrels.Barrels> => {
    const id = "barrels";
    const game = new barrels.Barrels({
      tasks: tasks.filter((t) => t.at === "barrels"),
      kept: barrels.keptOf(kept(id)),
      keep,
    });
    const tubes = new Tubes(o.stage);
    const { craft } = tubes;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const drawOf = circles();
    let shown: unknown = null;
    let before = "";
    let pads: Pads = { all: [], at };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { task, did } = s;
      const { does, a, b, c, of } = task;
      const sum = barrels.answer(task);
      const poured = did.pick !== null;
      const over = sum.n > of;
      const part = (n: number) => n / of;
      const name = game.open ? "?" : text(sum);
      const first: Barrel = { of, name: plain({ n: a, of }), full: [poured ? 0 : part(a), 0] };
      const all: Barrel[] =
        does === "take"
          ? [
              first,
              // What is taken away goes into the second one, and the rest into the last one.
              { of, name: plain({ n: b, of }), full: [poured ? part(b) : 0, 0] },
              { of, name, full: [poured ? part(a - b) : 0, 0] },
            ]
          : does === "fill"
            ? [
                first,
                { of, name, full: [0, 0] },
                { of, name: "1", full: [poured ? part(a) : 0, poured ? part(of - a) : 0] },
              ]
            : [
                first,
                { of, name: plain({ n: b, of }), full: [0, poured ? 0 : part(b)] },
                ...(c ? [{ of, name: plain({ n: c, of }), full: [0, 0, poured ? 0 : part(c)] }] : []),
                {
                  of,
                  name: over && !game.open ? "1" : over ? "" : name,
                  full: poured ? [part(a), Math.min(part(b), 1 - part(a)), part(c ?? 0)] : [0, 0],
                },
                ...(over
                  ? [
                      {
                        of,
                        name: game.open ? "?" : plain({ n: sum.n - of, of }),
                        full: [0, poured ? part(sum.n - of) : 0] as const,
                      },
                    ]
                  : []),
              ];
      const said = game.picked;
      const last = all.length - 1;
      const ring =
        s.phase === "off" && said
          ? does === "fill"
            ? { at: Math.min(1.04, part(a) + said.n / said.of), text: plain(said), barrel: last }
            : {
                at: Math.min(1.04, over ? Math.max(0, said.n / said.of - 1) : said.n / said.of),
                text: text(said),
                barrel: over && said.n / said.of < 1 ? last - 1 : last,
              }
          : null;
      if (ring && over && said && said.n / said.of < 1) ring.at = said.n / said.of;
      tubes.show(all, {
        now: before !== task.id,
        ring,
        flows: !poured
          ? []
          : does === "take"
            ? [
                [0, 1],
                [0, 2],
              ]
            : c
              ? [
                  [0, last],
                  [1, last],
                  [2, last],
                ]
              : [
                  [0, 2],
                  [1, over ? 3 : 2],
                ],
      });
      before = task.id;
      pads = {
        at,
        all: game.options.map((f, i) => ({ draw: drawOf(text(f)), off: did.tried.includes(i) })),
      };
    };
    show();
    return {
      id,
      title: "ממלאים חביות",
      drawing: BARREL,
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 6.1, 0]),
      side: 0,
      big: 0.68,
      holds: holds.barrels,
      shot: (_at, upright) => tubes.shot(upright),
      doing: () => pads,
      reasons: {
        at,
        draw(r) {
          const reason = r as barrels.Reason;
          return {
            draw: drawn(reason),
            under: reason.kind === "before" ? `${reason.all.length} חביות` : many(reason.of),
          };
        },
      },
      button: (here) => ({
        act: POUR,
        ready: game.can(here),
        press: () => {
          game.choose(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      example,
      words: () => words(game.state),
      step(dt, at, cam) {
        show();
        tubes.step(dt, cam, !!at);
      },
      dispose: () => tubes.dispose(),
    };
  };
