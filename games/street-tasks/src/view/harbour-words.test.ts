import { expect, test } from "vitest";
import { harbour } from "..";
import { Share, type SharePhase, sharedNothing } from "../logic";
import { shareWords, shown } from "./harbour-words";
import { unread } from "./sums";
import { teaches } from "./teaches";

test("whatever one did at the quay, it says what is asked and what one does next", () => {
  const seen = new Set<SharePhase>();
  for (let level = 0; level <= 4; level++)
    for (let seed = 1; seed <= 12; seed++) {
      let n = seed * 7919 + level;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const any = (most: number) => Math.floor(random() * most);
      const tasks = harbour.packs[0]?.items ?? [];
      const game = new Share({ tasks, kept: { ...sharedNothing, at: level }, keep() {}, random });
      for (let i = 0; i < 160; i++) {
        if (game.state.phase === "done") game.next();
        else if (game.state.counts.length) game.explain(any(3));
        else game.give(any(3));
        if (any(9) === 0) game.hint();
        if (any(30) === 0) game.leave();
        const s = game.state;
        seen.add(s.phase);
        for (const here of [true, false]) {
          const { name, text } = shareWords(s, here);
          expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null/);
          expect(unread(name) + unread(text)).toBe("");
          expect(name.length).toBeGreaterThan(3);
          if (s.phase !== "done" && !(s.phase === "unsure" && s.solved >= 3)) expect(text, name).not.toBe("");
        }
        // There is always something that isn't tried yet and leads on.
        if (s.phase === "load" || s.phase === "short")
          expect(s.options.some((_, k) => !s.tried.includes(k))).toBe(true);
        if (s.phase === "why" || s.phase === "unsure")
          expect(s.counts.some((c, k) => !s.tried.includes(k) && c.comes === s.task.crates)).toBe(true);
      }
    }
  expect([...seen].sort()).toEqual(["done", "load", "short", "unsure", "why"]);
});

test("help shows the way with other crates, and never says what comes out", () => {
  const tasks = harbour.packs[0]?.items ?? [];
  teaches(tasks, (kept, random) => {
    const game = new Share({ tasks, kept, keep() {}, random });
    return { game, words: () => shareWords(game.state, false), example: shown };
  });
});
