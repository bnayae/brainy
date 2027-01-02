import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { lazy, Suspense } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { Stuck, Whole } from "./Stuck";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  location.hash = "";
});

test("a screen whose code doesn't come says so, and isn't left empty", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
  const Gone = lazy(() => Promise.reject(new Error("Failed to fetch dynamically imported module")));
  render(
    <Whole>
      <Suspense>
        <Gone />
      </Suspense>
    </Whole>,
  );
  expect(await screen.findByRole("region", { name: "המקום לא הגיע" })).toBeTruthy();
  expect(warned).toHaveBeenCalled();
});

test("one tries again at the same place, or goes to the square", () => {
  location.hash = "#/game/monster-sea";
  const again = vi.fn();
  render(<Stuck again={again} />);
  fireEvent.click(screen.getByRole("button", { name: "לנסות שוב" }));
  expect(again).toHaveBeenLastCalledWith("#/game/monster-sea");
  fireEvent.click(screen.getByRole("button", { name: "לכיכר" }));
  expect(again).toHaveBeenLastCalledWith("#/");
});

test("without a net nothing has to be pressed: it goes on when the net is back", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  location.hash = "#/place/languages";
  const again = vi.fn();
  render(<Stuck again={again} />);
  expect(screen.getByText(/אין עכשיו אינטרנט/)).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  fireEvent(window, new Event("online"));
  expect(again).toHaveBeenCalledWith("#/place/languages");
});
