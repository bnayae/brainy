import { Boards as Planks, type PlayOptions } from "@brainy/world/town/plays";
import { boards, type FractionsTask, type flow, rest } from "../../logic";
import { BOARDS } from "../drawings";
import { back, broughtTo } from "./back";
import { shown as example, words } from "./boards-words";
import { circles } from "./circles";
import { onward } from "./onward";
import { holds, LINES } from "./reach";
import { LAY, PADS, restStation } from "./rest";
import type { Pads, Station } from "./station";

const LINE = LINES.boards;

/** A ditch and boards: how many of them it takes. Whoever knows it goes on to ditches where a part of a board is over. */
export const boardsStation =
  (tasks: readonly FractionsTask[]) =>
  (o: PlayOptions, kept: (id: string) => unknown, keep: (kept: unknown) => void): Station => {
    const id = "boards";
    const was = kept(id);
    let one = boards.keptOf(was);
    const further = (was as { further?: unknown } | null)?.further;
    let two: flow.Kept | null = further ? rest.keptOf(further) : null;
    const asked = broughtTo(o, id);
    /** Whoever was only sent to the second one hasn't gone on to it. */
    const ahead = asked?.at === "rest" && !two;
    const save = () => keep({ ...one, ...(two && { further: two }) });
    const game = new boards.Boards({
      tasks: tasks.filter((t) => t.at === "boards"),
      kept: one,
      first: asked?.at === "boards" ? asked : undefined,
      keep(now) {
        one = now;
        save();
      },
    });
    const planks = new Planks(o.stage);
    const { craft } = planks;
    const at = PADS.map((x) => craft.spot(x, LINE));
    const drawOf = circles();
    let shown: unknown = null;
    let pads: Pads = { all: [], at };
    const show = () => {
      const s = game.state;
      if (shown === s) return;
      shown = s;
      const { way, board, offers } = s.task;
      planks.show(way.n / way.of, board, game.picked, boards.wayOf(s.task), !game.open);
      pads = { at, all: offers.map((n, i) => ({ draw: drawOf(`${n}`), off: s.did.tried.includes(i) })) };
    };
    if (asked ? asked.at === "boards" : !two) show();
    const first: Station<boards.Boards> = {
      id,
      title: "כמה קרשים צריך?",
      drawing: BOARDS,
      game,
      door: craft.spot(0, LINE),
      name: craft.out([0, 2.8, 0]),
      side: -Math.PI / 2,
      big: 0.82,
      holds: holds.boards,
      shot: (_at, upright) => planks.shot(upright),
      doing: () => pads,
      reasons: { at, draw: (r) => ({ draw: drawOf(r as boards.Reason) }) },
      button: (here) => ({
        act: LAY,
        ready: game.can(here),
        press: () => {
          game.choose(here);
          return game.state.phase === "why" ? "right" : "throw";
        },
      }),
      example,
      after: () => back(o, game.state.task === asked),
      words: () => words(game.state),
      step(dt, me, cam) {
        show();
        planks.step(dt, cam, !!me);
      },
      dispose: () => planks.dispose(),
    };
    const second = restStation(tasks, planks, two ?? rest.keptOf(null), {
      keep(now) {
        if (ahead) return;
        two = now;
        save();
      },
      first: asked?.at === "rest" ? asked : undefined,
      after: (task) => back(o, task === asked),
    });
    return onward(first, second, {
      top: boards.LEVELS - 1,
      passed: asked ? asked.at === "rest" : !!two,
      pass() {
        two ??= rest.keptOf(null);
        save();
      },
    });
  };
