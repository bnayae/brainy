import { expect, test } from "vitest";
import { onward } from "./onward";
import type { Station } from "./station";

type State = { task: { level: number }; phase: string; missed: boolean; shows: unknown };
const made = (id: string, state: State) => ({ id, title: id, game: { state } }) as unknown as Station;
const begin = (passed = false, missed = false) => {
  const state: State = { task: { level: 3 }, phase: "find", missed, shows: null };
  const second = made("second", { ...state, task: { level: 0 } });
  let passes = 0;
  const at = onward(made("first", state), second, { top: 3, passed, pass: () => passes++ });
  return { at, state, second, passes: () => passes };
};

test("whoever solved what is hardest goes on to the second one, and not before the next task", () => {
  const { at, state, second, passes } = begin();
  state.phase = "done";
  expect(at.game).not.toBe(second.game);
  state.phase = "find";
  expect(at.game).toBe(second.game);
  expect(at.id).toBe("first");
  expect(at.game).toBe(second.game);
  expect(passes()).toBe(1);
});
test("with a mistake, or on an easier level, one stays", () => {
  for (const change of [{ missed: true }, { task: { level: 2 } }, { shows: {} }]) {
    const { at, state, second, passes } = begin();
    Object.assign(state, change, { phase: "done" });
    expect(at.game).not.toBe(second.game);
    state.phase = "find";
    expect(at.game).not.toBe(second.game);
    expect(passes()).toBe(0);
  }
});
test("whoever was there before is there at once", () => {
  const { at, second, passes } = begin(true);
  expect(at.game).toBe(second.game);
  expect(passes()).toBe(0);
});
