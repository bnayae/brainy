import type { ContentPack } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Round } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played on the map, as on a phone that can't show the sea.
const content = game.packs[0] as ContentPack<Round>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  forget();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const goes = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
const title = (name: string | RegExp) => screen.queryByRole("heading", { name });
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);
const rope = (name: RegExp) => screen.getByRole("slider", { name });
const held = (name: RegExp) => Number(rope(name).getAttribute("aria-valuenow"));
/** Holds a rope at so many parts of a hundred, with the keys. */
const hold = (name: RegExp, at: number) => {
  for (let i = 0; i < 40 && Math.abs(held(name) - at) > 2; i++)
    fireEvent.keyDown(rope(name), { key: held(name) < at ? "ArrowUp" : "ArrowDown" });
};
const [jib, main] = [/יד שמאל/, /יד ימין/];

test("one guesses, sees how far each one comes, and sails to the buoy with both hands", async () => {
  const onSave = vi.fn();
  const onMoment = vi.fn();
  start({ onSave, onMoment });
  expect(title("הרוח מאחור")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "להפליג לבד" })).toBeNull();
  press("מתוחים");
  await goes(5);
  press("פתוחים");
  await goes(5);
  const far = (name: RegExp) => Number(/(\d+) מטר/.exec(button(name).getAttribute("aria-label") ?? "")?.[1]);
  expect(far(/^פתוחים/)).toBeGreaterThan(far(/^מתוחים/));
  expect(title(/^הגענו \d+ מטר$/)).toBeTruthy();
  press("להפליג לבד");
  hold(jib, 2);
  hold(main, 2);
  await goes(40);
  expect(title("הגענו, והרוח דחפה אותנו כל הדרך")).toBeTruthy();
  expect(onMoment).toHaveBeenCalledWith("behind");
  press("הלאה");
  expect(title("הרוח מהצד")).toBeTruthy();
  expect(onSave).toHaveBeenLastCalledWith({ round: "beside", own: ["behind"] });
});

test("the helm can do all of it, and then one may sail it alone", async () => {
  start();
  press("פתוחים");
  await goes(5);
  press("להפליג לבד");
  press("הגה אוטומטי");
  expect(button("לקחת את החבלים")).toBeTruthy();
  await goes(40);
  expect(title("הגענו, והרוח דחפה אותנו כל הדרך")).toBeTruthy();
  expect(screen.getByText(/הפעם ההגה שט/)).toBeTruthy();
  press("לשוט את זה לבד");
  expect(title("הרוח מאחור")).toBeTruthy();
});

test("whoever touches a rope has the helm at once", async () => {
  start();
  press("פתוחים");
  await goes(5);
  press("להפליג לבד");
  press("הגה אוטומטי");
  await goes(1);
  fireEvent.keyDown(rope(main), { key: "ArrowUp" });
  expect(button("הגה אוטומטי")).toBeTruthy();
});

test("a point at the side stops the boat, and going on lets it sail", async () => {
  start();
  press("פתוחים");
  await goes(5);
  press("להפליג לבד");
  await goes(2);
  press("מפרש");
  expect(screen.getByText(/כמו כף יד פרושה/)).toBeTruthy();
  expect(screen.queryByRole("slider", { name: jib })).toBeNull();
  press("ממשיכים");
  expect(rope(jib)).toBeTruthy();
});

test("a point asks first, a wrong answer makes one think, and what was understood leads to another street", async () => {
  const onMoment = vi.fn();
  const go = vi.fn();
  const link = { id: "sail-pushes", title: "מי שדוחף נדחף", why: "שיט ופיזיקה", taste: [], go };
  start({ saved: { round: "beside", own: [] }, onMoment, link });
  press("דחיפה");
  expect(screen.queryByRole("button", { name: "ממשיכים" })).toBeNull();
  press("אחורה");
  expect(screen.getByText(/לאן היא נוסעת/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "ממשיכים" })).toBeNull();
  press("קדימה");
  expect(screen.getByText(/החוק השלישי של ניוטון/)).toBeTruthy();
  press("ממשיכים");
  expect(screen.getByText(/פותחים בלון/)).toBeTruthy();
  expect(onMoment).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: /רחוב הפיזיקה/ })).toBeNull();
  press("שמאלה");
  expect(onMoment).toHaveBeenCalledWith("pushes");
  expect(button(/רחוב הפיזיקה/)).toBeTruthy();
  press("ממשיכים");
  expect(title("הרוח מהצד")).toBeTruthy();
});

test("before the first turn one marks where it will be, and a way that no wind allows isn't left", async () => {
  start({ saved: { round: "one-turn", own: [] } });
  press("ימינה");
  await goes(5);
  press("לתכנן את הדרך");
  expect(button("להפליג לבד").getAttribute("aria-disabled")).toBe("true");
  fireEvent.keyDown(window, { code: "ArrowRight" });
  expect(button("להפליג לבד").getAttribute("aria-disabled")).toBe("true");
  for (let i = 0; i < 18; i++) fireEvent.keyDown(window, { code: "ArrowRight" });
  expect(button("להפליג לבד").getAttribute("aria-disabled")).not.toBe("true");
  press("להפליג לבד");
  expect(rope(jib)).toBeTruthy();
});

test("help is always there: a hint that doesn't say what to press, and steps that wait", async () => {
  start();
  press("עזרה");
  press("רמז קטן");
  expect(screen.getByText(/מטרייה ברוח/)).toBeTruthy();
  press("עזרה");
  press("איך שטים עם הרוח?");
  for (let i = 0; i < 4; i++) press("הבא");
  press("הבנתי");
  expect(screen.queryByRole("region", { name: "איך שטים עם הרוח?" })).toBeNull();
});

test("a rank comes only with one's own hands", async () => {
  start({ saved: { round: "beside", own: ["behind"] } });
  press("חצי");
  await goes(5);
  press("להפליג לבד");
  hold(jib, 55);
  hold(main, 55);
  // It is steered by the more pulled one: a little of both keeps it on the buoy.
  for (let i = 0; i < 120 && !title("ככה שטים הכי מהר"); i++) {
    await goes(0.5);
    if (!screen.queryByRole("slider", { name: jib })) break;
  }
  expect(title("ככה שטים הכי מהר")).toBeTruthy();
  expect(screen.getByText("דרגה חדשה: שוליית הרוח.")).toBeTruthy();
  press("התג שלך: שוליית הרוח");
  expect(title("שוליית הרוח")).toBeTruthy();
  expect(screen.getByText(/להפליג לבד, עם הרוח ומצידה/)).toBeTruthy();
  press("חזרה לתיק");
  expect(title("התגים שלי")).toBeTruthy();
  press("לסגור");
  expect(title("ככה שטים הכי מהר")).toBeTruthy();
});

test("the badges are in the bag at any time, and the bag says what the next one is for", async () => {
  start({ saved: { round: "close", own: ["behind", "beside"] } });
  press("הגדרות");
  press(/^התיק/);
  expect(button("שוליית הרוח")).toBeTruthy();
  expect(screen.getByText(/התג הבא, ארגונאוט/)).toBeTruthy();
  fireEvent.keyDown(screen.getByRole("region", { name: "התגים שלי" }), { key: "Escape" });
  expect(title("התגים שלי")).toBeNull();
});
