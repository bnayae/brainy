import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../../index";
import { area, type Item, made } from "../../logic";
import { pick, pickTest } from "../../logic/course";
import { together } from "../../logic/together";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so these rounds are played on paper, as on a phone that can't show the stage.
const content = game.packs[0] as ContentPack<Item>;
/** What is asked here is made while one plays. */
const pool = made();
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
const start = () => {
  const onFinish = vi.fn();
  const onLeave = vi.fn();
  render(<Game content={content} look="city" onFinish={onFinish} onLeave={onLeave} />);
  return { onFinish, onLeave };
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const amount = () => Number(screen.getByRole("status", { name: "כמה אור" }).textContent);
function send(n: number) {
  for (let i = 0; i < 40 && amount() !== n; i++) {
    const by = n - amount();
    press(by >= 10 ? "עוד עשר" : by > 0 ? "עוד אחד" : by <= -10 ? "פחות עשר" : "פחות אחד");
  }
  expect(amount()).toBe(n);
  press("לירות את האור");
}

test("practice: a hint, too much, too little, and solving together, and no score", async () => {
  const { onFinish, onLeave } = start();
  const first = pick(pool, "count", new Set(), Math.random, true);
  press("עזרה");
  press("רמז קטן");
  expect(screen.getByText(/עוד לא נספרו מהבהבים/)).toBeTruthy();
  send(area(first) + 1);
  await screen.findByText("אריח אחד גלש החוצה.");
  press("לנסות שוב");
  // What was set stays, so one can take away what was too much.
  expect(amount()).toBe(area(first) + 1);
  send(area(first) - 1);
  await screen.findByText("אריח אחד עוד מחכה לאור.");
  press("פותרים יחד דומה");
  const others = pool.filter((i) => i.use === "count" && area(i) !== area(first) && area(i) < 40);
  const like = others[Math.floor(others.length / 2)] as Item;
  for (const step of together(like).steps) {
    expect(screen.getByRole("heading", { name: step.title })).toBeTruthy();
    press(`${step.answer}`);
  }
  press("בחזרה לרחבה");
  send(area(first));
  await screen.findByText(new RegExp(`^בול! ${area(first)}`));
  expect(screen.getByRole("button", { name: "לרחבה הבאה" })).toBeTruthy();
  expect(onFinish).not.toHaveBeenCalled();
  press(/חזרה/);
  expect(onLeave).toHaveBeenCalledOnce();
});

test("test: no hint and no word about an answer until the end, and then the score", async () => {
  const { onFinish } = start();
  const items = pickTest(pool, "corner", new Set(), Math.random);
  press("הגדרות");
  press(/^לימוד/);
  press(/^מבחן/);
  press("פינה חסרה");
  for (const [i, item] of items.entries()) {
    await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(`${i}`));
    expect(screen.queryByRole("button", { name: /רמז/ })).toBeNull();
    send(i === 1 ? item.w * item.h : area(item));
    await screen.findByText("הכמות נשמרה");
  }
  expect(onFinish).toHaveBeenCalledTimes(0);
  await waitFor(
    () => expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 4, total: 5 })),
    {
      timeout: 3000,
    },
  );
  press("לסיכום");
  expect(screen.getByRole("heading", { name: "4 מתוך 5 במבחן" })).toBeTruthy();
  expect(screen.getAllByText("✓ בול")).toHaveLength(4);
}, 20_000);

test("the door to help: the steps of every stage, and in a test only the way to a practice", async () => {
  start();
  const first = pick(pool, "count", new Set(), Math.random, true);
  press("עוד אחד");
  press("עזרה");
  expect(screen.getAllByRole("button", { name: /רמז קטן|איך מחשבים/ })).toHaveLength(2);
  // Back closes the list, and nothing else.
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("button", { name: "רמז קטן" })).toBeNull();
  press("עזרה");
  press("איך מחשבים?");
  await screen.findByRole("heading", { name: /כמה אריחים של אור צריך כדי/ });
  expect(screen.queryByRole("button", { name: "עזרה" })).toBeNull();
  press("הבא");
  await screen.findByText(/סופרים שורה אחת/);
  press("לדלג");
  // The floor waited as it was.
  await screen.findByText("כמה אריחים של אור צריך?");
  expect(amount()).toBe(1);
  // After a mistake it lights up, and also there it can be asked how it is done.
  send(area(first) + 1);
  await screen.findByText("אריח אחד גלש החוצה.");
  expect(document.querySelector(".b-help")?.hasAttribute("data-calls")).toBe(true);
  press("עזרה");
  press("איך מחשבים?");
  await screen.findByRole("img", { name: "צעד 1 מתוך 4" });
  press("לדלג");
  await screen.findByText("אריח אחד גלש החוצה.");
  press("הגדרות");
  press(/^לימוד/);
  press(/^מבחן/);
  press("מלבנים");
  press("עזרה");
  expect(screen.getByText(/במבחן עונים לבד/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /רמז|איך מחשבים/ })).toBeNull();
  press("לעבור לאימון");
  press("עזרה");
  expect(screen.getByRole("button", { name: "רמז קטן" })).toBeTruthy();
});

test("the street is one press away on paper too, and whoever comes back finds the next thing to do", async () => {
  const go = vi.fn();
  const ways = [{ id: "geometry-triangles", title: "רחוב הגגות", summary: "", go }];
  const play = (from?: string) =>
    render(
      <Game content={content} look="city" onFinish={vi.fn()} onLeave={vi.fn()} ways={ways} from={from} />,
    );
  play();
  const first = pick(pool, "count", new Set(), Math.random, true);
  send(area(first));
  await screen.findByText(new RegExp(`^בול! ${area(first)}`));
  press("חזרה");
  expect(go).toHaveBeenCalledOnce();
  cleanup();
  play("geometry-triangles");
  // What was told closed by itself, and what was reached is kept.
  expect(screen.queryByText(/^בול!/)).toBeNull();
  expect(screen.getByText("כמה אריחים של אור צריך?")).toBeTruthy();
  expect(amount()).toBe(0);
  press("חזרה");
  expect(go).toHaveBeenCalledTimes(2);
});

test("the fields are on from the stage, and the street is back", () => {
  const go = { "geometry-triangles": vi.fn(), "geometry-fields": vi.fn() };
  const ways = Object.entries(go).map(([id, to]) => ({ id, title: "השדות", summary: "", go: to }));
  render(<Game content={content} look="city" onFinish={vi.fn()} ways={ways} />);
  press("אל השדות");
  expect(go["geometry-fields"]).toHaveBeenCalledOnce();
  press("חזרה");
  expect(go["geometry-triangles"]).toHaveBeenCalledOnce();
});

test("after a visit to the fields, the way back is still to where the player came from", () => {
  const go = { "geometry-triangles": vi.fn(), "geometry-fields": vi.fn(), square: vi.fn() };
  const ways = Object.entries(go).map(([id, to]) => ({ id, title: id, summary: "", go: to }));
  for (const from of ["square", "geometry-fields"]) {
    render(<Game content={content} look="city" onFinish={vi.fn()} ways={ways} from={from} />);
    press(/חזרה/);
    cleanup();
  }
  expect(go.square).toHaveBeenCalledTimes(2);
  expect(go["geometry-fields"]).not.toHaveBeenCalled();
});
