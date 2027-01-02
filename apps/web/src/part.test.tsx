import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { together, usePart } from "./part";

vi.mock("@brainy/world/ahead", () => ({ quiet: async () => {} }));

let here: string[];
let brought: string[];
let settle: { good(): void; bad(): void };

beforeEach(() => {
  here = [];
  brought = [];
  vi.stubGlobal("Capacitor", {
    Plugins: {
      Later: {
        here: async ({ part }: { part: string }) => ({ here: here.includes(part) }),
        bring: ({ part }: { part: string }) => {
          brought.push(part);
          return new Promise<void>((good, bad) => {
            settle = { good, bad: () => bad(new Error("no net")) };
          });
        },
        addListener: () => {},
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const come = (near?: boolean) => renderHook(({ near }) => usePart("body", near), { initialProps: { near } });

test("what everybody gets comes at once, and the rest only once somebody is near", async () => {
  const all = come();
  await waitFor(() => expect(brought).toEqual(["body"]));
  await act(async () => settle.good());
  expect(all.result.current).toEqual({ here: true, share: 1 });
  all.unmount();

  brought = [];
  const { result, rerender } = come(false);
  await waitFor(() => expect(result.current.here).toBe(false));
  expect(brought).toEqual([]);
  rerender({ near: true });
  await waitFor(() => expect(brought).toEqual(["body"]));
  await act(async () => settle.good());
});

test("it goes on coming when one walks away", async () => {
  const { result, rerender } = come(true);
  await waitFor(() => expect(brought).toEqual(["body"]));
  rerender({ near: false });
  await act(async () => settle.good());
  expect(result.current).toEqual({ here: true, share: 1 });
});

test("without a net it says so, and is asked for again with one, or when one comes near again", async () => {
  const { result, rerender } = come(true);
  await waitFor(() => expect(brought).toHaveLength(1));
  await act(async () => settle.bad());
  expect(result.current).toEqual({ here: false, share: 0, failed: true });
  act(() => void dispatchEvent(new Event("online")));
  await waitFor(() => expect(brought).toHaveLength(2));
  await act(async () => settle.bad());
  rerender({ near: false });
  rerender({ near: true });
  await waitFor(() => expect(brought).toHaveLength(3));
  await act(async () => settle.good());
  expect(result.current).toEqual({ here: true, share: 1 });
});

test("what is on the device already isn't brought", async () => {
  here = ["body"];
  const { result } = come(true);
  expect(result.current.here).toBeUndefined();
  await waitFor(() => expect(result.current.here).toBe(true));
  expect(brought).toEqual([]);
});

test("two parts that are of use only together are here when both are", () => {
  const here = { here: true, share: 0 };
  expect(together(here, { here: undefined, share: 0 }).here).toBeUndefined();
  expect(together(here, { here: false, share: 0.5 })).toEqual({ here: false, share: 0.75 });
  expect(together(here, { here: false, share: 0, failed: true }).failed).toBe(true);
  expect(together(here, { here: true, share: 1 })).toEqual({ here: true, share: 1 });
});
