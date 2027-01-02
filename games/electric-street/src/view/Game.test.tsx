import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Round } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from a button, as on a phone that can't show the street.
const content = game.packs[0] as ContentPack<Round>;
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  forget();
  vi.unstubAllGlobals();
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const title = (name: string) => screen.findByRole("heading", { name });
const start = (more = {}) => {
  const onFinish = vi.fn();
  render(<Game content={content} look="city" onFinish={onFinish} {...more} />);
  return onFinish;
};

test("it says what is done and why, and the light comes back once the circuit is closed", async () => {
  const onFinish = start();
  await title("מחזירים את האור לרחוב");
  expect(screen.getByText("המעגל פתוח, ולזרם אין דרך שלמה")).toBeTruthy();
  fireEvent.click(button("לסגור את המפסק"));
  await title("החזרת את האור לרחוב");
  expect(screen.getByText("המעגל סגור, ולזרם יש דרך שלמה")).toBeTruthy();
  expect(onFinish).toHaveBeenCalledOnce();
  // One may open it again, to see what happens.
  fireEvent.click(button("לפתוח את המפסק"));
  expect(screen.getByText(/נעצר בכל מקום/)).toBeTruthy();
  fireEvent.click(button("לסגור את המפסק"));
  await title("החזרת את האור לרחוב");
  expect(onFinish).toHaveBeenCalledOnce();
});
test("whoever goes to the map in the middle finds it as it was", async () => {
  const onMap = vi.fn();
  start({ onMap });
  fireEvent.click(button(/מפה/));
  expect(onMap).toHaveBeenCalledWith(expect.objectContaining({ title: "מחזירים את האור לרחוב" }));
  fireEvent.click(button("לסגור את המפסק"));
  await title("החזרת את האור לרחוב");
  cleanup();
  start();
  await title("החזרת את האור לרחוב");
});
