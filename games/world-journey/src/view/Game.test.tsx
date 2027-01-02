import type { ContentPack } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import { made, type Plan, Session } from "../logic";
import Game, { forget } from "./Game";
import { days, said, vehicles } from "./words";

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
  expect(title("נחזור הביתה ביום 74")).toBeTruthy();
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

test("in a leg that was made nothing says the days before, and every word is there", () => {
  for (const { plan } of made()) {
    const s = new Session({ plans: [plan], onFinish: vi.fn(), onMoment: vi.fn() });
    const reads = () => {
      const { title, text } = said(s, s.state, null);
      expect(`${title} ${text}`, plan.id).not.toMatch(/undefined|NaN|null|\s\s/);
      expect(text.length, `${plan.id}: ${text}`).toBeLessThan(118);
      return `${title} ${text}`;
    };
    /** All that one can read before one sets off, without the steps of the example. */
    const all = () => {
      const out = [reads()];
      for (const p of s.points) {
        s.point(p);
        out.push(reads());
      }
      s.point(null);
      for (const c of s.state.choices) out.push(said(s, s.state, c.by).text);
      return out.join(" ");
    };
    reads();
    s.next();
    const before = all();
    for (const c of s.state.choices)
      expect(before, plan.id).not.toMatch(new RegExp(`(^|[^\\d,])${days(c.days)}`));
    s.shows("open");
    expect(s.example.now?.other.ways.at(-1)?.by, plan.id).not.toBe(
      [...s.state.choices].sort((a, b) => a.days - b.days)[0]?.by,
    );
    s.shows("close");
    s.ride([...s.state.choices].sort((a, b) => a.days - b.days)[0]?.by ?? "ship");
    reads();
    s.arrive();
    reads();
    s.next();
    const way = s.state.choices[0];
    expect(all(), plan.id).not.toMatch(new RegExp(`(^|[^\\d,])${days(way?.days ?? 0)}`));
    s.ride(way?.by ?? "ship");
    s.arrive();
    reads();
    s.next();
    expect(said(s, s.state, null), plan.id).toMatchObject({ mood: "right" });
    reads();
  }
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
