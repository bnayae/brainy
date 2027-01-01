import type { Task } from "@brainy/world/town";
import {
  type Choice,
  Choices,
  type MakePlay,
  Mark,
  onGround,
  type PlayOptions,
  Watch,
} from "@brainy/world/town/plays";
import { CHOOSE, NEXT } from "../acts";
import type { AnyFlow, Button, Pads, Station } from "./station";

/** One who only walks by isn't stopped: it begins when somebody stays in its circle for so long, in seconds. */
const STAYS = 0.5;
/** From how far the name of a station is read, in metres, and from where it is there in full. */
const FAR = 24;
const FULL = 17;
/** Whoever is nearly there doesn't need it. */
const CLOSE = 5;
const nowhere: Pads = { all: [], at: [] };
/** How big the circles are, next to those of a game on its own. */
const BIG = 1.08;

/** Everything that one learns in a street with many stations. One is at one of them at a time, or only walks by. */
export const street =
  (
    stations: readonly ((
      o: PlayOptions,
      kept: (id: string) => unknown,
      keep: (kept: unknown) => void,
    ) => Station)[],
  ): MakePlay =>
  (o) => {
    const { calm, scene } = o.stage;
    const read = o.memory.read();
    const memory: Record<string, unknown> = typeof read === "object" && read ? { ...read } : {};
    const all = stations.map((make) => {
      let id = "";
      const made = make(
        o,
        // Whoever makes it knows its name.
        (name: string) => memory[name],
        (kept) => {
          memory[id] = kept;
          o.memory.write(memory);
        },
      );
      id = made.id;
      return made;
    });
    const choices = new Choices(4, o.color);
    const doors = new Choices(all.length, o.color);
    const names = all.map((s) => new Mark(s.title, s.name, 0.9));
    const watch = new Watch(calm);
    const made = [choices.group, doors.group, ...names.map((n) => n.mesh)];
    scene.scene.add(...made);
    scene.glows.push(...made);
    const calls: readonly Choice[] = all.map(() => ({}));
    const at = all.map((s) => s.door);

    let now: Station<AnyFlow> | null = null;
    /** The one that the camera still looks at, on its way back. */
    let last = all[0] as Station;
    let said = "";
    /** For how long somebody has been in a circle that calls. */
    let waits = 0;
    let glad = false;
    let pads: Pads = nowhere;
    /** The circles of the reasons, and the state that they are made for. */
    let lying: Pads = nowhere;
    let shown: unknown = null;

    const choosing = (s: Station) =>
      !!s.reasons && (s.game.state.phase === "why" || s.game.state.phase === "unsure");
    /** The circles are made once for each state, and not in every picture. */
    const circles = (s: Station): Pads => {
      const { phase, reasons, tried } = s.game.state;
      if (phase === "done") return nowhere;
      const ways = s.reasons;
      if (!choosing(s) || !reasons || !ways) return s.doing() ?? nowhere;
      if (shown === s.game.state) return lying;
      shown = s.game.state;
      lying = {
        at: ways.at,
        all: reasons.all.map((r, i) => ({ ...ways.draw(r), off: tried.includes(i) })),
      };
      return lying;
    };
    const button = (s: Station): Button => {
      const { phase, tried } = s.game.state;
      const { here } = choices;
      if (phase === "done")
        return {
          act: NEXT,
          ready: true,
          press: () => {
            s.game.next();
            return "place";
          },
        };
      if (choosing(s))
        return {
          act: CHOOSE,
          ready: here >= 0 && !tried.includes(here),
          press: () => {
            s.game.explain(here);
            return s.game.state.phase === "done" ? "right" : "place";
          },
        };
      return s.button(here);
    };
    const tell = () => {
      if (!now) {
        if (said) o.onTask(null);
        said = "";
        return;
      }
      const { state } = now.game;
      const { act, ready } = button(now);
      const task: Task = {
        ...now.words(choices.here),
        act,
        ready,
        asks: {
          id: `${now.id}-${state.task.id}-${state.solved}-${choosing(now)}`,
          missed: state.phase === "off" || state.phase === "unsure",
          hints: state.hints,
        },
      };
      const key = JSON.stringify(task);
      if (key === said) return;
      said = key;
      o.onTask(task);
    };

    return {
      get on() {
        return !!now;
      },
      get side() {
        return last.side;
      },
      facing: () => last.side + Math.PI,
      step(dt, player, cam) {
        const here = [player.x, player.z] as const;
        const stays = now?.holds(...here, true);
        const found = stays ? now : (all.find((s) => s.holds(...here, false)) ?? null);
        waits = found && found !== now ? waits + dt : 0;
        const next = stays ? now : waits > STAYS ? found : null;
        if (next !== now) {
          now?.game.leave();
          if (next) {
            last = next;
            o.onSound("tap");
          }
          now = next;
          shown = null;
        }
        const upright = cam.aspect < 1;
        watch.step(dt, !!now, last.shot(here, upright), cam);
        for (const s of all) s.step(dt, s === now ? here : null, cam);
        const to = now ? circles(now) : nowhere;
        if (to !== pads) {
          // Others come up by themselves, and don't slide out of the ones before.
          pads = choices.shown && to.all.length && to.at !== pads.at ? nowhere : to;
          choices.show(pads.all, pads.at, last.big ?? BIG, last.side);
        }
        doors.show(now ? nowhere.all : calls, at, BIG);
        const tilt = Math.abs(Math.asin(Math.min(1, cam.position.y / Math.hypot(cam.position.y, 12))));
        choices.step(dt, here, tilt, calm);
        doors.step(dt, here, tilt, calm);
        names.forEach((n, i) => {
          const [x, , z] = (all[i] as Station).name;
          const far = Math.hypot(cam.position.x - x, cam.position.z - z);
          const near = Math.min(1, Math.max(0, (FAR - far) / (FAR - FULL)), Math.max(0, (far - CLOSE) / 3));
          n.step((1 - watch.look) * near, cam);
        });
        // It may be over by a press of the button, and also by walking there.
        const over = now?.game.state.phase === "done";
        if (over && !glad) o.glad();
        glad = over;
        tell();
      },
      act() {
        if (!now) return;
        const b = button(now);
        if (!b.ready) return;
        o.onSound(b.press());
      },
      hint: () => now?.game.hint(),
      tap(x, y, cam) {
        const to = onGround(x, y, cam);
        if (!to) return null;
        return (choices.shown ? choices.tap(to) : doors.tap(to)) ?? now?.tap?.(to) ?? null;
      },
      dispose() {
        for (const d of [...all, choices, doors, ...names]) d.dispose();
      },
    };
  };
