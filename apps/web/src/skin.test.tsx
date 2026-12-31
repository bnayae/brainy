import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useSkin } from "./skin";

let here: boolean;
let settle: { good(): void; bad(): void };
/** It is asked for once, as long as the app is open. */
let say: (e: { part: string; share: number }) => void;
let brought: number;

beforeEach(() => {
  localStorage.clear();
  here = false;
  brought = 0;
  vi.stubGlobal("Capacitor", {
    Plugins: {
      Later: {
        here: async () => ({ here }),
        bring: () => {
          brought++;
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

test("the game goes on as it looks until the other look is here", async () => {
  const { result } = renderHook(useSkin);
  expect(result.current[0]?.id).toBe("city");
  await act(async () => void result.current[1]("sketch"));
  await waitFor(() => expect(result.current[2]).toEqual({ id: "sketch", share: 0 }));
  act(() => say({ part: "sketch", share: 0.5 }));
  expect(result.current[2]?.share).toBe(0.5);
  expect(result.current[0]?.id).toBe("city");
  await act(async () => settle.good());
  expect(result.current[0]?.id).toBe("sketch");
  expect(result.current[2]).toBeUndefined();
});

test("without a net it says so, and choosing again tries again", async () => {
  const { result } = renderHook(useSkin);
  await act(async () => void result.current[1]("sketch"));
  await waitFor(() => expect(brought).toBe(1));
  await act(async () => settle.bad());
  expect(result.current[2]?.failed).toBe(true);
  expect(result.current[0]?.id).toBe("city");
  await act(async () => void result.current[1]("sketch"));
  await waitFor(() => expect(brought).toBe(2));
  expect(result.current[2]?.failed).toBeUndefined();
  await act(async () => settle.good());
  expect(result.current[0]?.id).toBe("sketch");
});

test("whoever changes their mind isn't moved when it comes", async () => {
  const { result } = renderHook(useSkin);
  await act(async () => void result.current[1]("sketch"));
  await waitFor(() => expect(brought).toBe(1));
  await act(async () => void result.current[1]("city"));
  await waitFor(() => expect(result.current[2]).toBeUndefined());
  await act(async () => settle.good());
  expect(result.current[0]?.id).toBe("city");
});

test("the look of the last time opens at once when it is here, and comes when it isn't", async () => {
  localStorage.setItem("brainy.skin", "sketch");
  here = true;
  const { result } = renderHook(useSkin);
  expect(result.current[0]).toBeUndefined();
  await waitFor(() => expect(result.current[0]?.id).toBe("sketch"));
  expect(brought).toBe(0);
});

test("in a browser every look is a request away", () => {
  vi.stubGlobal("Capacitor", undefined);
  localStorage.setItem("brainy.skin", "sketch");
  const { result } = renderHook(useSkin);
  expect(result.current[0]?.id).toBe("sketch");
});
