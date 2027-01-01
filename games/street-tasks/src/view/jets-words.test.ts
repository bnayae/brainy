import { expect, test } from "vitest";
import { jets } from "../logic";
import { rowOf } from "./jets";
import { squareJets } from "./jets-street";
import { REASONS, words } from "./jets-words";
import { unread } from "./sums";

const tasks = squareJets.packs.flatMap((p) => p.items);

test("whatever one did at the fountain, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of tasks)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const kept = { ...jets.keptOf(null), at: task.level };
      const game = new jets.Jets({ tasks: [task], kept, keep() {}, random });
      for (let i = 0; i < 14; i++) {
        const { name, text } = words(game.state, game.picked);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text), `${name} ${text}`).toBe("");
        expect(name.length, name).toBeLessThan(33);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(60);
        seen.add(`${task.ask} ${game.state.phase}`);
        // No jet goes out of the picture, and the one that is asked for doesn't say its height before.
        const { jets: row, most } = rowOf(game.state, game.picked);
        for (const jet of row) expect(jet.high ?? 0).toBeLessThanOrEqual(most);
        expect(row.filter((jet) => jet.high === null).length).toBe(game.picked === null ? 1 : 0);
        for (const r of game.state.reasons?.all ?? []) expect((REASONS[r] ?? "").length).toBeLessThan(17);
        if (game.state.phase === "done") break;
        const any = Math.floor(random() * 3);
        if (game.open) game.choose(any);
        else game.explain(any);
        if (random() < 0.3) game.hint();
      }
    }
  expect(seen.size).toBe(15);
});
