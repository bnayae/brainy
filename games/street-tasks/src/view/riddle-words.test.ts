import { expect, test } from "vitest";
import { riddle } from "..";
import { EXAMPLE_STEPS, Riddle, type RiddleTask, riddleNothing } from "../logic";
import { riddleWords } from "./riddle-words";
import { unread } from "./sums";

test("whatever one did at the board, it says what is asked and what one does next", () => {
  const task = riddle.packs[0]?.items[0] as RiddleTask;
  const seen = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    let n = seed * 7919;
    const random = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    const any = (most: number) => Math.floor(random() * most);
    const game = new Riddle({ task, kept: riddleNothing, keep() {}, random });
    for (let i = 0; i < 120; i++) {
      if (game.state.phase === "done") game.next();
      else game.choose(any(3));
      if (any(7) === 0) game.hint();
      if (any(9) === 0) game.learn();
      if (any(4) === 0) game.turn(any(5) ? 1 : -1);
      const s = game.state;
      seen.add(`${s.ask.is} ${s.phase} ${s.known}`);
      const { name, text } = riddleWords(s);
      // Which line one begins with is for the player to find.
      if (s.ask.is === "start" && s.hints && !s.example) expect(text).not.toMatch(/הראשונה|השנייה/);
      expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
      expect(unread(name) + unread(text)).toBe("");
      // Both lines fit a narrow phone.
      expect(name.length, name).toBeLessThan(32);
      expect(text.length, text).toBeLessThan(48);
      if (s.solved < 3 || s.phase !== "ask") expect(text, name).not.toBe("");
      // Whatever is said never gives away what one has to find: not the answer, and not what comes out on the way.
      if (s.phase !== "done" && s.guess === null)
        for (const n of `${name} ${text}`.match(/\d+/g) ?? [])
          expect(s.values, `${name} ${text}`).not.toContain(Number(n));
      if (s.phase !== "done") expect(s.tried.length).toBeLessThan(s.ask.is === "start" ? 2 : 3);
    }
  }
  expect([...seen].sort()).toEqual([
    "start ask false",
    "start unsure false",
    "value ask false",
    "value ask true",
    "value done true",
    "value unsure true",
  ]);
});

test("the help tells the whole way, and leaves the riddle on the board to whoever reads it", () => {
  const task = riddle.packs[0]?.items[0] as RiddleTask;
  const game = new Riddle({ task, kept: riddleNothing, keep() {}, random: () => 0.4 });
  const said: string[] = [];
  game.learn();
  for (let i = 0; i < EXAMPLE_STEPS; i++) {
    const { name, text } = riddleWords(game.state);
    said.push(`${name} | ${text}`.replace(/[\u2066\u2069]/g, ""));
    game.turn(1);
  }
  expect(said).toMatchInlineSnapshot(`
    [
      "חידה אחרת, אותה דרך | קודם השורה שיש בה רק תפוחים",
      "כמה שווה תפוח אחד? | שני תפוחים שווים יחד 6",
      "6 : 2 = 3 | תפוח אחד שווה 3",
      "שמים 3 במקום התפוח | כמה חסר עד 11?",
      "11 − 3 = 8 | האגס שווה 8. ככה גם אצלך",
    ]
  `);
  for (let i = 0; i < 3; i++) {
    game.hint();
    const { name, text } = riddleWords(game.state);
    expect(`${name} ${text}`).not.toMatch(/\d/);
  }
});
