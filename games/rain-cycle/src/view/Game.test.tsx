import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Round } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the bay.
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
/** What is being shown takes a moment, and then something can be done again. */
const press = async (name: string) => {
  await waitFor(() => expect(button(name).getAttribute("aria-disabled")).not.toBe("true"));
  fireEvent.click(button(name));
};
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);

test("from a dry field to all the ways of the water, and only then it is finished", async () => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  start({ onFinish, onMoment });
  expect(screen.getByRole("heading", { name: "להביא גשם לשדה" })).toBeTruthy();
  await press("לשלוח רוח");
  expect(screen.getByText(/הזיזה רק את העשב/)).toBeTruthy();
  await press("לחמם את הים");
  await press("להרים את האוויר");
  await press("לשלוח רוח");
  await screen.findByRole("heading", { name: "ירד גשם לשדה" });
  fireEvent.click(button("הלאה"));
  await press("קור");
  expect(screen.getByRole("heading", { name: "לא הפעם" })).toBeTruthy();
  await press("רוח");
  await screen.findByRole("heading", { name: "הרוח הביאה את הגשם" });
  fireEvent.click(button("הלאה"));
  for (const way of ["לצמח", "לנחל", "לאדמה"]) await press(way);
  await screen.findByRole("heading", { name: "מצאתם את כל הדרכים" });
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, total: 2 }));
  expect(onMoment.mock.calls.flat()).toEqual(["bring", "missing", "where"]);
  fireEvent.click(button("מהתחלה"));
  expect(screen.getByRole("heading", { name: "להביא גשם לשדה" })).toBeTruthy();
});

test("help is always there: a hint about what is missing, and the steps, which wait", async () => {
  start();
  await waitFor(() => expect(button("לחמם את הים").getAttribute("aria-disabled")).toBe("false"));
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("רמז קטן"));
  expect(screen.getByText("ענן עשוי ממים. מאיפה הם יעלו?")).toBeTruthy();
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("איך נוצר גשם?"));
  expect(screen.getByText(/השמש מחממת את הים/)).toBeTruthy();
  for (let i = 0; i < 3; i++) fireEvent.click(button("הבא"));
  fireEvent.click(button("הבנתי"));
  expect(screen.queryByRole("region", { name: "איך נוצר גשם?" })).toBeNull();
});

test("what was reached is given to whoever keeps it, and one may begin from any round", async () => {
  const onSave = vi.fn();
  start({ onSave });
  await press("לחמם את הים");
  await waitFor(() =>
    expect(onSave).toHaveBeenLastCalledWith({
      round: "bring",
      air: { vapour: true, cloud: false },
      found: [],
    }),
  );
  fireEvent.click(button("הגדרות"));
  fireEvent.click(button(/^לימוד/));
  fireEvent.click(button(/^לאן הטיפה ממשיכה/));
  expect(screen.getByRole("heading", { name: "הטיפה נפלה בשדה." })).toBeTruthy();
});
