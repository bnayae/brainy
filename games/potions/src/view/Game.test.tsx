import type { ContentPack } from "@brainy/game-sdk";
import type { Room } from "@brainy/world/potions";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import { answerOf, type Kept, type Recipe, type State, task } from "../logic";
import Game, { forget } from "./Game";
import { useKeys } from "./keys";
import { answers, said, under, WHY } from "./words";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the room.
const content = game.packs[0] as ContentPack<Recipe>;
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  forget();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const title = () => screen.getByRole("heading", { level: 2 }).textContent ?? "";
const onSave = vi.fn();
const start = (more = {}) =>
  render(<Game content={content} look="city" onFinish={vi.fn()} onSave={onSave} {...more} />);
const kept = () => onSave.mock.lastCall?.[0] as Kept;
const now = () => {
  const t = task.parse(kept().task);
  return { t, right: answers(t)[answerOf(t)] ?? "" };
};
const press = async (name: string | RegExp) => {
  fireEvent.click(button(name));
  await act(async () => {});
};
/** Makes one potion, from the guess to the shelf. */
async function brew() {
  await press(now().right);
  const why = Object.values(WHY).find((w) => w.ask === title());
  if (why) await press(why.answers[0]);
  await press("למלא בקבוק");
}

test("what one makes here comes first, then one guesses, sees, and fills a bottle", async () => {
  const onMoment = vi.fn();
  start({ onMoment });
  expect(title()).toBe("חדר השיקויים");
  expect(screen.getByText("רק בחדר של המשחק")).toBeTruthy();
  await press("מתחילים");
  await brew();
  expect(title()).toBe("עוד בקבוק שלך");
  expect(onMoment).toHaveBeenCalled();
  await press("לשיקוי הבא");
  expect(screen.queryByRole("button", { name: "למלא בקבוק" })).toBeNull();
});

test("six potions fill the track, and the round is counted", async () => {
  const onFinish = vi.fn();
  start({ onFinish });
  await press("מתחילים");
  for (let i = 0; i < 6; i++) {
    await brew();
    if (i < 5) await press("לשיקוי הבא");
  }
  expect(title()).toContain("שישה שיקויים");
  expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 6, total: 6 }));
});

test("something else came out: one reads why, and is never stuck", async () => {
  start();
  await press("מתחילים");
  for (let i = 0; i < 12; i++) {
    const { t, right } = now();
    const wrong = answers(t).find((a) => a !== right) ?? "";
    await press(wrong);
    expect(title()).toBe("יצא אחרת. רואים למה?");
    const on = screen.queryByRole("button", { name: "עוד אחד כזה" });
    if (on) await press("עוד אחד כזה");
    else expect(button(wrong).getAttribute("aria-disabled")).toBe("true");
    await brew();
    await press("לשיקוי הבא");
  }
});

test("help points the way, and solves another one together", async () => {
  start();
  await press("מתחילים");
  const before = now().t;
  await press("עזרה");
  await press("רמז קטן");
  expect(said({ task: before, phase: "ask", hints: 1, why: null } as State).text).toBe(
    document.querySelector(".po-ask p")?.textContent,
  );
  await press("עזרה");
  await press(/לפתור יחד אחד אחר/);
  expect(button("הקודם").hasAttribute("disabled")).toBe(true);
  for (let i = 0; i < 3; i++) await press("הבא");
  await press("עכשיו תורי");
  // One's own is as it was.
  expect(now().t).toEqual(before);
  expect(under({ task: before, why: null } as State)).toContain(now().right);
});

test("a point at the side tells what happens to what is too small to see, and closes again", async () => {
  start();
  await press("מתחילים");
  const points = await waitFor(() => {
    const all = document.querySelectorAll<HTMLButtonElement>(".tw-points button");
    expect(all.length).toBe(4);
    return all;
  });
  for (const p of points) {
    fireEvent.click(p);
    expect(document.querySelector(".po-look p")?.textContent).toBeTruthy();
    fireEvent.click(p);
    expect(document.querySelector(".po-look")).toBeNull();
  }
});

test("one chooses a potion from the settings, and the map and the way out are always open", async () => {
  const [onMap, onLeave] = [vi.fn(), vi.fn()];
  start({ onMap, onLeave });
  await press("הגדרות");
  await press(/^לימוד/);
  await press(/^הקרח החם/);
  expect(now().t.ask).toBe("last");
  await press("מפה");
  expect(onMap).toHaveBeenLastCalledWith(expect.objectContaining({ title: "הקרח החם" }));
  await press(now().right);
  await press("מפה");
  expect(onMap).toHaveBeenCalledTimes(2);
});

test("the badge waits in the bag with what it is for, and comes at the moment one can", async () => {
  start();
  await press("הגדרות");
  await press(/^התיק/);
  expect(screen.getByText(/הוא בא כשיודעים להסביר/)).toBeTruthy();
  cleanup();
  forget();
  const rungs = { light: { at: 2, run: 0 }, ice: { at: 2, run: 0 }, colour: { at: 2, run: 0 } };
  const known = ["gone", "fast", "heat", "melt", "even", "rules"];
  start({ saved: { rungs, known, opened: true } });
  await brew();
  expect(title()).toBe("התג שלך: מבין בשיקויים");
  await press(/^התג שלך/);
  expect(screen.getByText(/^להסביר איך שלושת השיקויים/)).toBeTruthy();
});

test("a hint to another subject is told right here, and one stays or goes", async () => {
  const go = vi.fn();
  const link = { id: "x", title: "חצי מחצי", why: "כימיה ושברים", taste: ["חצי מחצי הוא רבע."], go };
  start({ link });
  expect(screen.queryByRole("button", { name: /^קשור/ })).toBeNull();
  await press("מתחילים");
  await brew();
  await press(/^קשור לנושא אחר/);
  expect(screen.getByText("חצי מחצי הוא רבע.")).toBeTruthy();
  await press("להישאר כאן");
  expect(title()).toBe("עוד בקבוק שלך");
  expect(go).not.toHaveBeenCalled();
});

test("whoever opens the app again finds the same one", async () => {
  start();
  await press("מתחילים");
  const before = now().t;
  cleanup();
  forget();
  start({ saved: JSON.parse(JSON.stringify(kept())) });
  expect(now().t).toEqual(before);
});

function Keys({ room, on, act }: { room: Room; on: boolean; act(): void }) {
  useKeys(room, on, act, () => {});
  return null;
}
test("from the keyboard one walks, and the space bar does what is there now", () => {
  const steer = vi.fn();
  const does = vi.fn();
  const room = { steer } as unknown as Room;
  const { rerender } = render(<Keys room={room} on act={does} />);
  fireEvent.keyDown(window, { code: "ArrowRight" });
  expect(steer).toHaveBeenLastCalledWith(1, 0);
  fireEvent.keyDown(window, { code: "Space" });
  expect(does).toHaveBeenCalledTimes(1);
  rerender(<Keys room={room} on={false} act={does} />);
  expect(steer).toHaveBeenLastCalledWith(0, 0);
});
