import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Script } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the mine.
const content = game.packs[0] as ContentPack<Script>;
/** A mine with twelve parts of wind, three for each crew, a song of 8, 4 and 2, and the gas in ●●●. */
const seed = 775;
const mine = { seed, level: 0 };
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(seed / 2 ** 31);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  forget();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const title = (name: string | RegExp) => screen.findByRole("heading", { name });
/** What is being shown takes a moment, and then something can be done again. */
const press = async (name: string) => {
  await waitFor(() => expect(button(name).getAttribute("aria-disabled")).not.toBe("true"));
  fireEvent.click(button(name));
};
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);

test("one brings air to those who dig, with a surprise on the way", async () => {
  start();
  // First what it is for, and only then what to do.
  await title("מביאים אוויר לחוצבים");
  expect(screen.getByText(/לא נכנסים לבד/)).toBeTruthy();
  await press("הלאה");
  await press("נוצה");
  await title("הנוצה נפלה ישר");
  await press("הלאה");
  await press("הרחוק");
  await title("שם הוא דווקא יוצא");
  expect(screen.getByText(/נעשה קל ועולה/)).toBeTruthy();
  await press("הלאה");
  await press("לקצרה");
  await title("נכון, בדרך הקצרה");
  await press("הלאה");
  // What only makes it stronger isn't it, and one tries something else.
  await press("עוד אש");
  await screen.findByText(/רובה עדיין בדרך הקצרה/);
  await press("הדלת");
  await title("כל הרוח מגיעה אליהם");
  await press("הלאה");
  await press("4");
  await title("נכון, 4 חוצבים");
  expect(screen.getAllByText("מביאים אוויר לחוצבים")).toBeTruthy();
});

test("down with the canary, who gets tired and sings again, and whoever can lead the wind has a badge", async () => {
  const onFinish = vi.fn();
  start({ onFinish, saved: { ...mine, round: "moved", tried: [] } });
  await press("תתהפך");
  await title("נכון, היא התהפכה");
  expect(screen.queryByText(/תג חדש/)).toBeNull();
  await press("הלאה");
  await press("יורדים");
  await title("240 מטר מתחת לאדמה");
  await press("הלאה");
  await title("מגלים איפה מסתתר הגז");
  await press("הלאה");
  await press("הכלוב");
  await title("8 צלילים");
  await press("הלאה");
  await press("●");
  await screen.findByText(/היא שרה 8 צלילים/);
  await press("●●");
  await title("ליד ●● היא שרה פחות");
  await press("הלאה");
  await press("2");
  await title("נכון, 2");
  await press("הלאה");
  await press("זרעים");
  await screen.findByText(/היא לא רעבה/);
  await press("להתרחק");
  await title("היא שרה שוב");
  await press("הלאה");
  await press("נושמת מהר");
  await title("נכון, היא נושמת מהר");
  await press("הלאה");
  await press("● ו-●●");
  await title("המנהרה נקייה, והיא שרה 8");
  expect(screen.getByText("תג חדש: מוביל הרוח")).toBeTruthy();
  expect(onFinish).toHaveBeenCalledTimes(1);
});

test("help is always there, and doesn't say what the answer is", async () => {
  start({ saved: { ...mine, round: "crews", tried: [] } });
  await waitFor(() => expect(button("4").getAttribute("aria-disabled")).toBe("false"));
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("רמז קטן"));
  expect(screen.getByText(/כמה קבוצות יוצאות/)).toBeTruthy();
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("איך אוויר זז?"));
  fireEvent.click(button("הבא"));
  fireEvent.click(button("לסגור"));
  await waitFor(() => expect(button("4")).toBeTruthy());
});

test("one may begin from any round", async () => {
  start();
  fireEvent.click(button("הגדרות"));
  fireEvent.click(button(/^לימוד/));
  fireEvent.click(button(/^מנקים את המנהרה/));
  await title("אילו דלתות סוגרים?");
});
