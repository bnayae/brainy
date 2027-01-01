import { expect, test } from "vitest";
import { table } from "..";
import { TABLE_TOP, Table, type TablePhase, tableNothing } from "../logic";
import { unread } from "./sums";
import { onTable } from "./table";
import { ONLY_HERE, optionWords, tableWords } from "./table-words";

test("whatever one did at the table, it says what is asked and what one does next, and there is a way on", () => {
  const seen = new Set<TablePhase>();
  for (let level = 0; level <= TABLE_TOP; level++)
    for (let seed = 1; seed <= 14; seed++) {
      let n = seed * 7919 + level;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const any = (most: number) => Math.floor(random() * most);
      const tasks = table.packs[0]?.items ?? [];
      const game = new Table({ tasks, kept: { ...tableNothing, at: level }, keep() {}, random });
      for (let i = 0; i < 150; i++) {
        if (game.state.phase === "done") game.next();
        else game.choose(any(4));
        if (any(9) === 0) game.hint();
        if (any(7) === 0) game.back();
        if (any(30) === 0) game.leave();
        const s = game.state;
        seen.add(s.phase);
        const { name, text } = tableWords(s);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text)).toBe("");
        expect(name.length, name).toBeGreaterThan(3);
        expect(name.length, name).toBeLessThan(42);
        expect(text.length, text).toBeLessThan(54);
        if (s.solved < 3) expect(text, name).not.toBe("");
        for (const o of s.options) expect(optionWords(o)).toMatch(/./);
        if (s.phase !== "done") expect(s.options.some((_, k) => game.open(k))).toBe(true);
        // What is the answer isn't written before it.
        const on = onTable(s);
        if (s.phase === "why" && on.set === "bowl") expect(on.says).toBe(false);
        if (s.task.ask === "unknown" && s.phase !== "done" && on.set === "tubes")
          expect(on.tubes.at(-1)?.metal).toBe("?");
      }
    }
  expect([...seen].sort()).toEqual(["ask", "done", "off", "why"]);
});

test("behind the glass it is said that it belongs only in the game, and nothing tells how much or from where", () => {
  for (const task of table.packs[0]?.items ?? []) {
    if (task.ask !== "foam" && task.ask !== "silver") continue;
    const game = new Table({ tasks: [task], kept: { ...tableNothing, at: task.level }, keep() {} });
    expect(tableWords(game.state).text).toBe(ONLY_HERE);
  }
  const all = JSON.stringify(table.packs);
  expect(all).not.toMatch(/גרם|מ"ל|כפית|מטבח|בית מרקחת/);
});
