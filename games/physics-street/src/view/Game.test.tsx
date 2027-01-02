import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Round } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the orchard.
const content = game.packs[0] as ContentPack<Round>;
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
  // At the cart: the mouth to the right, and then the same with other stones.
  vi.spyOn(Math, "random").mockReturnValue(0);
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

test("from the apple into the water, also through a surprise and a wrong guess", async () => {
  start();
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
  await title("אותה קפיצה, עולם אחר");
});
test("one goes to other worlds, sets the mark, jumps, and sees the sum and then all of them together", async () => {
  start({ saved: { round: "leap", tried: [] }, onLeave: vi.fn() });
  await press("ירח 1/6");
  await title("לאיזה גובה נגיע בירח?");
  // The way back leads home from there, and one chooses again.
  fireEvent.click(button(/חזרה/));
  await press("ירח 1/6");
  const mark = (to: string) => screen.getByRole("group", { name: `איפה הסימן: ${to} מטר` });
  mark("1");
  for (let i = 0; i < 4; i++) fireEvent.click(button("עוד אחד"));
  mark("5");
  await press("לקפוץ בירח");
  await title("כמעט! הגענו מטר אחד מעל הסימן");
  expect(screen.getByRole("img", { name: "1 : 1/6 = 1 × 6 = 6" })).toBeTruthy();
  await press("הלאה");
  await title("כמה גבוה נקפוץ בעולם אחר?");
  for (const [name, world, up] of [
    ["מאדים 3/8", "מאדים", 6],
    ["צדק 2 1/2", "צדק", -2],
  ] as const) {
    await press(name);
    for (let i = 0; i < Math.abs(up); i++) fireEvent.click(button(up > 0 ? "עוד אחד" : "פחות אחד"));
    await press(`לקפוץ ב${world}`);
    await title(/בדיוק בסימן/);
    await press("הלאה");
  }
  await title("כבידה חלשה, קפיצה גבוהה");
  await press("הלאה");
  await title("איזה משטח יחזיק הכי חזק?");
});
test("at the board one tries surfaces, turns it up by hand, and goes on to the moon", async () => {
  const onFinish = vi.fn();
  start({ onFinish, saved: { round: "layer", tried: [] } });
  await press("קרח");
  await screen.findByText(/כמעט לא מחזיק/);
  await press("גומי");
  await title("הגומי מחזיק הכי חזק");
  await press("הלאה");
  await press("גס");
  await title("הגס מחזיק הכי הרבה");
  await press("הלאה");
  await press("גבוה");
  await screen.findByText(/מסובבים את הגלגל/);
  for (let i = 0; i < 3; i++) fireEvent.click(button("עוד עשר"));
  await title("הוא זז לפני הסימן");
  expect(screen.queryByRole("group", { name: "כמה הקרש עולה" })).toBeNull();
  await press("הלאה");
  await press("ייעצר");
  await title("הפתעה: הוא ממשיך להחליק");
  await press("הלאה");
  await press("המלא");
  await title("הפתעה: הם זזו יחד");
  await press("הלאה");
  await press("מחוספס");
  await title("בדיוק בסימן");
  await press("הלאה");
  await title("מה דוחף טיל למעלה?");
  await press("הלאה");
  await press("ימינה");
  await title("הפתעה: היא נסעה לצד השני");
  await press("הלאה");
  await press("אותו דבר");
  await title("נכון, בדיוק לאותו סימן");
  await press("הלאה");
  await press("העמוסה");
  await title("הפתעה: הריקה המשיכה הלאה");
  await press("הלאה");
  await press("12");
  await screen.findByText(/מהר מדי/);
  await press("8");
  await title("הוא נופל, ומפספס את הארץ");
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 3, total: 15 }));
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
  for (let i = 0; i < 7; i++) fireEvent.click(button("הבא"));
  expect(screen.getByText(/לא בגודל האמיתי/)).toBeTruthy();
  fireEvent.click(button("הבנתי"));
  expect(screen.queryByRole("region", { name: "איך דברים נופלים?" })).toBeNull();
});

test("beside the ruler help works out another world from beginning to end, and one comes back to the same mark", async () => {
  start({ saved: { round: "leap", tried: [] } });
  await press("צדק 2 1/2");
  const before = screen.getByRole("group", { name: /איפה הסימן/ }).getAttribute("aria-label");
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("איך מחשבים?"));
  const sheet = screen.getByRole("region", { name: "איך מחשבים כמה גבוה קופצים?" });
  expect(sheet.textContent).toMatch(/נמציא עולם/);
  for (let i = 0; i < 3; i++) fireEvent.click(button("הבא"));
  const sum = within(sheet).getByRole("img", { name: /^1 : / }).getAttribute("aria-label");
  expect(sum).not.toContain("2/5");
  fireEvent.click(button("הבא"));
  expect(sheet.textContent).toMatch(/קצת פישטנו/);
  fireEvent.click(button("הבנתי"));
  expect(screen.getByRole("group", { name: /איפה הסימן/ }).getAttribute("aria-label")).toBe(before);
});

test("one may begin from any round", async () => {
  start();
  fireEvent.click(button("הגדרות"));
  fireEvent.click(button(/^לימוד/));
  fireEvent.click(button(/^להקיף את הארץ/));
  await title("כמה מהר לזרוק כדי להקיף?");
});

test("the way back takes the mark off again, and one chooses another one", async () => {
  start({ saved: { round: "tilt", tried: [] }, onLeave: vi.fn() });
  await press("נמוך");
  expect(screen.getByRole("group", { name: "כמה הקרש עולה" })).toBeTruthy();
  fireEvent.click(button(/חזרה/));
  await waitFor(() => expect(button("נמוך")).toBeTruthy());
  expect(screen.queryByRole("group", { name: "כמה הקרש עולה" })).toBeNull();
});

test("whoever comes by a link begins at the cart, and by the gate one is where one was", async () => {
  const onSave = vi.fn();
  const one = start({ saved: { round: "next", tried: ["5"] }, visit: "puff", onSave, onLeave: vi.fn() });
  await title("מהסירה אל העגלה");
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ round: "next" }));
  await press("הלאה");
  await press("שמאלה");
  await title("לצד השני");
  one.unmount();
  start({ onSave });
  await title("כמה הוא ייפול עכשיו?");
});
