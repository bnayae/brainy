import { expect, test } from "vitest";
import { garden } from "..";
import { Helix, type HelixPhase, helixNothing } from "../logic";
import { helixWords } from "./garden-words";
import { unread } from "./sums";

test("whatever one did at the ladder, it says what is asked and what one does next", () => {
  const seen = new Set<HelixPhase>();
  for (let level = 0; level <= 4; level++)
    for (let seed = 1; seed <= 12; seed++) {
      let n = seed * 7919 + level;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const any = (most: number) => Math.floor(random() * most);
      const tasks = garden.packs[0]?.items ?? [];
      const game = new Helix({ tasks, kept: { ...helixNothing, at: level }, keep() {}, random });
      for (let i = 0; i < 160; i++) {
        const { phase } = game.state;
        if (phase === "done") game.next();
        else if (phase === "fill" || phase === "off") game.send(any(4));
        else game.choose(any(4));
        if (any(9) === 0) game.hint();
        if (any(30) === 0) game.leave();
        const s = game.state;
        seen.add(s.phase);
        const { name, text } = helixWords(s);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text)).toBe("");
        expect(name.length).toBeGreaterThan(3);
        if (s.solved < 3) expect(text, name).not.toBe("");
        // What isn't tried yet is always enough to go on.
        const many = s.task.ask === "changed" || !s.sides.length ? 4 : 3;
        if (s.phase !== "done") expect(s.tried.length).toBeLessThan(many);
      }
    }
  expect([...seen].sort()).toEqual(["done", "fill", "find", "off", "unsure", "why"]);
});
