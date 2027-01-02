import { COLUMNS, ROWS } from "@brainy/world/town/plays";
import { expect, test } from "vitest";
import { made, type Spot, trove } from "../../logic";
import { chance } from "../../logic/made/seeds";
import { FIELD } from "../../logic/trove-item";
import { unread } from "../sums";
import { teaches } from "../teaches";
import { geoTrove } from "./trove-street";
import { shown, words } from "./trove-words";

const tasks = [...geoTrove.packs.flatMap((p) => p.items), ...made.troves(chance(3))];

test("the field that is seen is as large as the one that is asked about", () => {
  expect([COLUMNS, ROWS]).toEqual([FIELD.columns, FIELD.rows]);
});
test("whatever one did in the snow, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of tasks)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const game = new trove.Trove({
        tasks: [task],
        kept: { ...trove.keptOf(null), at: task.level },
        keep() {},
        random,
      });
      for (let i = 0; i < 20; i++) {
        const { name, text } = words(game.state);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text)).toBe("");
        expect(name.length, name).toBeLessThan(34);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(60);
        expect(text, name).not.toBe("");
        seen.add(`${task.ask} ${game.state.phase}`);
        if (game.state.phase === "done") break;
        const any: Spot = [Math.floor(random() * 5), Math.floor(random() * 7)];
        if (game.open) game.dig(i > 6 ? task.hidden : any);
        else game.explain(Math.floor(random() * 3));
        if (random() < 0.3) game.hint();
      }
    }
  expect(seen.size).toBe(25);
});

test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(tasks, (kept, random) => {
    const game = new trove.Trove({ tasks, kept, keep() {}, random });
    return { game, words: () => words(game.state), example: shown };
  });
});
