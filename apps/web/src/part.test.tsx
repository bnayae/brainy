import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { usePart } from "./part";

let here: boolean;
let brought: string[];
let settle: { good(): void; bad(): void };
let say: (e: { part: string; share: number }) => void;
beforeEach(() => {
  here = false;
  brought = [];
  vi.stubGlobal("Capacitor", {
    Plugins: {
      Later: {
        here: async () => ({ here }),
        bring: ({ part }: { part: string }) => {
          brought.push(part);
          return new Promise<void>((good, bad) => {
            settle = { good, bad: () => bad(new Error("no net")) };
          });
        },
        addListener: (_: string, on: typeof say) => (say = on),
      },
    },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const open = (wanted: boolean) =>
  renderHook(({ wanted }) => usePart("mouths", wanted), { initialProps: { wanted } });

test("a part that nobody needs yet isn't fetched, and comes once someone is where it is used", async () => {
  const { result, rerender } = open(false);
  await waitFor(() => expect(result.current.here).toBe(false));
  expect(brought).toEqual([]);
  rerender({ wanted: true });
  await waitFor(() => expect(brought).toEqual(["mouths"]));
  act(() => say({ part: "mouths", share: 0.5 }));
  expect(result.current).toEqual({ here: false, share: 0.5 });
  await act(async () => settle.bad());
  expect(result.current).toEqual({ here: false, share: 0, failed: true });
  // There is a net again, so it is asked for once more.
  await act(async () => void dispatchEvent(new Event("online")));
  await waitFor(() => expect(brought).toHaveLength(2));
  await act(async () => settle.good());
  expect(result.current.here).toBe(true);
});

test("what came another time is open from the start", async () => {
  here = true;
  const { result } = open(false);
  await waitFor(() => expect(result.current.here).toBe(true));
  expect(brought).toEqual([]);
});
