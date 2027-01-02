import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Journey } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the vessels.
const content = game.packs[0] as ContentPack<Journey>;
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  forget();
  vi.unstubAllGlobals();
});
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const title = (name: string) => expect(screen.getByRole("heading", { name })).toBeTruthy();
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);

test("the whole way, with one wrong turn, and then another journey", () => {
  const onFinish = vi.fn();
  start({ onFinish });
  title("שוחים עם הדם");
  press("לשחות הלאה");
  title("באיזה צד יש יותר ניצוצות?");
  press(/מעט ניצוצות/);
  title("כאן הסימנים נחלשים");
  press("לשחות הלאה");
  press(/הרבה ניצוצות/);
  press("לשחות הלאה");
  press(/הרבה ניצוצות/);
  title("כלי הדם נעשה צר");
  press("לשחות הלאה");
  press("לשחות הלאה");
  press("להיאחז בדופן");
  press("להידחק החוצה");
  title("מצאתם את הכנופייה");
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, total: 2 }));
  press("למסע חדש");
  title("שוחים עם הדם");
});

test("help, the settings and the map are always there", () => {
  const onMap = vi.fn();
  start({ onMap });
  press("לשחות הלאה");
  press("עזרה");
  press("רמז קטן");
  expect(screen.getByText(/סופרים את הנקודות הזוהרות/)).toBeTruthy();
  press("עזרה");
  press("מה קורה כאן באמת?");
  for (let i = 0; i < 4; i++) press("הבא");
  expect(screen.getByText(/מה פישטנו/)).toBeTruthy();
  press("הבנתי");
  press("הגדרות");
  press(/^לימוד/);
  press(/^ליד הפצע/);
  title("מגיעים אל הפצע");
  press("מפה");
  expect(onMap).toHaveBeenCalledOnce();
});

test("what was reached is given to whoever keeps it", () => {
  const onSave = vi.fn();
  start({ onSave });
  for (const name of ["לשחות הלאה", /הרבה ניצוצות/]) press(name);
  expect(onSave).toHaveBeenLastCalledWith({ journey: expect.any(String), from: "near" });
});

test("at the end one goes back to where one came from, or on another journey", () => {
  const onLeave = vi.fn();
  start({ onLeave });
  const way = [/הרבה ניצוצות/, "לשחות הלאה"];
  press("לשחות הלאה");
  for (const name of [...way, way[0] as RegExp, "לשחות הלאה", "לשחות הלאה"]) press(name);
  press("להיאחז בדופן");
  press("להידחק החוצה");
  expect(screen.getByRole("button", { name: "למסע חדש" })).toBeTruthy();
  press("לחזור להיכל השלדים");
  expect(onLeave.mock.calls.length + document.querySelectorAll(".b-wash").length).toBeGreaterThan(0);
});
