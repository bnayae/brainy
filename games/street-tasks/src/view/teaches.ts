import type { ExamplePage, Showing } from "@brainy/game-sdk";
import { expect } from "vitest";
import { piecesOf } from "../../../../packages/world/src/town/lines";
import type { Words } from "./fractions/station";

/** Something that is learned, as a test sees it. */
export interface Taught<Task> {
  game: {
    readonly state: { task: Task; shows?: ExamplePage };
    readonly answer: string | number | undefined;
    readonly more: boolean;
    hint(): void;
    example(way: Showing): void;
    easier(): void;
    send?(): void;
    explain?(i: number): void;
  };
  words(): Words;
  example(task: Task): readonly Words[];
}
/** So many exercises are looked at, one by one. */
const MOST = 160;
type Kept = { at: number; run: number; lately: string[] };
const numbers = (text: string) => text.match(/\d+/g) ?? [];
/** A line that one can read: nothing broken, sums in one piece that is read from the left, and short enough for a phone. */
export function readable({ name, text }: Words) {
  for (const line of [name, text]) {
    expect(line).not.toMatch(/undefined|NaN|null|object/);
    // What is kept together by `ltr` is read from the left as it is.
    const loose = line.replace(/\u2066[^\u2069]*\u2069/g, " ");
    for (const { text: words } of piecesOf(loose).filter((p) => !p.sum))
      expect(words, line).not.toMatch(/[\d?] ?[+−×=<>]|[+−×=<>] ?[\d?]| : /);
    // Words after a sum would stand beside its first number, as if they belonged there.
    expect(line, line).not.toMatch(/= [\d ⁄]+[,.]? [א-ת]/);
    expect(line, line).not.toMatch(/(^|[\s-])1 [א-ת]+(ים|ות)(?![א-ת])/);
  }
  expect(name.length, name).toBeGreaterThan(3);
  expect(name.length, name).toBeLessThan(44);
  expect(text.length, text).toBeLessThan(56);
}

/**
 * Help teaches how to solve and never solves (docs/game-patterns.md). `tasks`: all of one station. `make` gives the station
 * with this one as what is asked. `also`: numbers that everybody sees there, and that aren't in the task itself.
 */
export function teaches<Task extends { id: string; level: number }>(
  tasks: readonly Task[],
  make: (kept: Kept, random: () => number) => Taught<Task>,
  also: readonly number[] = [],
) {
  // Where there are very many, some from all of them are enough.
  const step = Math.ceil(tasks.length / MOST);
  for (const task of tasks.filter((_, i) => i % step === 0)) {
    const level = tasks.filter((t) => t.level === task.level);
    // All the others of its level were there lately, so it is this one.
    const others = level.map((t) => t.id).filter((id) => id !== task.id);
    // What the last ones were about wouldn't be asked either, and it may be what this one is about.
    const lately = [...others, "", "", "", ""];
    const { game, words, example } = make({ at: task.level, run: 0, lately }, () => 0.5);
    expect(game.state.task.id).toBe(task.id);
    const own = game.answer;
    // A hint has only numbers that were there before: whatever one works out is left to whoever plays.
    const { id: _, offers: __, ...given } = task as Task & { offers?: unknown };
    const seen = new Set([...numbers(JSON.stringify(given)), ...also.map(String), "0", "1"]);
    while (game.more) {
      game.hint();
      const { name, text } = words();
      readable({ name, text });
      for (const n of numbers(text)) expect([...seen], `${task.id}: ${text}`).toContain(n);
    }
    // Every time one asks, it is another exercise with another answer, and one's own waits as it was.
    for (let i = 0; i < 4; i++) {
      game.example("open");
      const { state } = game;
      expect(state.shows, `${task.id} has an example`).toMatchObject({ step: 0 });
      expect(state.task.id).not.toBe(task.id);
      expect(game.answer, `${task.id} and ${state.task.id}`).not.toBe(own);
      const steps = example(state.task);
      expect(steps.length, state.task.id).toBe(state.shows?.of);
      expect(steps.length).toBeGreaterThan(2);
      for (const step of steps) readable(step);
      // Nothing can be done in it but to look.
      game.send?.();
      game.explain?.(0);
      game.hint();
      for (let k = 1; k < steps.length; k++) {
        game.example("on");
        expect(game.state.shows?.step).toBe(k);
      }
      game.example("back");
      expect(game.state.shows?.step).toBe(steps.length - 2);
      game.example(i % 2 ? "close" : "on");
      if (!(i % 2)) game.example("on");
      expect(game.state.shows).toBeUndefined();
      expect(game.state.task.id).toBe(task.id);
    }
    // Nobody has to fail on and on.
    game.easier();
    expect(game.state.task.id).not.toBe(task.id);
    expect(game.state.task.level).toBe(Math.max(0, task.level - 1));
  }
}
