import { expect, test } from "vitest";
import { times } from "..";
import { homes, type Kept, nothing, type Phase, SIDE, Times } from "../logic";
import { unread } from "./sums";
import { teaches } from "./teaches";
import { shown, words } from "./times-words";

/** Like a player who walks around and presses, without knowing anything. */
function lost(level: number, seed: number) {
  let n = seed * 7919 + 1;
  const random = () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
  const kept: Kept = { ...nothing, at: level };
  const game = new Times({ tasks: times.packs[0]?.items ?? [], kept, keep() {}, random });
  return { game, any: (most: number) => Math.floor(random() * most) };
}

test("whatever one did, it says what is asked and what one does next", () => {
  const seen = new Set<Phase>();
  for (let level = 0; level <= 4; level++)
    for (let seed = 1; seed <= 12; seed++) {
      const { game, any } = lost(level, seed);
      for (let i = 0; i < 160; i++) {
        const stands = any(5) > 0;
        const deed = any(4);
        if (deed < 2) game.step(stands ? { floors: 1 + any(SIDE), columns: 1 + any(SIDE) } : null);
        else if (deed === 2) game.light();
        else if (game.state.phase === "done") game.next();
        else game.explain(any(3));
        if (any(30) === 0) game.leave();
        const s = game.state;
        seen.add(s.phase);
        const { name, text } = words(s, !!s.under, homes(s.task.windows).length);
        expect(name).not.toMatch(/undefined|NaN/);
        expect(unread(name) + unread(text)).toBe("");
        expect(name.length).toBeGreaterThan(3);
        // The button goes on, or the line says where to go. Once one knows the way around, the floor shows it alone.
        const goes = s.phase === "done" || game.ready;
        if (!goes && s.solved < 3) expect(text, `${s.phase}: ${name}`).not.toBe("");
        // One who isn't on the board is always called back to it.
        if (s.phase === "walk" && !s.under) expect(text).toBe("עולים על הלוח");
        // What isn't tried yet is always enough to go on.
        if (s.phase === "why" || s.phase === "unsure")
          expect(s.ways.some((w, k) => !s.tried.includes(k) && w.comes === s.task.windows)).toBe(true);
      }
    }
  expect([...seen].sort()).toEqual(["done", "off", "unsure", "walk", "why"]);
});

test("help shows the way on another number, and never says what comes out", () => {
  const tasks = times.packs[0]?.items ?? [];
  const make = (kept: Kept, random: () => number) => {
    const game = new Times({ tasks, kept, keep() {}, random });
    return {
      game,
      words: () => words(game.state, true, homes(game.state.task.windows).length),
      example: shown,
    };
  };
  // Five and ten on every floor are where one begins, whatever is asked.
  teaches(tasks, make, [5, 10]);
});
