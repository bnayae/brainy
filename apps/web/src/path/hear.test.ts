import { expect, test, vi } from "vitest";
import { listeners } from "../count/tell";
import { glad, placeNow } from "./hear";

const say = (what: Parameters<Parameters<typeof listeners.add>[0]>[0], at?: string) => {
  for (const to of listeners) to(what, at);
};
test("what went well is kept until one goes to another place", async () => {
  say("in", "harbour");
  expect(placeNow()).toBe("harbour");
  expect(glad.now()).toBeUndefined();
  const told = vi.fn();
  const stop = glad.on(told);
  say("in", "garden");
  expect(told).toHaveBeenCalledOnce();
  stop();
  say("in", "harbour");
  expect(told).toHaveBeenCalledOnce();
  say("in", "times");
  say("right", "apples-take-8-3");
  await vi.waitFor(() => expect(glad.now()).toMatchObject({ place: "times", at: "apples-take-8-3" }));
  say("in", "harbour");
  expect(glad.now()).toBeUndefined();
});
