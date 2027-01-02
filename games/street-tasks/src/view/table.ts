import type { Act, Task } from "@brainy/world/town";
import {
  type Choice,
  Choices,
  ExperimentTable,
  figures,
  type MakePlay,
  Name,
  type OnTable,
  onGround,
  Sent,
  TABLE_SIDE,
  Watch,
} from "@brainy/world/town/plays";
import { FIZZ, GREY, made, type Option, soFar, Table, type TableState, tableKeptOf } from "../logic";
import { CHOOSE, NEXT } from "./acts";
import { TUBES } from "./drawings";
import { onePlace } from "./goal";
import { reach } from "./reach";
import { pictureOf } from "./table-drawings";
import { table as street } from "./table-street";
import { optionWords, tableWords } from "./table-words";

const DROP: Act = {
  name: "להוסיף לקערה",
  drawing: "M12 3.500c3.500 4.500 5.500 7.300 5.500 10.300a5.500 5.500 0 0 1-11 0c0-3 2-5.800 5.500-10.300z",
};
/** So long one sees what came of it before one is asked on. */
const OFF = 4.5;
const FRESH = 1;

export { street };

/** Only a new question clears the table. When one is solved, what came of it stays as it is. */
export const startsOver = (was: TableState | null, now: TableState) =>
  !was || was.task !== now.task || (was.phase === "done" && now.phase !== "done");

/** What the table shows for it. */
export function onTable(s: TableState): OnTable {
  const { task, ran, phase } = s;
  const says = phase === "done";
  switch (task.ask) {
    case "metals":
      return { set: "tubes", ran, tubes: task.metals.map((metal) => ({ metal, fizz: FIZZ[metal] })) };
    case "unknown":
      // The three that one knows, and the one without a name. Its letters come only after the answer.
      return {
        set: "tubes",
        ran: true,
        tubes: [
          ...GREY.map((metal) => ({ metal, fizz: FIZZ[metal], grey: true })),
          { metal: says ? task.metal : "?", fizz: FIZZ[task.metal], grey: true },
        ],
      };
    case "foam": {
      const ways = s.sides;
      return { set: "foam", ways, ran, sinks: task.why === "helper" && (phase === "why" || says) };
    }
    case "silver":
      return { set: "silver", metals: s.sides, ran, says };
    case "before":
      return {
        set: "bowl",
        left: 0,
        met: says ? task.base : 0,
        told: { acid: task.acid, base: task.base },
        says,
      };
    default:
      return { set: "bowl", left: s.left, met: s.met, told: null, says };
  }
}

const make: MakePlay = (o) => {
  const { calm } = o.stage;
  const { scene } = o.stage.scene;
  const game = new Table({
    tasks: made.experiments(Math.random),
    kept: tableKeptOf(o.memory.read()),
    keep: (k) => o.memory.write(k),
  });
  const table = new ExperimentTable(o.stage, o.light);
  const choices = new Choices(4, o.color);
  choices.gap = -0.28;
  const name = new Name(street.title, [-10, 3.6, 22.75], 0.9);
  const watch = new Watch(calm);
  const sent = new Sent(o.power);
  scene.add(choices.group, name.mesh);
  o.stage.scene.glows.push(choices.group, name.mesh);

  let on = false;
  let shown: TableState | null = null;
  /** What the table shows already. The words and the circles follow, when one has seen what came of it. */
  let laid: TableState | null = null;
  let chose = false;
  let said = "";
  let waits = 0;
  let fresh = 0;
  /** The picture is higher than wide. */
  let up = true;
  let was = up;

  const numbers = new Map<string, NonNullable<Choice["draw"]>>();
  const number = (text: string) => {
    const it =
      numbers.get(text) ??
      ((c: CanvasRenderingContext2D, w: number) =>
        figures(c, text, w / 2, w * 0.6, w * 0.62, { most: w * 0.7 }));
    numbers.set(text, it);
    return it;
  };
  const choice = (op: Option, i: number, s: TableState): Choice => {
    const words = optionWords(op);
    const off = s.tried.includes(i);
    if (op.kind === "number") return { draw: number(words), off };
    return { draw: pictureOf(op), under: words, off };
  };

  const tell = () => {
    if (!on) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = shown;
    if (!s) return;
    const { here } = choices;
    const task: Task = {
      ...tableWords(s),
      act: s.phase === "done" ? NEXT : s.options[here]?.kind === "add" ? DROP : CHOOSE,
      ready:
        !sent.going && laid === shown && fresh <= 0 && (s.phase === "done" || (here >= 0 && game.open(here))),
      asks: {
        id: `${s.task.id}-${s.solved}-${s.phase === "why"}`,
        missed: s.phase === "off" || (s.phase === "why" && s.chosen !== null),
        hints: s.hints,
        so: soFar(s),
      },
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };
  const show = () => {
    const s = game.state;
    if (s !== laid) {
      table.show(onTable(s), startsOver(laid, s));
      laid = s;
    }
    if ((s === shown && up === was) || (shown && table.busy)) return;
    const turned = up !== was;
    was = up;
    if (s.phase === "off") waits = OFF;
    if (shown && s.phase === "why" && shown.phase !== "why") fresh = FRESH;
    const same =
      !turned &&
      shown &&
      shown.options === s.options &&
      shown.tried === s.tried &&
      (shown.phase === "done") === (s.phase === "done");
    if (!same) {
      const all = s.phase === "done" ? [] : s.options.map((op, i) => choice(op, i, s));
      const n = s.options.length;
      choices.show(all, table.places(n, up), table.size(n, up), TABLE_SIDE, table.room(n, up), 0.64);
    }
    shown = s;
    if (chose) ends();
    chose = false;
  };
  const ends = () => {
    const { phase, chosen } = game.state;
    const wrong = phase === "off" || (phase === "why" && chosen !== null);
    o.onSound(wrong || phase === "ask" ? "place" : "right");
    if (phase === "done") o.glad();
  };

  return {
    get on() {
      return on;
    },
    ...onePlace(
      { id: street.id, name: street.title, drawing: TUBES, at: [-7, 21], sight: [-10, 1.3, 22.75] },
      (on) => {
        choices.calls = on ? "all" : -1;
      },
    ),
    side: TABLE_SIDE,
    facing: () => TABLE_SIDE - Math.PI,
    step(dt, at, cam, hint = 0, page = [800, 1]) {
      const before = on;
      on = reach.chemistry(on, at.x, at.z);
      if (before && !on) game.leave();
      if (on && !before) o.onSound("tap");
      sent.step(dt);
      fresh -= dt;
      if (waits > 0) {
        waits -= dt;
        // An added part stays where it is, and for the others one sees again what there was.
        if (waits <= 0) game.back();
      }
      up = cam.aspect < 1;
      show();
      watch.step(dt, on, table.shot(up), cam);
      table.step(dt, cam, watch.look > 0.4, page);
      choices.step(dt, [at.x, at.z], up ? 0.85 : 1.1, calm);
      name.step((1 - watch.look) * (1 - hint), cam);
      tell();
    },
    act() {
      const { here } = choices;
      if (sent.going || laid !== shown || fresh > 0) return;
      if (game.state.phase === "done") {
        game.next();
        o.onSound("place");
        return;
      }
      if (here < 0 || !game.open(here)) return;
      const s = game.state;
      if (s.options[here]?.kind === "why") {
        game.choose(here);
        chose = true;
        return;
      }
      sent.go(table.aim(here, s.options.length), () => {
        game.choose(here);
        chose = true;
      });
    },
    hint: () => game.hint(),
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      return to && choices.tap(to);
    },
    dispose() {
      sent.drop();
      table.dispose();
      choices.dispose();
      name.dispose();
    },
  };
};
export default make;
