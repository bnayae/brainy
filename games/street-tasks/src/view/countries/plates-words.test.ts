import { expect, test } from "vitest";
import { made, plates } from "../../logic";
import { chance } from "../../logic/made/seeds";
import { unread } from "../sums";
import { teaches } from "../teaches";
import { geoPlates } from "./plates-street";
import { shown, words } from "./plates-words";

const tasks = [...geoPlates.packs.flatMap((p) => p.items), ...made.plates(chance(3))];

test("whatever one did with the ground, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of tasks)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const game = new plates.Plates({
        tasks: [task],
        kept: { ...plates.keptOf(null), at: task.level },
        keep() {},
        random,
      });
      for (let i = 0; i < 14; i++) {
        const { name, text } = words(game.state);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text)).toBe("");
        expect(name.length, name).toBeLessThan(33);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(60);
        expect(text, name).not.toBe("");
        seen.add(`${task.ask} ${game.state.phase}`);
        if (game.state.phase === "done") break;
        const any = Math.floor(random() * 3);
        if (game.open) game.choose(any);
        else game.explain(any);
        if (random() < 0.3) game.hint();
      }
    }
  expect(seen.size).toBe(30);
});

test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(tasks, (kept, random) => {
    const game = new plates.Plates({ tasks, kept, keep() {}, random });
    return { game, words: () => words(game.state), example: shown };
  });
});
