import type { Act, Task } from "@brainy/world/town";
import {
  type Choice,
  Choices,
  harbourTakes,
  hues,
  type MakePlay,
  Name,
  onGround,
  Quay,
  ROUNDS,
  Sent,
  Watch,
} from "@brainy/world/town/plays";
import { Share, type ShareState, shareKeptOf, soFar, totalOf } from "../logic";
import { CHOOSE, NEXT } from "./acts";
import { CARTS } from "./drawings";
import { onePlace } from "./goal";
import { harbour as street } from "./harbour-street";
import { shown as example, shareWords } from "./harbour-words";
import { reach } from "./reach";

const GIVE: Act = {
  name: "לתת לכל עגלה",
  drawing:
    "M12 3.500v10.500M7.500 9.500l4.500 4.500 4.500-4.500M4 14.500v4.500a1.500 1.500 0 0 0 1.500 1.500h13a1.500 1.500 0 0 0 1.500-1.500v-4.500",
};
/** For so long one sees that there wasn't enough, before everything comes back. */
const SHORT = 3.2;
/** What lies under the feet means something else now, so a second press that came too fast chooses nothing. */
const FRESH = 1;

export const takes = harbourTakes;
const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const game = new Share({
    tasks: street.packs[0]?.items ?? [],
    kept: shareKeptOf(o.memory.read()),
    keep: (k) => o.memory.write(k),
  });
  const quay = new Quay(o.stage);
  const choices = new Choices(ROUNDS.length, o.color);
  const name = new Name(street.title, [0, 3.5, 12.4], 0.62);
  const watch = new Watch(calm);
  const sent = new Sent(o.power);
  scene.scene.add(quay.group, quay.glows, choices.group, name.mesh);
  scene.glows.push(quay.glows, choices.group, name.mesh);

  let on = false;
  let shown: ShareState | null = null;
  let said = "";
  let waits = 0;
  let fresh = 0;

  const asks = (s: ShareState) => s.phase === "why" || s.phase === "unsure";
  const tell = () => {
    if (!on) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const { here } = choices;
    const task: Task = {
      ...((s.shows && example(s.task)[s.shows.step]) ?? shareWords(s, here >= 0)),
      act: s.phase === "done" || s.shows ? NEXT : asks(s) ? CHOOSE : GIVE,
      ready:
        !sent.going &&
        fresh <= 0 &&
        (s.phase === "done" || !!s.shows || (here >= 0 && !s.tried.includes(here))),
      asks: {
        id: `${s.task.id}-${s.solved}-${asks(s)}-${totalOf(s.left)}`,
        missed: s.phase === "short" || s.phase === "unsure",
        hints: s.hints,
        more: game.more,
        example: s.phase !== "done",
        easier: game.hard,
        so: soFar(s),
      },
      ...(s.shows && { example: s.shows }),
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };

  const show = () => {
    const s = game.state;
    if (s === shown) return;
    const { task, each, left, short, by, counts, chosen, phase, tried } = s;
    const begins = shown?.solved !== s.solved ? phase === "load" : shown.task !== task;
    if (!shown || begins || shown.each !== each || shown.left !== left || shown.short !== short)
      quay.show(
        { carts: task.carts, each, left, short: short && { by, gave: short.gave, carts: short.carts } },
        !shown || begins,
      );
    const count = phase === "unsure" || phase === "done" ? counts[chosen ?? -1] : undefined;
    quay.count(count ? count.comes : null, hues.now);
    if (count) quay.lacks(count.comes - task.crates);
    if (phase === "done") quay.sail();
    if (phase === "short") waits = SHORT;
    if (shown && phase === "why" && shown.phase !== phase) fresh = FRESH;
    if (
      !shown ||
      shown.shows !== s.shows ||
      shown.options !== s.options ||
      shown.tried !== tried ||
      shown.counts !== counts ||
      shown.phase !== phase
    ) {
      const all: readonly Choice[] =
        phase === "done" || s.shows
          ? []
          : asks(s)
            ? counts.map((c, i) => ({ text: c.text, off: tried.includes(i) }))
            : s.options.map((n, i) => ({ text: `${n}`, off: tried.includes(i) }));
      choices.show(all, ROUNDS, 0.98);
    }
    shown = s;
  };
  const ends = () => {
    const { phase } = game.state;
    o.onSound(phase === "short" || phase === "unsure" ? "place" : "right");
    if (phase === "done") o.glad();
  };

  return {
    get on() {
      return on;
    },
    ...onePlace(
      { id: street.id, name: street.title, drawing: CARTS, at: [0, 16], sight: [0, 1.3, 14] },
      (on) => {
        choices.calls = on ? "all" : -1;
      },
    ),
    side: 0,
    facing: () => Math.PI,
    step(dt, at, cam, hint = 0) {
      const was = on;
      on = reach.harbour(on, at.x, at.z);
      if (was && !on) game.leave();
      if (on && !was) o.onSound("tap");
      sent.step(dt);
      fresh -= dt;
      if (waits > 0) {
        waits -= dt;
        if (waits <= 0) game.back();
      }
      show();
      quay.step(dt);
      watch.step(dt, on, quay.shot(at.x, cam.aspect < 1), cam);
      choices.step(dt, [at.x, at.z], 0.62, calm);
      name.step((1 - watch.look) * (1 - hint), cam);
      tell();
    },
    act() {
      const { here } = choices;
      if (sent.going || fresh > 0) return;
      if (game.state.shows) {
        game.example("on");
        o.onSound("place");
      } else if (game.state.phase === "done") {
        game.next();
        o.onSound("place");
      } else if (here < 0 || game.state.tried.includes(here)) return;
      else if (asks(game.state)) {
        game.explain(here);
        ends();
      } else
        sent.go(quay.aim, () => {
          game.give(here);
          ends();
        });
    },
    hint: () => game.hint(),
    example: (way) => game.example(way),
    easier: () => game.easier(),
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      return to && choices.tap(to);
    },
    dispose() {
      sent.drop();
      quay.dispose();
      choices.dispose();
      name.dispose();
    },
  };
};

export { street };
export default make;
