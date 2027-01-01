import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { he } from "./words";

const open = async () => {
  const { today } = await import("./count");
  const { Played } = await import("./Played");
  render(<Played />);
  return today();
};
const keep = (lines: unknown[]) => localStorage.setItem("brainy.visits", JSON.stringify(lines));
const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000);
beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(cleanup);

it("says in one sentence that there is nothing yet, and then there is nothing to delete", async () => {
  await open();
  expect(screen.getByText(he.none)).toBeTruthy();
  expect(screen.getByText(he.stays)).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("shows each place with its time, and a word beside the circles", async () => {
  keep([
    [day - 2, "fractions", 600, 0],
    [day, "fractions", 1440, 0],
    [day, "fractions", 5, 1],
    [day, "roofs", 70, 2],
    [day, "a-place-of-an-older-version", 70, 2],
  ]);
  await open();
  expect(screen.getByText(he.most("אזור השברים"))).toBeTruthy();
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
    "אזור השברים",
    "רחוב הגגות",
  ]);
  expect(screen.getByText("34 דקות")).toBeTruthy();
  expect(screen.getByText("דקה")).toBeTruthy();
  const over = screen.getByRole("img", { name: "2 ביקורים" });
  expect(over.querySelectorAll("svg")).toHaveLength(2);
  expect(over.parentElement?.textContent).toBe(he.ends.over);
  expect(screen.getByText(he.ends.hard)).toBeTruthy();
  expect(screen.getByText(he.ends.peek)).toBeTruthy();
});

it("deletes everything after one question, and only then", async () => {
  keep([[day, "roofs", 70, 0]]);
  await open();
  fireEvent.click(screen.getByRole("button", { name: he.drop }));
  fireEvent.click(screen.getByRole("button", { name: he.no }));
  expect(screen.getByText("רחוב הגגות")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: he.drop }));
  fireEvent.click(screen.getByRole("button", { name: he.yes }));
  expect(screen.getByText(he.none)).toBeTruthy();
  expect(localStorage.getItem("brainy.visits")).toBeNull();
});
