import type { ContentPack } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import { type Plan, Session } from "../logic";
import Game, { forget } from "./Game";
import { said, vehicles } from "./words";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the globe.
const content = game.packs[0] as ContentPack<Plan>;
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

test("one guesses, rides while the days go by, counts the next way, and tries another one", async () => {
  const onSave = vi.fn();
  start({ onSave });
  expect(title("מסביב לעולם ב-80 יום")).toBeTruthy();
  expect(screen.getByText(/עד יום 69/)).toBeTruthy();
  press("הלאה");
  expect(title("מסן פרנסיסקו לאיסלנד")).toBeTruthy();
  press(/^אונייה/);
  expect(title("באונייה, יום 49")).toBeTruthy();
  await goes(3);
  expect(title(/^באונייה, יום 5\d$/)).toBeTruthy();
  press("לדלג אל הסוף");
  expect(title("הליפקס, יום 70")).toBeTruthy();
  press("הלאה");
  for (let i = 0; i < 6; i++) press("עוד אחד");
  press("להפליג באונייה");
  await goes(13);
  expect(title("איסלנד, יום 77")).toBeTruthy();
  expect(screen.getByText(/חשבת נכון/)).toBeTruthy();
  press("הלאה");
  expect(title("נחזור הביתה ביום 88")).toBeTruthy();
  press("דרך אחרת");
  press(/^רכבת/);
  await goes(13);
  expect(title("הליפקס, יום 56")).toBeTruthy();
  press("הלאה");
  press("להפליג באונייה");
  press("לדלג אל הסוף");
  press("הלאה");
  expect(title("✓ נחזור הביתה ביום 74")).toBeTruthy();
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ tried: ["ship", "train"] }));
});

test("nothing that helps or explains says which one it is, or how many days", () => {
  const s = new Session({ plans: content.items, onFinish: vi.fn(), onMoment: vi.fn() });
  const all: string[] = [];
  const reads = () => {
    const { title, text } = said(s, s.state, null);
    all.push(title, text);
  };
  s.next();
  reads();
  for (const p of s.points) {
    s.point(p);
    reads();
  }
  s.point(null);
  // Standing in a circle one reads its length, and never its days.
  for (const by of ["ship", "train", "car"] as const)
    expect(said(s, s.state, by).text).not.toMatch(/ימים|יום/);
  while (s.hints) {
    s.hint();
    reads();
  }
  expect(all.join(" ")).not.toMatch(/\b(7|15|21) /);
  expect(all.join(" ")).not.toMatch(new RegExp(`${vehicles.train.the} .*(קודם|מהירה)`));
  s.ride("train");
  s.arrive();
  s.next();
  all.length = 0;
  reads();
  for (const p of s.points) {
    s.point(p);
    reads();
  }
  s.point(null);
  while (s.hints) {
    s.hint();
    reads();
  }
  s.shows("open");
  for (let i = 0; i < 3; i++) {
    reads();
    s.shows("on");
  }
  expect(all.join(" ")).not.toMatch(/(^|[^\d,])7 ימים/);
});

test("whoever goes away in the middle comes back to it, and the way back closes one thing at a time", () => {
  const onLeave = vi.fn();
  const first = start({ onLeave });
  press("הלאה");
  press(/^מכונית/);
  press("לדלג אל הסוף");
  first.unmount();
  start({ onLeave });
  expect(title("הליפקס, יום 64")).toBeTruthy();
  press("הלאה");
  press("עזרה");
  press("דוגמה אחרת, צעד אחר צעד");
  expect(title(/^דוגמה/)).toBeTruthy();
  press("הצעד הבא");
  press("הצעד הבא");
  press("עכשיו תורי");
  expect(title("מהליפקס לאיסלנד")).toBeTruthy();
});
