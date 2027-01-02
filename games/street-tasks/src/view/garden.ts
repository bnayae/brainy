import type { Act, Task } from "@brainy/world/town";
import {
  type Choice,
  Choices,
  FOUR,
  Foot,
  gardenTakes,
  type Letter,
  type MakePlay,
  Mark,
  Name,
  onGround,
  picture,
  Sent,
  THREE,
  Watch,
} from "@brainy/world/town/plays";
import {
  fitOf,
  GONE,
  Helix,
  type HelixState,
  helixKeptOf,
  KINDS,
  made,
  otherSide,
  sideOf,
  soFar,
} from "../logic";
import { CHOOSE, NEXT } from "./acts";
import { LADDER } from "./drawings";
import { garden as street } from "./garden-street";
import { helixWords } from "./garden-words";
import { onePlace } from "./goal";
import { reach } from "./reach";

const LIFT: Act = { name: "לשלוח למעלה", drawing: "M12 20V5.500M6 11l6-6 6 6M5 20.500h14" };
/** For so long one sees that a half doesn't close, before it comes down. */
const OFF = 3;
/** What lies under the feet means something else now, so a second press that came too fast chooses nothing. */
const FRESH = 1;

export { street };
export const takes = gardenTakes;
const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const game = new Helix({
    tasks: made.ladders(),
    kept: helixKeptOf(o.memory.read()),
    keep: (k) => o.memory.write(k),
  });
  const foot = new Foot(o.stage);
  const choices = new Choices(4, o.color);
  const name = new Name(street.title, [0, 6.3, -16], 1);
  const numbers = [0, 1, 2, 3].map((i) => new Mark(`${i + 1}`, Foot.label(i, 4), 1.1));
  const names = [new Mark("עכשיו", Foot.names.after, 1), new Mark("קודם", Foot.names.before, 1)];
  const watch = new Watch(calm);
  const sent = new Sent(o.power);
  const marks = [name, ...numbers, ...names].map((m) => m.mesh);
  scene.scene.add(foot.group, foot.glows, choices.group, ...marks);
  scene.glows.push(foot.glows, choices.group, ...marks);
  const halves: readonly Choice[] = KINDS.map((k) => ({ draw: picture([k]) }));

  let on = false;
  let shown: HelixState | null = null;
  let said = "";
  let waits = 0;
  let fresh = 0;
  let hand = 0;

  const choosing = (s: HelixState) => s.phase === "why" || s.phase === "find" || s.phase === "unsure";
  const tell = () => {
    if (!on) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const { here } = choices;
    const task: Task = s.shows
      ? { ...helixWords(s), act: NEXT, ready: true, example: s.shows }
      : {
          ...helixWords(s),
          act: s.phase === "done" ? NEXT : choosing(s) ? CHOOSE : LIFT,
          ready: !sent.going && fresh <= 0 && (s.phase === "done" || (here >= 0 && !s.tried.includes(here))),
          asks: {
            id: `${s.task.id}-${s.solved}-${choosing(s)}-${s.at}`,
            missed: s.phase === "off" || s.phase === "unsure",
            hints: s.hints,
            more: game.more,
            example: s.phase !== "done",
            easier: game.hard,
            so: soFar(s),
          },
        };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };

  /** The ladder as it is now: for a side that is gone only its last steps, so that one sees them well. */
  const ladder = (s: HelixState): Parameters<Foot["show"]>[0] => {
    const { task, phase, left, right, at, off, sides, chosen } = s;
    const pairs = (a: readonly Letter[], b: readonly (Letter | null)[]) =>
      a.map((half, i) => [half, b[i] ?? null] as const);
    const none = { before: null, lone: false, waits: -1, off: [], meant: -1 };
    if (s.shows && task.ask === "fill") {
      const whole = phase === "fill";
      const [a, b] = whole ? [left, right] : [left.slice(-GONE), right.slice(-GONE)];
      const last = s.shows.step === s.shows.of - 1;
      return {
        ...none,
        steps: pairs(a, b),
        lone: !whole && !b.some(Boolean),
        waits: whole && !last ? at : -1,
      };
    }
    if (task.ask === "changed") {
      return {
        ...none,
        steps: pairs(sideOf(task.now), otherSide(task.now)),
        before: pairs(sideOf(task.strand), otherSide(task.strand)),
        meant: phase === "done" || phase === "unsure" ? (chosen ?? -1) : -1,
      };
    }
    if (phase === "fill") return { ...none, steps: pairs(left, right), waits: at };
    if (phase === "off" && off)
      return {
        ...none,
        steps: pairs(
          left,
          right.map((r, i) => (i === at ? off.half : r)),
        ),
        off: [at],
      };
    const gone = left.slice(-GONE);
    const side = phase === "why" ? [] : (sides[chosen ?? -1] ?? []);
    return {
      ...none,
      steps: pairs(gone, side),
      lone: phase === "why",
      off: side.flatMap((half, row) => (half === fitOf(gone[row] ?? "A") ? [] : [row])),
    };
  };

  const show = () => {
    const s = game.state;
    if (s === shown) return;
    if (
      shown?.hints !== s.hints ||
      shown.phase !== s.phase ||
      shown.at !== s.at ||
      shown.chosen !== s.chosen ||
      shown.shows !== s.shows ||
      shown.solved !== s.solved
    ) {
      foot.show(ladder(s), hand);
    }
    if (s.phase === "off") waits = OFF;
    if (shown && s.phase === "why" && shown.phase !== s.phase) fresh = FRESH;
    const { phase, tried, sides, task } = s;
    const same =
      shown && shown.phase === phase && shown.tried === tried && shown.at === s.at && shown.shows === s.shows;
    if (!same) {
      const all: readonly Choice[] =
        phase === "done" || s.shows
          ? []
          : task.ask === "changed"
            ? [1, 2, 3, 4].map((n, i) => ({ text: `${n}`, off: tried.includes(i) }))
            : choosing(s)
              ? sides.map((side, i) => ({ draw: pictures(side), off: tried.includes(i) }))
              : halves.map((h, i) => ({ ...h, off: tried.includes(i) }));
      const three = task.ask === "fill" && choosing(s);
      choices.show(all, three ? THREE : FOUR, three ? 0.9 : 0.66);
    }
    shown = s;
  };
  const drawn = new Map<string, NonNullable<Choice["draw"]>>();
  /** The same picture for the same side, so that nothing is drawn again. */
  function pictures(side: readonly Letter[]) {
    const key = side.join("");
    const it = drawn.get(key) ?? picture(side);
    drawn.set(key, it);
    return it;
  }
  const ends = () => {
    const { phase } = game.state;
    o.onSound(phase === "off" || phase === "unsure" ? "place" : "right");
    if (phase === "done") o.glad();
  };

  return {
    get on() {
      return on;
    },
    ...onePlace(
      { id: street.id, name: street.title, drawing: LADDER, at: [0, -11], sight: [0, 2, -15] },
      (on) => {
        choices.calls = on ? "all" : -1;
      },
    ),
    side: 0,
    facing: () => Math.PI,
    step(dt, at, cam, hint = 0) {
      const was = on;
      on = reach.biology(on, at.x, at.z);
      hand = at.x;
      if (was && !on) game.leave();
      if (on && !was) o.onSound("tap");
      sent.step(dt);
      fresh -= dt;
      if (waits > 0) {
        waits -= dt;
        if (waits <= 0) game.back();
      }
      show();
      foot.step(dt);
      watch.step(dt, on, foot.shot(at.x, cam.aspect < 1), cam);
      choices.step(dt, [at.x, at.z], 0.5, calm);
      name.step((1 - watch.look) * (1 - hint), cam);
      const two = game.state.task.ask === "changed" ? watch.look : 0;
      for (const m of [...numbers, ...names]) m.step(two, cam);
      tell();
    },
    act() {
      const { here } = choices;
      if (sent.going || fresh > 0) return;
      const s = game.state;
      if (s.shows) return game.example("on");
      if (s.phase === "done") {
        game.next();
        o.onSound("place");
      } else if (here < 0 || s.tried.includes(here)) return;
      else if (choosing(s)) {
        game.choose(here);
        ends();
      } else
        sent.go(foot.aim, () => {
          game.send(here);
          ends();
        });
    },
    hint: () => game.hint(),
    example(way) {
      if (sent.going) return;
      game.example(way);
      o.onSound("tap");
    },
    easier() {
      game.easier();
      o.onSound("tap");
    },
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      return to && choices.tap(to);
    },
    dispose() {
      sent.drop();
      foot.dispose();
      choices.dispose();
      for (const m of [name, ...numbers, ...names]) m.dispose();
    },
  };
};
export default make;
