import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("../../ahead", () => ({ quiet: () => Promise.resolve() }));
type Paintings = typeof import("./paintings").Paintings;
let Paintings: Paintings;
const calls = { here: [] as string[], good: [] as (() => void)[], bad: [] as (() => void)[] };
const phone = (here: boolean) =>
  Object.assign(window, {
    Capacitor: {
      Plugins: {
        Later: {
          here: async ({ part }: { part: string }) => {
            calls.here.push(part);
            return { here };
          },
          bring: () =>
            new Promise<void>((good, bad) => {
              calls.good.push(good);
              calls.bad.push(() => bad(new Error("no net")));
            }),
          addListener: () => {},
        },
      },
    },
  });
const soon = () => new Promise((done) => setTimeout(done, 5));
let street: AbortController;

beforeEach(async () => {
  vi.resetModules();
  ({ Paintings } = await import("./paintings"));
  calls.here = [];
  calls.good = [];
  calls.bad = [];
  street = new AbortController();
});
afterEach(() => {
  street.abort();
  Reflect.deleteProperty(window, "Capacitor");
});

test("in a browser every country is a request away", () => {
  const come = vi.fn();
  expect(new Paintings(street.signal, come).state).toBe("here");
  expect(come).not.toHaveBeenCalled();
});

test("on a phone they are on their way, and the street is told when they are here", async () => {
  phone(false);
  const come = vi.fn();
  const it = new Paintings(street.signal, come);
  await soon();
  expect(calls.here).toEqual(["countries"]);
  expect(it.state).toBe("coming");
  calls.good[0]?.();
  await soon();
  expect(it.state).toBe("here");
  expect(come).toHaveBeenCalledOnce();
});

test("without a net they stay away, and come when there is one again or when someone wants a country", async () => {
  phone(false);
  const come = vi.fn();
  const it = new Paintings(street.signal, come);
  await soon();
  calls.bad[0]?.();
  await soon();
  expect(it.state).toBe("away");
  it.again();
  await soon();
  expect(it.state).toBe("coming");
  calls.bad[1]?.();
  await soon();
  dispatchEvent(new Event("online"));
  await soon();
  calls.good[2]?.();
  await soon();
  expect(it.state).toBe("here");
  expect(come).toHaveBeenCalledOnce();
});

test("what came once is on the phone, and nobody asks the net for it", async () => {
  phone(true);
  const come = vi.fn();
  const it = new Paintings(street.signal, come);
  await soon();
  expect(it.state).toBe("here");
  expect(calls.good).toEqual([]);
});

test("whoever left the street isn't told any more", async () => {
  phone(false);
  const come = vi.fn();
  new Paintings(street.signal, come);
  await soon();
  street.abort();
  calls.good[0]?.();
  await soon();
  expect(come).not.toHaveBeenCalled();
});
