import type { ContentPack } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Round } from "../logic";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the sea.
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
/** As it is written in the pack: what is made up would be another thing every time (logic/session.test.ts). */
const saved = { round: "three-heads", fed: [], made: content.items };
const start = (more = {}) =>
  render(<Game content={content} look="city" onFinish={vi.fn()} saved={saved} {...more} />);
const heads = ["הראש הנמוך", "הראש הגדול", "הראש הרחוק", "הראש השמאלי", "הראש הגבוה", "הראש העליון"];
const down = () => heads.findIndex((h) => screen.queryByRole("button", { name: new RegExp(`^${h}.*למטה$`) }));
/** Learns the order by looking at it, and then throws to whoever comes next, as soon as the one before is down. */
async function feed(order: readonly number[]) {
  const left = new Set(order);
  let [was, before] = [-1, -1];
  for (let i = 0; left.size && i < 800; i++) {
    const now = down();
    if (now !== was) {
      [before, was] = [was, now];
      const at = order.findIndex((h, k) => h === now && order.at(k - 1) === before);
      const next = order[(at + 1) % order.length] as number;
      if (at >= 0 && left.has(next)) {
        press(heads[next] as string);
        press("לזרוק דג");
        left.delete(next);
      }
    }
    await goes(0.1);
  }
  await goes(2);
}
/** Turns our way on the clock by so many steps, and leaves. */
async function cross(turns: number) {
  press("יוצאים");
  for (let i = 0; i < 40 && !screen.queryByRole("button", { name: "לצאת קצת אחר כך" }); i++) await goes(0.5);
  for (let i = 0; i < turns; i++) press("לצאת קצת אחר כך");
  press("יוצאים");
  await goes(20);
}

test("from hungry heads to the other side of the whirlpool, and only then it is finished", async () => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  start({ onFinish, onMoment });
  expect(title("סקילה רעבה")).toBeTruthy();
  await goes(0.1);
  await feed([0, 1, 2]);
  expect(title("שלושה ראשים שבעים")).toBeTruthy();
  press("הלאה");
  expect(title("הסדר השתנה")).toBeTruthy();
  await goes(0.1);
  await feed([3, 4, 3, 5]);
  expect(title(/הדרך פתוחה/)).toBeTruthy();
  for (const turns of [12, 10, 15]) {
    press("הלאה");
    await cross(turns);
  }
  expect(title("עברנו בין סקילה לכריבדיס")).toBeTruthy();
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 5, total: 5 }));
  expect(onMoment.mock.calls.flat()).toEqual(content.items.map((r) => r.id));
  press("מהתחלה");
  expect(title("סקילה רעבה")).toBeTruthy();
});

test("the first try is a guess, and then there is a clock to plan with", async () => {
  const onFinish = vi.fn();
  start({ onFinish, saved: { ...saved, round: "first-way" } });
  await goes(0.1);
  expect(screen.queryByRole("button", { name: "לצאת קצת אחר כך" })).toBeNull();
  press("יוצאים");
  await goes(1);
  expect(screen.getByText(/התחילה לבלוע/)).toBeTruthy();
  for (let i = 0; i < 11; i++) press("לצאת קצת אחר כך");
  press("יוצאים");
  expect(button("לחכות עוד")).toBeTruthy();
  await goes(18);
  expect(title("עברנו, כי כל הדרך נכנסה בזמן שהיא לא בולעת")).toBeTruthy();
});

test("a point at the side stops the sea, and an X or going on lets it move again", async () => {
  start();
  await goes(0.1);
  const before = down();
  expect(before).toBeGreaterThanOrEqual(0);
  press("הסדר");
  expect(screen.getByText(/חוזר על עצמו/)).toBeTruthy();
  await goes(2);
  expect(down()).toBe(before);
  press("ממשיכים");
  await goes(2);
  expect(down()).not.toBe(before);
});

test("help is always there: a hint that doesn't say what to press, and steps that wait", async () => {
  start();
  await goes(0.1);
  press("עזרה");
  press("רמז קטן");
  expect(screen.getByText(/מי יורד אחרי מי/)).toBeTruthy();
  press("עזרה");
  press("איך יודעים מה יקרה?");
  for (let i = 0; i < 4; i++) press("הבא");
  press("הבנתי");
  expect(screen.queryByRole("region", { name: "איך יודעים מה יקרה?" })).toBeNull();
});

test("what was reached is kept, and one may begin from any round", async () => {
  const onSave = vi.fn();
  start({ onSave });
  await goes(0.1);
  await feed([0, 1, 2]);
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ round: "other-order", fed: [] }));
  press("הגדרות");
  press(/^לימוד/);
  press(/^היא בולעת פעמיים/);
  expect(title("היא בולעת פעמיים במחזור")).toBeTruthy();
});

test("from the other side one sails on to the forge, or begins again", async () => {
  const go = vi.fn();
  start({
    ways: [{ id: "bronze-forge", title: "הנפחייה", go }],
    saved: { ...saved, round: "two-gulps" },
  });
  await goes(0.1);
  await cross(15);
  expect(button("מהתחלה")).toBeTruthy();
  press("הלאה אל הנפחייה");
  await goes(1);
  expect(go).toHaveBeenCalledOnce();
});

test("the sailing by the wind is entered from here, and nothing tells of it where it isn't", async () => {
  const go = vi.fn();
  start({ ways: [{ id: "wind-sailing", title: "לשוט עם הרוח", go }] });
  press("אל השיט ברוח");
  await goes(1);
  expect(go).toHaveBeenCalledOnce();
  cleanup();
  forget();
  start();
  expect(screen.queryByRole("button", { name: "אל השיט ברוח" })).toBeNull();
});
