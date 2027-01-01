import type { ContentPack } from "@brainy/game-sdk";
import type { Hall } from "@brainy/world/mirrors";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import type { Pair } from "../logic";
import Game, { forget } from "./Game";
import { useKeys } from "./keys";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the hall.
const content = game.packs[0] as ContentPack<Pair>;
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
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);
/** The pair that is asked about now. */
const asked = () => {
  const pair = content.items.find((p) => title() === `איזה פה אומר ${p.want.id}?`);
  if (!pair) throw new Error(`what is this: ${title()}`);
  return pair;
};
const heard = async (what: string) => {
  // A word takes its time.
  await waitFor(() => expect(title()).toContain(what), { timeout: 3000 });
};

test("a mistake comes alive, is put right, and then only the ear tells", async () => {
  const onMoment = vi.fn();
  start({ onMoment });
  const pair = asked();
  fireEvent.click(button(pair.got.mouth));
  await heard(`קיבלנו ${pair.got.id}`);
  fireEvent.click(button("מה השתנה בפה?"));
  expect(screen.getByText(pair.what)).toBeTruthy();
  // The mouth that was wrong stays to be heard, and isn't a choice any more.
  expect(button(pair.got.mouth).getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(button(pair.want.mouth));
  await heard("יצא בדיוק");
  fireEvent.click(button("עכשיו רק לשמוע"));
  expect(title()).toBe(`${pair.want.id} או ${pair.got.id}?`);
  fireEvent.click(button(pair.want.means));
  expect(title()).toMatch(/^(נכון, זה|הפעם זה היה) /);
  expect(onMoment).toHaveBeenCalledWith(pair.id);
  fireEvent.click(button("הלאה"));
  expect(asked().id).not.toBe(pair.id);
});

test("help is always there, and what one reached is kept", async () => {
  const onSave = vi.fn();
  const { unmount } = start({ onSave });
  const pair = asked();
  fireEvent.click(button("עזרה"));
  fireEvent.click(button("רמז קטן"));
  fireEvent.click(button(pair.want.mouth));
  await heard("יצא בדיוק");
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ at: 0, ear: true }));
  // Whoever goes to another place and comes back is at the very same point.
  unmount();
  start();
  expect(title()).toContain("יצא בדיוק");
  // And whoever opens the app again is close to it.
  cleanup();
  forget();
  start({ saved: onSave.mock.lastCall?.[0] });
  expect(title()).toBe(`${pair.want.id} או ${pair.got.id}?`);
});

test("one begins with any pair from the settings", () => {
  start();
  fireEvent.click(button("הגדרות"));
  fireEvent.click(button(/^לימוד/));
  fireEvent.click(button(/^coat, goat/));
  expect(asked().id).toBe("coat-goat");
});

test("the map and the way out are open in the middle of everything", async () => {
  const [onMap, onLeave] = [vi.fn(), vi.fn()];
  start({ onMap, onLeave });
  const pair = asked();
  fireEvent.click(button(pair.got.mouth));
  fireEvent.click(button("מפה"));
  expect(onMap).toHaveBeenCalledTimes(1);
  await heard("קיבלנו");
  fireEvent.click(button("מפה"));
  expect(onMap).toHaveBeenLastCalledWith(
    expect.objectContaining({ title: `${pair.want.id} או ${pair.got.id}` }),
  );
});

function Keys({ hall, act, on = true }: { hall: Hall; act: () => void; on?: boolean }) {
  useKeys(hall, on, act, () => {});
  return null;
}
test("from the keyboard one walks on through a circle, and the button does what is there now", () => {
  const steer = vi.fn();
  const hall = { steer } as unknown as Hall;
  const [first, then] = [vi.fn(), vi.fn()];
  const { rerender } = render(<Keys hall={hall} act={first} />);
  fireEvent.keyDown(window, { code: "ArrowRight" });
  expect(steer).toHaveBeenLastCalledWith(1, 0);
  rerender(<Keys hall={hall} act={then} />);
  expect(steer).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(window, { code: "Space" });
  expect([first.mock.calls.length, then.mock.calls.length]).toEqual([0, 1]);
  rerender(<Keys hall={hall} act={then} on={false} />);
  expect(steer).toHaveBeenLastCalledWith(0, 0);
});
