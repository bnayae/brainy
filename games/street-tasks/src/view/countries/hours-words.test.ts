import { expect, test } from "vitest";
import { hours, made } from "../../logic";
import { chance } from "../../logic/made/seeds";
import { unread } from "../sums";
import { teaches } from "../teaches";
import { geoHours } from "./hours-street";
import { degOf, lineOf, shown, words } from "./hours-words";

const tasks = [...geoHours.packs.flatMap((p) => p.items), ...made.hours(chance(3))];

test("a line says to which side it is, also when the map goes on past its end", () => {
  expect([0, 90, -75, 180, 210, -165].map(lineOf)).toEqual([
    "0°",
    "90° מזרח",
    "75° מערב",
    "180°",
    "150° מערב",
    "165° מערב",
  ]);
  expect(degOf(-90)).toEqual(["90°", "מערב"]);
});
test("whatever one did at the map, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  // The same is said many times over, and each is looked at once: this took close to the five seconds that a test has.
  const said = new Map<string, [name: string, text: string]>();
  for (const task of tasks)
    for (let seed = 1; seed < 5; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const game = new hours.Hours({
        tasks: [task],
        kept: { ...hours.keptOf(null), at: task.level },
        keep() {},
        random,
      });
      for (let i = 0; i < 14 && game.state.solved < 1; i++) {
        const any = Math.floor(random() * 3);
        if (game.open) game.choose(any);
        else game.explain(any);
        if (random() < 0.4) game.hint();
        for (const here of [-1, 0, 1, 2]) {
          const { name, text } = words(game.state, here);
          said.set(`${name}\n${text}`, [name, text]);
        }
        seen.add(`${task.ask} ${game.state.phase}`);
      }
    }
  for (const [name, text] of said.values()) {
    expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
    expect(unread(name) + unread(text)).toBe("");
    expect(name.length, name).toBeLessThan(36);
    expect(text.length, text).toBeLessThan(60);
    expect(text, name).not.toBe("");
  }
  expect(seen.size).toBeGreaterThan(9);
});

test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(
    tasks,
    (kept, random) => {
      const game = new hours.Hours({ tasks, kept, keep() {}, random });
      return { game, words: () => words(game.state, -1), example: shown };
    },
    [15],
  );
});
