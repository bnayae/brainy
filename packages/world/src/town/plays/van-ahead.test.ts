import { afterEach, expect, test, vi } from "vitest";
import { vansHere } from "./van-ahead";

/** The side of the Android app, with a part that isn't here yet and comes as `bring` says. */
const phone = (bring: () => Promise<void>, here = false) =>
  vi.stubGlobal("window", {
    Capacitor: { Plugins: { Later: { here: async () => ({ here }), bring, addListener() {} } } },
  });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("in a browser, and where they came already, nobody waits for the vans", async () => {
  expect(await vansHere()).toBe(true);
  phone(() => Promise.reject(new Error("asked for nothing")), true);
  expect(await vansHere()).toBe(true);
});
test("whoever is there before them gets them with the street", async () => {
  phone(async () => {});
  expect(await vansHere()).toBe(true);
});
test("without a net the street opens without them", async () => {
  phone(() => Promise.reject(new Error("no net")));
  expect(await vansHere()).toBe(false);
});
test("nobody waits long for them", async () => {
  vi.useFakeTimers();
  phone(() => new Promise(() => {}));
  const here = vansHere();
  await vi.advanceTimersByTimeAsync(8100);
  expect(await here).toBe(false);
});
