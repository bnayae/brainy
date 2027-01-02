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

const FIRST = "בונים מעגל שמדליק את הפנס הראשון";
const begin = async () => {
  await title(FIRST);
  fireEvent.click(button("לסגור את המפסק"));
  await title("הפנס הראשון מאיר");
};
/** Past all that is new, to the first circuit that waits for an answer. */
const learn = async () => {
  fireEvent.click(button("למעגל הבא"));
  for (let i = 0; i < 12 && screen.queryByRole("button", { name: "הבנתי" }); i++)
    fireEvent.click(button("הבנתי"));
};
const choices = () => [...document.querySelectorAll<HTMLButtonElement>(".es-choices button")];

test("it says what is built and why, and the first lamp shines once the circuit is closed", async () => {
  const onFinish = start();
  await title(FIRST);
  expect(screen.getByText(/אין דרך שלמה/)).toBeTruthy();
  fireEvent.click(button("לסגור את המפסק"));
  await title("הפנס הראשון מאיר");
  // One may open it again, to see what happens.
  fireEvent.click(button("לפתוח את המפסק"));
  expect(screen.getByText(/נעצר בכל מקום/)).toBeTruthy();
  fireEvent.click(button("לסגור את המפסק"));
  await title("הפנס הראשון מאיר");
  expect(onFinish).not.toHaveBeenCalled();
});
test("then come circuits that one thinks about, and each try says what is so in this very one", async () => {
  start();
  await begin();
  await learn();
  const ask = document.querySelector(".es-ask h2")?.textContent;
  expect(ask).toMatch(/\?/);
  for (const c of choices().map((b) => b.textContent ?? "")) {
    fireEvent.click(button(c));
    if (screen.queryByRole("heading", { name: "הפנס מאיר, ועוד פרפר לילה הגיע" })) break;
    expect(document.querySelector(".es-ask h2")?.textContent).toBe(ask);
    expect(document.querySelector(".es-ask p")?.textContent?.length).toBeGreaterThan(8);
  }
  await title("הפנס מאיר, ועוד פרפר לילה הגיע");
  fireEvent.click(button("למעגל הבא"));
  expect(screen.queryByRole("heading", { name: "הפנס מאיר, ועוד פרפר לילה הגיע" })).toBeNull();
});
test("help gives hints, and then another circuit with a way back from every step", async () => {
  start();
  await begin();
  await learn();
  const ask = document.querySelector(".es-ask h2")?.textContent;
  for (const way of ["רמז קטן", "עוד רמז", "פותרים יחד מעגל אחר"]) {
    fireEvent.click(button("עזרה"));
    fireEvent.click(button(way));
  }
  expect(choices()).toHaveLength(0);
  fireEvent.click(button("הצעד הבא"));
  fireEvent.click(button("הצעד הקודם"));
  for (let i = 0; i < 9 && !screen.queryByRole("button", { name: "חזרה למעגל שלי" }); i++)
    fireEvent.click(button("הצעד הבא"));
  fireEvent.click(button("חזרה למעגל שלי"));
  expect(document.querySelector(".es-ask h2")?.textContent).toBe(ask);
  expect(choices().length).toBeGreaterThan(2);
});
test("whoever goes to the map in the middle finds it as it was", async () => {
  const onMap = vi.fn();
  start({ onMap });
  await begin();
  await learn();
  const ask = document.querySelector(".es-ask h2")?.textContent ?? "";
  fireEvent.click(button(/מפה/));
  expect(onMap).toHaveBeenCalledWith(expect.objectContaining({ title: ask }));
  cleanup();
  start();
  await title(ask);
});
