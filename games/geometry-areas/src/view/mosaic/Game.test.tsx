import type { ContentPack } from "@brainy/game-sdk";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { mosaic as game } from "../../index";
import { mosaic } from "../../logic";
import Game, { forget } from "./Game";
import { stateOf } from "./scene";

// There is no 3D in this environment, so these rounds are played on paper, as on a phone that can't show the mosaic.
const content = game.packs[0] as ContentPack<mosaic.FoxItem>;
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
const amount = () => Number(screen.getByRole("status", { name: "כמה אור" }).textContent);
function send(n: number) {
  for (let i = 0; i < 60 && amount() !== n; i++) {
    const by = n - amount();
    press(by >= 10 ? "עוד עשר" : by > 0 ? "עוד אחד" : by <= -10 ? "פחות עשר" : "פחות אחד");
  }
  expect(amount()).toBe(n);
  press("לירות את האור");
}
const start = (more = {}) => {
  localStorage.setItem("brainy.demo.geometry-mosaic", mosaic.stages.join(" "));
  const { container } = render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);
  return { many: (name: string) => container.querySelectorAll(`.ga-paper .${name}`).length };
};
const areas = [32, 12, 10, 15, 6, 8];

test("from the first part to the last one, and then all of the fox has its colour", async () => {
  const { many } = start();
  for (const [i, area] of areas.entries()) {
    send(area);
    await screen.findByRole("heading", { name: /^בול!/ });
    // All of the fox is seen between the questions, and what is like the part has its colour too.
    expect(many("ga-lit")).toBe([1, 2, 4, 5, 9, 17][i]);
    const how = screen.queryByRole("button", { name: "ואיך יודעים?" });
    if (how) {
      fireEvent.click(how);
      press(i === 0 ? /8 × 4$/ : /: 2$/);
      await waitFor(() => expect(document.querySelector(".ga-math bdi")?.textContent).toContain(`= ${area}`));
    }
    press(i === areas.length - 1 ? "לסיכום" : /^לשלב הבא/);
  }
  expect(screen.getByRole("heading", { name: "השועל שלם" })).toBeTruthy();
  // There is no test about the fox.
  expect(screen.queryByRole("button", { name: "למבחן" })).toBeNull();
  press("עוד אימון");
  expect(screen.getByRole("heading", { name: /את הגוף\?$/ })).toBeTruthy();
});

test("on the menu there is a part to begin from, and no test", () => {
  start();
  press("הגדרות");
  press(/^לימוד/);
  expect(screen.queryByRole("button", { name: /^מבחן/ })).toBeNull();
  press(/^אימון/);
  press("הראש");
  expect(screen.getByRole("heading", { name: /את הראש\?$/ })).toBeTruthy();
});

test("the world is told where things are in metres, and the same thing isn't made anew", () => {
  const session = new mosaic.Session({
    items: content.items,
    flat: true,
    seen: { has: () => true, add: () => {} },
    onCue: () => {},
    onFinish: () => {},
    onLeave: () => {},
  });
  const one = stateOf(session.ground);
  // The body is 8 units of 0.4 metres wide, and stands on the ninth unit of the drawing.
  expect(one.floor.part).toMatchObject({ x0: expect.closeTo(6), x1: expect.closeTo(9.6) });
  expect(one.lengths.map((l) => l.long)).toEqual([8, 4]);
  expect(one.floor.far).toBeUndefined();
  expect(stateOf(session.ground).lengths).toBe(one.lengths);
});
