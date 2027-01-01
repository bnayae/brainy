import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Round } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the orchard.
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
const title = (name: string | RegExp) => screen.findByRole("heading", { name });
/** What is being shown takes a moment, and then something can be done again. */
const press = async (name: string) => {
  await waitFor(() => expect(button(name).getAttribute("aria-disabled")).not.toBe("true"));
  fireEvent.click(button(name));
};
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);

test("from the apple to the moon, also through a surprise and a wrong guess", async () => {
  const onFinish = vi.fn();
  start({ onFinish });
  await title("למה הירח לא נופל?");
  await press("הלאה");
  await press("כאן");
  await title("ככה מספרים על ניוטון");
  expect(screen.getByText(/זו אגדה/)).toBeTruthy();
  await press("הלאה");
  await press("הברזל");
  await title("הפתעה: הם נחתו יחד");
  await press("הלאה");
  await press("יחד");
  await title("נכון, שוב יחד");
  await press("הלאה");
  await press("5");
  await screen.findByText(/עם 5 הוא ייפול/);
  await press("7");
  await title("נכון, עוד 7");
  await press("הלאה");
  // One opens a point at the side and closes it, and then one guesses.
  fireEvent.click(await screen.findByRole("button", { name: "משקל" }));
  await title("מי כבד יותר?");
  fireEvent.click(button("משקל"));
  await press("המטבע");
  await title("הפתעה: הכבד צף, והקל שקע");
  await press("הלאה");
  await press("שוקע");
  await title("הפתעה: הקרח צף");
  await press("הלאה");
  await press("12");
  await screen.findByText(/מהר מדי/);
  await press("8");
  await title("הוא נופל, ומפספס את הארץ");
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 0, total: 5 }));
  await press("מהתחלה");
  await title("למה הירח לא נופל?");
});

test("help is always there: a small hint, and the steps, which say that there is no air here", async () => {
  start({ saved: { round: "next", tried: [] } });
  await waitFor(() => expect(button("7").getAttribute("aria-disabled")).toBe("false"));
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("רמז קטן"));
  expect(screen.getByText(/בכמה 3 גדול/)).toBeTruthy();
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("איך דברים נופלים?"));
  expect(screen.getByText(/כוח המשיכה/)).toBeTruthy();
  for (let i = 0; i < 5; i++) fireEvent.click(button("הבא"));
  expect(screen.getByText(/לא בגודל האמיתי/)).toBeTruthy();
  fireEvent.click(button("הבנתי"));
  expect(screen.queryByRole("region", { name: "איך דברים נופלים?" })).toBeNull();
});

test("one may begin from any round", async () => {
  start();
  fireEvent.click(button("הגדרות"));
  fireEvent.click(button(/^לימוד/));
  fireEvent.click(button(/^להקיף את הארץ/));
  await title("כמה מהר לזרוק כדי להקיף?");
});
