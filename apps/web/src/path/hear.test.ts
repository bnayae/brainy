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

/** The app as it opens on a device that remembers only this. */
async function opened(kept: Record<string, unknown>) {
  vi.resetModules();
  localStorage.clear();
  for (const [name, value] of Object.entries(kept))
    localStorage.setItem(`brainy.keep.${name}`, JSON.stringify(value));
  const { listeners: all } = await import("../count/tell");
  const { glad: now } = await import("./hear");
  const tells = (what: Parameters<typeof say>[0], at?: string) => {
    for (const to of all) to(what, at);
  };
  return { tells, now };
}
test("the first exercise on a new device isn't something from before the lanterns", async () => {
  const { tells, now } = await opened({});
  tells("in", "countries");
  // The street goes up a level at once, and only then the lanterns are brought.
  localStorage.setItem("brainy.keep.lands-grow", JSON.stringify({ at: 0, beside: { sizes: { at: 1 } } }));
  tells("right", "sizes-larger-peru-israel-1");
  await vi.waitFor(() => expect(now.now()).toBeDefined());
  const { lit } = await import("./path");
  expect(lit()).toEqual([]);
  tells("right", "sizes-larger-norway-greece-2");
  expect(lit()).toEqual([{ skill: "sizes-larger", day: expect.any(Number), hinted: false }]);
  expect(now.now()?.lit).toEqual(["sizes-larger"]);
});
test("whoever played before there were lanterns still finds theirs, and the new one beside them", async () => {
  const { tells, now } = await opened({ "times-house": { at: 1 } });
  tells("in", "countries");
  localStorage.setItem("brainy.keep.times-house", JSON.stringify({ at: 4 }));
  tells("right", "sizes-larger-peru-israel-1");
  await vi.waitFor(() => expect(now.now()).toBeDefined());
  const { lit } = await import("./path");
  expect(lit()).toEqual([{ skill: "times-table", day: null, hinted: false }]);
});
