import type { Task } from "@brainy/world/town";
import type { MakePlay, Play, PlayOptions } from "@brainy/world/town/plays";

/** Whoever is beside the way, from here on, looks for something else than what is asked on it. */
const ASIDE = 2.4;

/** Each remembers its own. What was kept before there were two of them belongs to the way. */
const keptIn = (memory: PlayOptions["memory"]) => {
  const all = memory.read();
  return typeof all === "object" && all ? (all as Record<string, unknown>) : {};
};
/** What the way remembers, and what is beside it stays as it is. */
const ofWay = (memory: PlayOptions["memory"]): PlayOptions["memory"] => ({
  read: () => keptIn(memory),
  write: (v) => memory.write({ ...(v as object), beside: keptIn(memory).beside }),
});
/** Only what is on the way, while what is beside it can't be there. */
export const alone =
  (way: MakePlay): MakePlay =>
  (o) =>
    way({ ...o, memory: ofWay(o.memory) });

/**
 * Two plays in one street: what is asked on the way itself, and all that one finds beside it. One is at one of them at a
 * time. What is beside the way comes first, or a step across the way would end it.
 */
export const together =
  (
    way: MakePlay,
    beside: MakePlay,
    aside = ({ x }: { x: number; z: number }) => Math.abs(x) > ASIDE,
  ): MakePlay =>
  (o) => {
    const tasks: [Task | null, Task | null] = [null, null];
    let said: Task | null = null;
    const tell = () => {
      const now = tasks[1] ?? tasks[0];
      if (now === said) return;
      said = now;
      o.onTask(now);
    };
    const kept = () => keptIn(o.memory);
    const memory: readonly PlayOptions["memory"][] = [
      ofWay(o.memory),
      { read: () => kept().beside, write: (v) => o.memory.write({ ...kept(), beside: v }) },
    ];
    const made = [way, beside].map((make, i) =>
      make({
        ...o,
        memory: memory[i] as PlayOptions["memory"],
        onTask(task) {
          tasks[i as 0 | 1] = task;
          tell();
        },
      }),
    ) as [Play, Play];
    const [first, second] = made;
    const now = () => (second.on ? second : first);
    const nowhere = o.stage.scene.scene.position.clone().set(0, 0, 999);
    return {
      get on() {
        return first.on || second.on;
      },
      get side() {
        return now().side;
      },
      get goals() {
        return [...first.goals, ...second.goals];
      },
      calls(id) {
        for (const play of made) play.calls(id);
      },
      facing: (x, z) => now().facing(x, z),
      step(dt, at, cam, hint = 0) {
        const off = aside(at);
        second.step(dt, at, cam, off && !first.on ? hint : 1);
        first.step(dt, second.on ? nowhere : at, cam, second.on || off ? 1 : hint);
      },
      act: () => now().act(),
      hint: () => now().hint(),
      example: (way) => now().example?.(way),
      easier: () => now().easier?.(),
      point: (id) => now().point?.(id),
      get loose() {
        return !!now().loose;
      },
      get whole() {
        return !!second.whole;
      },
      draw: (gl, cam, guests) => second.draw?.(gl, cam, guests),
      tap: (x, y, cam) => now().tap(x, y, cam) ?? (second.on ? null : second.tap(x, y, cam)),
      hold: (x, y, cam) => now().hold?.(x, y, cam) ?? null,
      leaps: (at, turn, runs) => now().leaps?.(at, turn, runs) ?? null,
      dispose() {
        for (const play of made) play.dispose();
      },
    };
  };
