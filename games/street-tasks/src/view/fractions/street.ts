import type { Task } from "@brainy/world/town";
import {
  type Choice,
  Choices,
  type MakePlay,
  Name,
  onGround,
  type PlayCamera,
  type PlayOptions,
  Watch,
} from "@brainy/world/town/plays";
import { soFar } from "../../logic";
import { CHOOSE, NEXT } from "../acts";
import type { AnyFlow, Button, Pads, Station } from "./station";

/** One who only walks by isn't stopped: it begins when somebody stays in its circle for so long, in seconds. */
const STAYS = 0.5;
/** From how far the name of a station is read, in metres, and how far from the middle of the picture it may be. */
const FAR = 24;
/** From nearer than this it would stand over the whole picture, and one sees the thing itself. */
const CLOSE = 6.5;
const AHEAD = 0.72;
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
    /** Where the camera looks low over the circles. */
    low = false,
  ): MakePlay =>
  (o) => {
    const { calm, scene } = o.stage;
    const read = o.memory.read();
    const memory: Record<string, unknown> = typeof read === "object" && read ? { ...read } : {};
    /** What each of them put into the street, so that it can also stand in a place of its own. */
    const parts: (typeof scene.scene.children)[] = [];
    const all = stations.map((make) => {
      let id = "";
      const was = new Set(scene.scene.children);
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
      parts.push(scene.scene.children.filter((c) => !was.has(c)));
      return made;
    });
    const choices = new Choices(4, o.color);
    if (low) choices.low();
    const doors = new Choices(all.length, o.color);
    /** The circle that calls one into a place of its own is there too, so it isn't one of the others. */
    const gates = all.map((s) => (s.around ? new Choices(1, o.color) : null));
    const names = all.map((s) => new Name(s.title, s.name));
    // It is read whole, also when a tree stands before it.
    for (const { mesh } of names) for (const m of [mesh.material].flat()) m.depthTest = false;
    const watch = new Watch(calm);
    const rings = gates.flatMap((g) => (g ? [g.group] : []));
    const made = [choices.group, doors.group, ...rings, ...names.map((n) => n.mesh)];
    scene.scene.add(...made);
    scene.glows.push(...made);
    // What lies on the ground is mirrored where it lies itself, so the mirror needn't draw it.
    scene.flat.push(choices.group, doors.group, ...rings);
    const open = all.filter((s) => !s.around);
    const calls: readonly Choice[] = open.map(() => ({}));
    const at = open.map((s) => s.door);
    const call: readonly Choice[] = [{}];
    const gate = all.map((s) => [s.door]);

    /** Those that one is led to. What is seen of them from afar stands under their names. */
    const goals = open.flatMap(({ id, title, drawing, door: [x, z], name: [a, , b] }) =>
      drawing ? [{ id, name: title, drawing, at: [x, z] as const, sight: [a, 1.3, b] as const }] : [],
    );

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
      !s.game.state.shows && !!s.reasons && (s.game.state.phase === "why" || s.game.state.phase === "unsure");
    /** The circles are made once for each state, and not in every picture. */
    const circles = (s: Station): Pads => {
      if (s.more?.open) return s.more.pads() ?? nowhere;
      const { phase, reasons, tried, shows } = s.game.state;
      if (phase === "done" || shows) return nowhere;
      const ways = s.reasons;
      if (!choosing(s) || !reasons || !ways) return s.doing() ?? nowhere;
      if (shown === s.game.state) return lying;
      shown = s.game.state;
      lying = {
        at: ways.at,
        big: ways.big,
        all: reasons.all.map((r, i) => ({ ...ways.draw(r), off: tried.includes(i) })),
      };
      return lying;
    };
    const button = (s: Station): Button => {
      const { phase, tried, shows } = s.game.state;
      const { here } = choices;
      if (s.more?.open) return s.more.button(here);
      if (shows)
        return {
          act: NEXT,
          ready: true,
          press: () => {
            s.game.example("on");
            return "place";
          },
        };
      const more = phase === "done" ? s.after?.() : null;
      if (more) return more;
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
      const { shows } = state;
      const task: Task = {
        ...((shows && now.example(state.task)[shows.step]) ?? now.words(choices.here)),
        act,
        ready,
        ...now.more?.shows(),
        ...(shows && { example: shows }),
        asks: {
          ...((now.more?.open && now.more.asks()) || {
            id: `${now.id}-${state.task.id}-${state.solved}-${choosing(now)}`,
            missed: state.phase === "off" || state.phase === "unsure",
            hints: state.hints,
            more: now.game.more,
            example: state.phase !== "done",
            easier: now.game.hard,
          }),
          so: soFar(state),
        },
      };
      const key = JSON.stringify(task);
      if (key === said) return;
      said = key;
      o.onTask(task);
    };

    const tapped = (to: [x: number, z: number]) =>
      doors.tap(to) ?? gates.map((g) => g?.tap(to)).find((p) => !!p) ?? null;
    /** How much of each name is seen, and whose name it is now. */
    const seen = all.map(() => 0);
    let called = -1;
    /** One name at a time: of the nearest one that the camera looks towards. The one before goes first. */
    const named = (dt: number, [x, z]: readonly [number, number], cam: PlayCamera, much: number) => {
      const [, , , , , , , , c = 0, , d = 0] = cam.matrixWorld.elements;
      const far = all.map(({ name: [a, , b] }, i) => {
        const [p, q] = [a - cam.position.x, b - cam.position.z];
        const away = Math.hypot(p, q);
        if (now || away > FAR || away < CLOSE || -(p * c + q * d) < away * AHEAD)
          return Number.POSITIVE_INFINITY;
        // Between two that are as near it doesn't jump from one to the other.
        return Math.hypot(a - x, b - z) - (i === called ? 1 : 0);
      });
      const least = Math.min(...far);
      called = Number.isFinite(least) ? far.indexOf(least) : -1;
      const clear = seen.every((s, i) => i === called || s < 0.05);
      names.forEach((n, i) => {
        const to = i === called && clear ? 1 : 0;
        seen[i] = (seen[i] ?? 0) + (to - (seen[i] ?? 0)) * (calm ? 1 : 1 - Math.exp(-dt * 7));
        n.step(much * (1 - watch.look) * (seen[i] ?? 0), cam);
      });
    };

    return {
      get on() {
        return !!now;
      },
      get side() {
        return last.side;
      },
      facing: () => now?.facing?.() ?? last.side + Math.PI,
      goals: goals.length ? goals : undefined,
      calls(id) {
        doors.calls = open.findIndex((s) => s.id === id);
      },
      step(dt, player, cam, hint = 0) {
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
        choices.upright = upright;
        watch.step(dt, !!now, last.shot(here, upright, cam.aspect), cam);
        for (const s of all) s.step(dt, s === now ? here : null, cam, here);
        const to = now ? circles(now) : nowhere;
        if (to !== pads) {
          // Others come up by themselves, and don't slide out of the ones before.
          pads = choices.shown && to.all.length && to.at !== pads.at ? nowhere : to;
          choices.show(pads.all, pads.at, pads.big ?? last.big ?? BIG, last.side);
        }
        doors.show(now ? nowhere.all : calls, at, BIG);
        gates.forEach((g, i) => void g?.show(now ? nowhere.all : call, gate[i] ?? [], BIG));
        const tilt = Math.abs(Math.asin(Math.min(1, cam.position.y / Math.hypot(cam.position.y, 12))));
        choices.step(dt, here, tilt, calm);
        doors.step(dt, here, tilt, calm);
        for (const g of gates) g?.step(dt, here, tilt, calm);
        named(dt, here, cam, 1 - hint);
        // It may be over by a press of the button, and also by walking there.
        const over = now?.game.state.phase === "done" && !now.game.state.shows;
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
      hint: () => (now?.more?.open ? now.more.hint() : now?.game.hint()),
      example: (way) => now?.game.example(way),
      easier: () => now?.game.easier(),
      point: (id) => {
        if (!now?.more) return;
        now.more.press(id);
        o.onSound("tap");
      },
      leaps: (at, turn, runs) => now?.leaps?.(at, turn, runs) ?? null,
      hold: (x, y, cam) => now?.hold?.(x, y, cam) ?? null,
      get whole() {
        return all.some((s) => s.around?.whole);
      },
      draw(gl, cam, guests) {
        all.forEach((s, i) => {
          const ring = gates[i];
          if (ring) s.around?.draw(gl, cam, [...(parts[i] ?? []), choices.group, ring.group, ...guests]);
        });
      },
      tap(x, y, cam) {
        const to = onGround(x, y, cam);
        if (!to) return null;
        return (choices.shown ? choices.tap(to) : tapped(to)) ?? now?.tap?.(to) ?? null;
      },
      dispose() {
        for (const d of [...all, choices, doors, ...gates, ...names]) d?.dispose();
      },
    };
  };
