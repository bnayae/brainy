import type { Act } from "@brainy/world/town";
import {
  type Edge,
  hues,
  middleOf,
  type PlayOptions,
  partAt,
  WHEEL,
  Fountain as Wheel,
} from "@brainy/world/town/plays";
import type { FractionsTask } from "../../logic";
import { fountain } from "../../logic";
import { words } from "./fountain-words";
import type { Pads, Point, Station } from "./station";

const FLOOD: Act = {
  name: "להציף את החלק",
  drawing:
    "M12 3.200s-5.800 6.500-5.800 10.900a5.800 5.800 0 0 0 11.600 0c0-4.400-5.800-10.900-5.800-10.900zM9.200 14.600a2.900 2.900 0 0 0 2.300 2.800",
};
const DRY: Act = {
  name: "לייבש את החלק",
  drawing:
    "M12 3.200s-5.800 6.500-5.800 10.900a5.800 5.800 0 0 0 11.600 0c0-4.400-5.800-10.900-5.800-10.900zM5 20.500L19 4.500",
};
const CHECK: Act = { name: "לבדוק", drawing: "M4.500 12.500l5 5L19.500 7" };
const FRONT = 9.45;
const DOOR: Point = [WHEEL.x, FRONT];
const WHYS: readonly Point[] = [-2.7, 0, 2.7].map((x) => [WHEEL.x + x, FRONT] as const);

/** A wheel in a circle on the ground: so many of its eight parts are water. Against: the two lie apart, as two things. */
const drawn =
  ({ kind, n }: fountain.Reason) =>
  (c: CanvasRenderingContext2D, w: number) => {
    const part = (Math.PI * 2) / fountain.PARTS;
    const from = -Math.PI / 2 - Math.floor(n / 2) * part;
    c.translate(w / 2, w / 2);
    c.lineWidth = w * 0.014;
    c.lineJoin = "round";
    c.strokeStyle = "#fffaf0";
    const middle = from + (n * part) / 2;
    const apart = kind === "against" ? w * 0.045 : 0;
    const r = w * (apart ? 0.345 : 0.385);
    for (let i = 0; i < fountain.PARTS; i++) {
      const wet = i < n;
      const [x, y] = [Math.cos(middle) * apart * (wet ? 1 : -1), Math.sin(middle) * apart * (wet ? 1 : -1)];
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, from + i * part, from + (i + 1) * part);
      c.closePath();
      c.fillStyle = wet ? "#4fd0dc" : "#c9824f";
      c.fill();
      c.stroke();
    }
  };

/** The fountain: one floods so many of its equal parts. */
export const fountainStation =
  (tasks: readonly FractionsTask[]) =>
  (
    o: PlayOptions,
    kept: (id: string) => unknown,
    keep: (kept: unknown) => void,
  ): Station<fountain.Fountain> => {
    const id = "fountain";
    const game = new fountain.Fountain({
      tasks: tasks.filter((t) => t.at === "fountain"),
      kept: fountain.keptOf(kept(id)),
      keep,
    });
    const wheel = new Wheel(o.stage);
    const done: Pads = { at: [DOOR], all: [{ draw: tick, under: "מוכן" }] };
    let on: number | null = null;
    let shown: unknown = null;
    /** The part that calls whoever hasn't come onto the wheel yet. */
    const first = () =>
      Array.from({ length: fountain.PARTS }, (_, i) => i).find((i) => !game.state.did.includes(i));

    const show = (here: boolean) => {
      const s = game.state;
      const key = `${on}-${here}`;
      if (shown === s && was === key) return;
      shown = s;
      was = key;
      wheel.flood(s.did);
      const { ask, dry } = s.task;
      const lines = ask.of < fountain.PARTS && (s.hints > 0 || s.miss?.counted || s.phase === "done");
      wheel.cut(here && lines && !dry ? (ask.of as 2 | 4) : 0);
      wheel.edges((i): Edge | null => {
        if (!here || !game.open) return null;
        if (i === on) return { hue: hues.now };
        if (s.miss?.marked.includes(i)) return { hue: hues.off, broken: true };
        return on === null && !s.touched && !s.miss && i === first() ? { hue: hues.now, calls: true } : null;
      });
    };
    let was = "";
    return {
      id,
      title: "מציפים חלק מהמזרקה",
      game,
      door: DOOR,
      name: [WHEEL.x, 3.6, WHEEL.z],
      side: 0,
      holds(x, z, here) {
        const far = Math.hypot(x - WHEEL.x, z - WHEEL.z);
        if (!here) return far < WHEEL.r || Math.hypot(x - DOOR[0], z - DOOR[1]) < 1.2;
        return far < 7.6 || (Math.abs(x - WHEEL.x) < 5.2 && z > WHEEL.z && z < 12);
      },
      shot: (_at, upright) => wheel.shot(upright),
      doing: () => (game.state.touched ? done : null),
      reasons: {
        at: WHYS,
        draw(r) {
          const reason = r as fountain.Reason;
          const rest = fountain.PARTS - reason.n;
          return {
            draw: drawn(reason),
            under: reason.kind === "of" ? `${reason.n} מתוך ${fountain.PARTS}` : `${reason.n} מול ${rest}`,
          };
        },
      },
      button(here) {
        if (here >= 0 || on === null)
          return {
            act: CHECK,
            ready: here >= 0 && game.ready,
            press: () => {
              game.send();
              return game.state.phase === "why" ? "right" : "place";
            },
          };
        const part = on;
        return {
          act: game.state.did.includes(part) ? DRY : FLOOD,
          ready: true,
          press: () => {
            game.turn(part);
            return "throw";
          },
        };
      },
      words: (here) => words(game.state, on, here >= 0),
      step(dt, at) {
        on = at ? partAt(at[0], at[1]) : null;
        show(!!at);
        wheel.step(dt);
      },
      tap(at) {
        const part = partAt(at[0], at[1]);
        return part === null || !game.open ? null : middleOf(part);
      },
      dispose: () => wheel.dispose(),
    };
  };
function tick(c: CanvasRenderingContext2D, w: number) {
  c.lineWidth = w * 0.07;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = "#fffaf0";
  c.beginPath();
  c.moveTo(w * 0.3, w * 0.52);
  c.lineTo(w * 0.44, w * 0.66);
  c.lineTo(w * 0.71, w * 0.37);
  c.stroke();
}
