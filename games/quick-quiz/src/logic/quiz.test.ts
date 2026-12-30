import { expect, test } from "vitest";
import { answered, newQuiz, next, pick, stateOf, wordOf } from ".";

const items = [
  { ask: "ראשונה", options: ["כן", "לא"], answer: 0 },
  { ask: "שנייה", options: ["כן", "לא"], answer: 0 },
];

test("the first answer counts, and the end knows how many were right", () => {
  let q = newQuiz(items);
  expect([answered(q), stateOf(q, 0), wordOf(q)]).toEqual([0, undefined, null]);
  expect(next(q)).toBe(q);
  q = pick(pick(q, 0), 1);
  expect([q.picked, answered(q), wordOf(q)]).toEqual([0, 1, { text: "נכון!" }]);
  q = pick(next(q), 1);
  expect([stateOf(q, 0), stateOf(q, 1)]).toEqual(["right", "wrong"]);
  expect(wordOf(q)?.answer).toBe("כן");
  expect(next(q)).toMatchObject({ over: true, correct: 1 });
});
