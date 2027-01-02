import { type ContentPack, Lately } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import { answerOf, type Item } from "../logic/item";
import { newRound, type Stage } from "../logic/round";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so these rounds are played on paper, as on a phone that can't show the street.
const content = game.packs[0] as ContentPack<Item>;
beforeEach(() => {
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  forget();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const start = (stage: Stage) => {
  const onFinish = vi.fn();
  const onLeave = vi.fn();
  render(<Game content={content} look="city" onFinish={onFinish} onLeave={onLeave} />);
  // It opens in a practice. Everything else is in the settings.
  if (stage === "test") {
    press("הגדרות");
    press(/^לימוד/);
    press(/^מבחן/);
  }
  return { onFinish, onLeave, tasks: newRound(stage, new Lately(undefined, 0)).items };
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const card = (i: number) => press(new RegExp(`^${i + 1}`));
const others = (t: Item) => [0, 1, 2].filter((i) => i !== answerOf(t)) as [number, number];

test("another place is one press away on paper too, and the round waits until one comes back", async () => {
  const go = vi.fn();
  const ways = [{ id: "stage", title: "הבמה", summary: "ממלאים רצפה באור", go }];
  const play = (from?: string) =>
    render(<Game content={content} look="city" onFinish={vi.fn()} ways={ways} from={from} />);
  play();
  const first = newRound("practice", new Lately(undefined, 0)).items[0] as Item;
  card(answerOf(first));
  await screen.findByText(/^נכון!/);
  press("אל הבמה");
  expect(go).toHaveBeenCalledOnce();
  cleanup();
  play("stage");
  // What was told closed by itself, and the next question waits.
  expect(screen.queryByText(/^נכון!/)).toBeNull();
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
  // Who leaves after the last one comes back to a new round.
  for (const [i, t] of newRound("practice", new Lately(undefined, 0)).items.entries()) {
    if (!i) continue;
    card(answerOf(t));
    await screen.findByText(/^נכון!/);
    press(i === 4 ? "לסיכום" : "למשימה הבאה");
  }
  for (const b of screen.getAllByRole("button", { name: "אל הבמה" }).slice(-1)) fireEvent.click(b);
  expect(go).toHaveBeenCalledTimes(2);
  cleanup();
  play("stage");
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
});

test("practice: a hint, a miss, a second miss and solving together, and no score", async () => {
  const { onFinish, onLeave, tasks } = start("practice");
  const first = tasks[0] as Item;
  press("עזרה");
  press("רמז קטן");
  expect(screen.getByText(/מסתכלים רק על הזווית המסומנת/)).toBeTruthy();
  card(others(first)[0]);
  await screen.findByText(/לא הפעם/);
  press("לנסות שוב");
  card(others(first)[1]);
  await screen.findByRole("button", { name: "פותרים יחד דומה" });
  press("פותרים יחד דומה");
  for (const name of ["א", "ב", "ג"]) if (screen.queryByRole("button", { name })) press(name);
  for (const name of ["מתאימה בדיוק", "קטנה מהפינה", "גדולה מהפינה"])
    if (screen.queryByRole("button", { name })) press(name);
  press("בחזרה למשימה");
  for (const [i, t] of tasks.entries()) {
    card(answerOf(t));
    await screen.findByText(/^נכון!/);
    press(i === 4 ? "לסיכום" : "למשימה הבאה");
  }
  expect(screen.getByText(/4 מהם זוהו כבר בניסיון הראשון/)).toBeTruthy();
  expect(onFinish).not.toHaveBeenCalled();
  press(/חזרה/);
  expect(onLeave).toHaveBeenCalledOnce();
});

test("test: no hint, no word about an answer until the end, and then the score and what to repeat", async () => {
  const { onFinish, tasks } = start("test");
  for (const [i, t] of tasks.entries()) {
    await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(`${i}`));
    expect(screen.queryByRole("button", { name: /רמז/ })).toBeNull();
    card(i === 1 ? others(t)[0] : answerOf(t));
    await screen.findByText("התשובה נשמרה");
    expect(screen.queryByText(/נכון|לא הפעם/)).toBeNull();
  }
  await screen.findByRole("heading", { name: "4 מתוך 5 במבחן" });
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 4, total: 5 }));
  expect(screen.getByText(/הנושא נלמד/)).toBeTruthy();
  expect(screen.getByText(/^התשובה: /)).toBeTruthy();
  expect(screen.getByRole("heading", { name: "ככה מבדילים ביניהם" })).toBeTruthy();
}, 20_000);

test("the steps of how to tell the kinds apart wait for the player, and lead back to the same task", async () => {
  const { tasks } = start("practice");
  press("עזרה");
  press("איך מזהים?");
  expect(screen.getByRole("img", { name: "צעד 1 מתוך 5" })).toBeTruthy();
  for (let i = 0; i < 4; i++) press("הבא");
  press("הקודם");
  fireEvent.keyDown(window, { key: "ArrowLeft" });
  press("עכשיו תורי");
  card(answerOf(tasks[0] as Item));
  await screen.findByText(/^נכון!/);
});
