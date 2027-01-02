import { expect, test } from "vitest";
import { lands } from "..";
import { enough, LATS, Lands, landsNothing } from "../logic";
import { landsWords, underOf } from "./lands-words";
import { unread } from "./sums";

test("whatever one did in the lands, it says what is asked and what one does next", () => {
  const seen = new Set<string>();
  // The same is said many times over, and each is looked at once. `asks`: something has to be said to do next.
  const said = new Map<string, [name: string, text: string, asks: boolean]>();
  for (let level = 0; level <= 4; level++)
    for (let seed = 1; seed <= 24; seed++) {
      let n = seed * 7919 + level;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const any = (most: number) => Math.floor(random() * most);
      const tasks = lands.packs[0]?.items ?? [];
      const game = new Lands({ tasks, kept: { ...landsNothing, at: level }, keep() {}, random });
      for (let i = 0; i < 120; i++) {
        if (game.state.phase === "done") game.next();
        else if (enough(game.state) && any(2)) game.ask();
        else if (game.state.ask.is === "look" || game.state.ask.is === "beam") game.visit(any(7));
        else game.choose(any(game.state.ask.of.length));
        if (any(7) === 0) game.hint();
        if (any(30) === 0) game.leave();
        const s = game.state;
        seen.add(`${s.ask.is} ${s.phase}`);
        const at = s.ask.is === "beam" ? 30 : (LATS[any(7)] ?? 0);
        for (const [far, stop] of [
          [null, null],
          [null, at],
          ["הולכים אל ההר", null],
        ] as const) {
          const { name, text } = landsWords(s, far, false, stop);
          const asks = Boolean(far) || s.solved < 3 || s.phase !== "ask";
          said.set(`${name}\n${text}\n${asks}`, [name, text, asks]);
        }
        s.ask.of.forEach((_, k) => void expect(underOf(s.ask, k)).not.toMatch(/undefined/));
        if (s.phase !== "done") expect(s.tried.length).toBeLessThan(s.ask.of.length);
      }
    }
  for (const [name, text, asks] of said.values()) {
    expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
    expect(unread(name) + unread(text)).toBe("");
    expect(name.length).toBeGreaterThan(2);
    // Both lines fit a narrow phone.
    expect(name.length, name).toBeLessThan(36);
    expect(text.length, text).toBeLessThan(48);
    if (asks) expect(text, name).not.toBe("");
  }
  expect(seen.size).toBeGreaterThan(24);
});

test("what was said of a place isn't said any more on the next one", () => {
  const tasks = (lands.packs[0]?.items ?? []).filter((t) => t.ask === "plant" && t.plant === "fir");
  const game = new Lands({ tasks, kept: { ...landsNothing, lately: ["another"] }, keep() {} });
  const asked = landsWords(game.state, null).name;
  // A fir at the equator.
  game.choose(0);
  expect(landsWords(game.state, null).name).not.toBe(asked);
  expect(landsWords(game.state, null, true).name).toBe(asked);
});
