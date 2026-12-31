import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fields as game } from "../../index";
import { fields } from "../../logic";
import { pick, pickTest } from "../../logic/fields/course";
import { together } from "../../logic/fields/together";
import Game, { forget } from "./Game";

// There is no 3D in this environment, so these rounds are played on paper, as on a phone that can't show the fields.
type FieldItem = fields.FieldItem;
const content = game.packs[0] as ContentPack<FieldItem>;
const { area } = fields;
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
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const amount = () => Number(screen.getByRole("status", { name: "כמה מים" }).textContent);
function send(n: number) {
  for (let i = 0; i < 60 && amount() !== n; i++) {
    const by = n - amount();
    press(by >= 10 ? "עוד עשר" : by > 0 ? "עוד אחד" : by <= -10 ? "פחות עשר" : "פחות אחד");
  }
  expect(amount()).toBe(n);
  press("לשלוח את המים");
}
const start = (more = {}) => {
  const onFinish = vi.fn();
  const { container } = render(<Game content={content} look="city" onFinish={onFinish} {...more} />);
  return { onFinish, many: (name: string) => container.querySelectorAll(`.ga-paper .${name}`).length };
};

test("half a field: one half lies on the other, all of it is too much, and then it is right", async () => {
  const { many } = start();
  const first = pick(content.items, "half", new Set(), Math.random, true);
  expect(many("ga-tree")).toBe(5);
  press("לקפל חצי על חצי");
  expect(await screen.findByText(/נחת בדיוק על הראשון/)).toBeTruthy();
  expect(many("ga-marked")).toBeGreaterThan(area(first));
  send(first.w * first.h);
  await screen.findByText(/הרטיבו גם את החצי השני/);
  expect(many("ga-spilled")).toBe(many("ga-lit"));
  press("לנסות שוב");
  send(area(first));
  await screen.findByText(`בול! חצי של ${first.w * first.h} הוא ${area(first)}`);
  expect(many("ga-spilled")).toBe(0);
  press("לשדה הבא");
  expect(screen.getByRole("heading", { name: "כמה מנות מים צריך?" })).toBeTruthy();
});

test("roads: the parts are pushed together, and a field like it is solved step after step", async () => {
  start();
  press("הגדרות");
  press(/^לימוד/);
  press(/^אימון/);
  press("שתי דרכים");
  const first = pick(content.items, "cross", new Set(), Math.random, true);
  press("להצמיד את החלקים");
  await screen.findByText(`החלקים נצמדו למלבן אחד של ${first.w - 1} על ${first.h - 1}`);
  for (const [more, on] of [
    [2, "לנסות שוב"],
    [3, "פותרים יחד דומה"],
  ] as const) {
    send(area(first) + more);
    await screen.findByRole("button", { name: on });
    press(on);
  }
  const like = content.items.find((i) => i.use === "cross" && i !== first && area(i) < 40) as FieldItem;
  for (const step of together(like).steps) {
    expect(screen.getByRole("heading", { name: step.title })).toBeTruthy();
    press(`${step.answer}`);
  }
  press("בחזרה לשדה");
  send(area(first));
  await screen.findByText(new RegExp(`הם ${area(first)}$`));
});

test("a test of five fields without help, and then the score", async () => {
  const { onFinish } = start();
  const items = pickTest(content.items, "trees", new Set(), Math.random);
  press("הגדרות");
  press(/^לימוד/);
  press(/^מבחן/);
  press("משולשים");
  for (const [i, item] of items.entries()) {
    await waitFor(() => expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(`${i}`));
    expect(screen.queryByRole("button", { name: "לקפל חצי על חצי" })).toBeNull();
    send(i === 2 ? item.w * item.h : area(item));
    await screen.findByText("הכמות נשמרה");
  }
  await waitFor(
    () => expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 4, total: 5 })),
    { timeout: 3000 },
  );
  press("לסיכום");
  expect(screen.getAllByText("✓ בול")).toHaveLength(4);
}, 20_000);

test("the way back leads to the stage, wherever it is on the list", () => {
  const go = [vi.fn(), vi.fn()];
  const ways = ["geometry-triangles", "geometry-areas"].map((id, i) => ({
    id,
    title: id,
    summary: "",
    go: go[i],
  }));
  start({ ways });
  press("חזרה");
  expect(go[0]).not.toHaveBeenCalled();
  expect(go[1]).toHaveBeenCalledOnce();
});

test("who came from another place in the world goes back there, and not to the stage", () => {
  const go = [vi.fn(), vi.fn()];
  const ways = ["geometry-areas", "square"].map((id, i) => ({ id, title: id, summary: "", go: go[i] }));
  start({ ways, from: "square" });
  press("חזרה");
  expect(go[0]).not.toHaveBeenCalled();
  expect(go[1]).toHaveBeenCalledOnce();
  // The next time it was the stage that led here.
  cleanup();
  start({ ways, from: "geometry-areas" });
  press("חזרה");
  expect(go[0]).toHaveBeenCalledOnce();
});
