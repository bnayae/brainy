import { expect, test } from "vitest";
import { riddle } from "..";
import { Riddle, riddleNothing } from "../logic";
import { riddleWords } from "./riddle-words";
import { unread } from "./sums";

test("whatever one did at the board, it says what is asked and what one does next", () => {
  const seen = new Set<string>();
  for (let level = 0; level <= 4; level++)
    for (let seed = 1; seed <= 16; seed++) {
      let n = seed * 7919 + level;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const any = (most: number) => Math.floor(random() * most);
      const tasks = riddle.packs[0]?.items ?? [];
      const game = new Riddle({ tasks, kept: { ...riddleNothing, at: level }, keep() {}, random });
      for (let i = 0; i < 120; i++) {
        if (game.state.phase === "done") game.next();
        else game.choose(any(3));
        if (any(7) === 0) game.hint();
        if (any(30) === 0) game.leave();
        const s = game.state;
        seen.add(`${s.ask.is} ${s.phase}`);
        const { name, text } = riddleWords(s);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text)).toBe("");
        // Both lines fit a narrow phone.
        expect(name.length, name).toBeLessThan(32);
        expect(text.length, text).toBeLessThan(48);
        if (s.solved < 3 || s.phase !== "ask") expect(text, name).not.toBe("");
        if (s.phase !== "done") expect(s.tried.length).toBeLessThan(s.ask.of.length);
      }
    }
  expect(seen.size).toBe(8);
});
