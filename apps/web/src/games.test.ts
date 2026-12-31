import { brokenSkills } from "@brainy/game-sdk";
import quickQuiz from "@brainy/quick-quiz";
import { expect, test } from "vitest";
import { games } from "./games";

test("the skills of all the games stand on each other, and nothing is missing", () => {
  // The times table is taught there, although that game still waits.
  expect(brokenSkills([...games, quickQuiz].flatMap((g) => g.skills))).toEqual([]);
});
