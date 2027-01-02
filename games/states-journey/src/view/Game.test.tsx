import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Round } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the valley.
const content = game.packs[0] as ContentPack<Round>;
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
  // As it was written.
  localStorage.setItem("brainy.states.seed", "0");
});
afterEach(() => {
  cleanup();
  forget();
  vi.unstubAllGlobals();
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const title = (name: string | RegExp) => screen.findByRole("heading", { name });
/** What is being shown takes a moment, and then something can be done again. */
const press = async (name: string | RegExp) => {
  await waitFor(() => expect(button(name).getAttribute("aria-disabled")).not.toBe("true"));
  fireEvent.click(button(name));
};
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);

test("first what it is for, and then from a guess to the flood", async () => {
  const onFinish = vi.fn();
  start({ onFinish });
  await title("עושים שיטפון שיפרוץ את החומה");
  expect(screen.getByText(/איך שלג נעשה נחל/)).toBeTruthy();
  await press("הלאה");
  // What it is all for stays over the question, until there is something to say about the answer.
  await screen.findByText("עושים שיטפון שיפרוץ את החומה");
  await press("שיטפון");
  await screen.findByText(/למטה יבש לגמרי/);
  await press("כלום");
  await title("למטה לא קרה כלום");
  await press("הלאה");
  await press("בין הגרגרים");
  await title("המים נשארו בתוך השלג");
  await press("הלאה");
  await title(/כדי לפרוץ את החומה/);
  for (let i = 0; i < 6; i++) fireEvent.click(button(/^עוד אחד|^עוד$/));
  await press(/לתת לשלג 6/);
  await screen.findByText(/לא הגיעו אל ראש החומה/);
  for (let i = 0; i < 3; i++) fireEvent.click(button(/^עוד אחד|^עוד$/));
  await press(/לתת לשלג 9/);
  await title("השלג נמס, והחומה נפרצה");
  expect(screen.getByText(/עשינו שיטפון/)).toBeTruthy();
  await waitFor(() =>
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, total: 3 })),
  );
});

test("a point stops all the rest until it is closed, and never says the number", async () => {
  start({ saved: { round: "wall-heat", heat: 12, first: {} } });
  fireEvent.click(await screen.findByRole("button", { name: "לשמור?" }));
  await title("לשמור?");
  expect(screen.getByText(/סדק קפוא/)).toBeTruthy();
  fireEvent.click(button("לשמור?"));
  await title(/כדי לפרוץ את החומה/);
});

test("help shows another hill, in steps that wait", async () => {
  start({ saved: { round: "wall-heat", heat: 12, first: {} } });
  fireEvent.click(await screen.findByRole("button", { name: "עזרה" }));
  fireEvent.click(button("איך שלג נעשה נחל?"));
  expect(screen.getByText(/כמו בספוג/)).toBeTruthy();
  for (let i = 0; i < 5; i++) fireEvent.click(button("הבא"));
  expect(screen.getByText(/ביחד: 3/)).toBeTruthy();
  fireEvent.click(button("הבנתי"));
  expect(screen.queryByRole("region", { name: "איך שלג נעשה נחל?" })).toBeNull();
});

test("one may begin from any of them", async () => {
  start();
  fireEvent.click(button("הגדרות"));
  fireEvent.click(button(/^לימוד/));
  fireEvent.click(button(/^לפרוץ את החומה/));
  await title(/כדי לפרוץ את החומה/);
});

test("the numbers are others each time, and what is right follows them", async () => {
  for (const [seed, heat] of [
    ["3", 0],
    ["4", 0],
    ["8", 0],
  ]) {
    localStorage.setItem("brainy.states.seed", String(seed));
    start();
    await press("הלאה");
    const holds = Number(
      (await screen.findByRole("heading", { name: /מה יקרה למטה/ })).textContent?.match(/\d+/)?.[0],
    );
    expect(holds).toBeGreaterThan(Number(heat));
    await press("כלום");
    await press("הלאה");
    await press("בין הגרגרים");
    await press("הלאה");
    await title(/כדי לפרוץ את החומה/);
    const keep = Number(screen.getByText(/שומרים/).textContent?.match(/\d+/)?.[0]);
    for (let i = 0; i < 12 - keep; i++) fireEvent.click(button(/^עוד אחד|^עוד$/));
    await press(new RegExp(`לתת לשלג ${12 - keep}`));
    await title("השלג נמס, והחומה נפרצה");
    cleanup();
    forget();
  }
});
