// @vitest-environment node
import { cardProblems } from "@brainy/game-sdk";
import { expect, test } from "vitest";
import { sets } from "../cards";
import { cardBy, codeOf, LONG, printOf, written } from "./codes";
import thanks from "./thanks";

const code = "TRYTRYTRYTRY";

test("the right code opens its card, and any other one opens nothing", async () => {
  const all = { "thanks/jump": [await printOf("thanks/jump", code)] };
  expect(await cardBy(code, all)).toBe("thanks/jump");
  expect(await cardBy("TRYTRYTRYTR2", all)).toBeUndefined();
  expect(await cardBy("TRY", all)).toBeUndefined();
  // The one of the test isn't one of those that were given.
  expect(await cardBy(code)).toBeUndefined();
});

test("a code is read however it was typed", () => {
  expect(codeOf(" try4-try4 try4 ")).toBe("TRY4TRY4TRY4");
  expect(codeOf("try4try4try4more")).toHaveLength(LONG);
  expect(written("TRY4TRY4TR")).toBe("TRY4-TRY4-TR");
  expect(written("")).toBe("");
});

test("all the cards stand in one sky, and none stands on another", async () => {
  const all = (await Promise.all(Object.values(sets).map((s) => s()))).flatMap((m) => m.default.cards);
  for (const [way, wide, high] of [
    ["tall", 332, 560],
    ["wide", 720, 190],
  ] as const)
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) {
        const far = Math.hypot(
          ((a[way][0] - b[way][0]) * wide) / 100,
          ((a[way][1] - b[way][1]) * high) / 100,
        );
        expect(far, `${a.id} ${b.id}, ${way}`).toBeGreaterThan(84);
      }
});

test("the cards of thanks are whole", () => {
  expect(cardProblems(thanks)).toEqual([]);
  for (const c of thanks.cards) expect(c.thanks && c.back).toBeTruthy();
});
