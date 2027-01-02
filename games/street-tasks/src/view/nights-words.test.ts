import { expect, test } from "vitest";
import { made, nights } from "../logic";
import { chance } from "../logic/made/seeds";
import { benchOf } from "./nights";
import { gardenNights } from "./nights-street";
import { REASONS, shown, words } from "./nights-words";
import { unread } from "./sums";
import { teaches } from "./teaches";

const tasks = [...gardenNights.packs.flatMap((p) => p.items), ...made.nights(chance(3))];

test("whatever one did at the pots, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of tasks)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const kept = { ...nights.keptOf(null), at: task.level };
      const game = new nights.Nights({ tasks: [task], kept, keep() {}, random });
      for (let i = 0; i < 14; i++) {
        const { name, text } = words(game.state, game.picked);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text), `${name} ${text}`).toBe("");
        expect(name.length, name).toBeLessThan(33);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(60);
        seen.add(`${task.ask} ${game.state.phase}`);
        for (const r of game.state.reasons?.all ?? []) expect(REASONS[r].length, r).toBeLessThan(17);
        const { pots, first } = benchOf(game.state, game.picked);
        expect(pots.length).toBeLessThan(7);
        expect(first).toBeLessThanOrEqual(pots.length);
        if (game.state.phase === "done") break;
        const any = Math.floor(random() * 3);
        if (game.open) game.choose(any);
        else game.explain(any);
        if (random() < 0.3) game.hint();
      }
    }
  expect(seen.size).toBe(25);
});

test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(tasks, (kept, random) => {
    const game = new nights.Nights({ tasks, kept, keep() {}, random });
    return { game, words: () => words(game.state, game.picked), example: shown };
  });
});
