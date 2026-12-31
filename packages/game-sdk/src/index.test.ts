import { expect, test } from "vitest";
import { brokenSkills, defineGame, scoreOf, z } from "./index";

const pack = { id: "a", gameId: "demo", title: "א", locale: "he" as const, credit: "brainy", items: [1, 2] };
const game = {
  id: "demo",
  title: "הדגמה",
  summary: "",
  subjects: [],
  skills: [{ id: "counting", name: "סופרים", needs: [] }],
  ages: { from: 5 },
  players: { min: 1, max: 2 },
  item: z.number(),
  packs: [pack],
  load: async () => ({ default: () => null }),
};

test("a valid game is accepted", () => {
  expect(defineGame(game).packs[0]?.items).toEqual([1, 2]);
});

test("content that doesn't fit the template is refused", () => {
  expect(() => defineGame({ ...game, packs: [{ ...pack, items: ["x"] as unknown as number[] }] })).toThrow();
  expect(() => defineGame({ ...game, packs: [{ ...pack, credit: "" }] })).toThrow();
  expect(() => defineGame({ ...game, packs: [{ ...pack, gameId: "other" }] })).toThrow(/belongs to/);
  expect(() => defineGame({ ...game, packs: [pack, pack] })).toThrow(/share an id/);
});

test("the score is 0 to 100", () => {
  expect(scoreOf({ correct: 2, total: 3, durationMs: 1 })).toBe(67);
  expect(scoreOf({ correct: 9, total: 3, durationMs: 1 })).toBe(100);
  expect(scoreOf({ correct: 0, total: 0, durationMs: 1 })).toBe(0);
});

test("a skill needs only what is taught somewhere, and never itself", () => {
  const skill = (id: string, ...needs: string[]) => ({ id, name: id, needs });
  expect(brokenSkills([skill("a"), skill("b", "a"), skill("c", "a", "b")])).toEqual([]);
  expect(brokenSkills([skill("a", "x")])).toEqual(["a needs x, which no game teaches"]);
  expect(brokenSkills([skill("a", "b"), skill("b", "a")])).toEqual(["a needs itself", "b needs itself"]);
});
