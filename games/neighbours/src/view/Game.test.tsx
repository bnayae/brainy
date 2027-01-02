import type { ContentPack } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import { type Answer, BLOW, breathes, FOLLOWS, forms, isAnimal, type Route, Session } from "../logic";
import Game, { forget } from "./Game";
import { answers, said } from "./words";

// There is no 3D in this environment, so it is played from the buttons, as on a phone that can't show the sea.
const content = game.packs[0] as ContentPack<Route>;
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
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const goes = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
const title = (name: string | RegExp) => screen.queryByRole("heading", { name, level: 2 });
const start = (more = {}) => render(<Game content={content} look="city" onFinish={vi.fn()} {...more} />);
/** As if one went away behind the window under the sea. */
const inSea = {
  saved: {
    phase: "sea",
    sea: { pair: ["dolphin", "blue-shark"], far: ["grey-whale", "whale-shark"], round: 0 },
  },
};
const quiet = { onFinish: vi.fn(), onMoment: vi.fn() };

test("one finds the chisel, counts the blows, and sees through how many sheets one of them goes", async () => {
  const onSave = vi.fn();
  start({ onSave });
  expect(title("קופצים לשכנים")).toBeTruthy();
  press("הלאה");
  expect(title("מקסיקו: נייר גזור לחג")).toBeTruthy();
  const other = ["ישר", "עגול", "זווית"].find((name) => screen.queryByRole("button", { name })) as string;
  press(other);
  await goes(BLOW.begins + BLOW.each + BLOW.ends + 0.2);
  expect(title(/משאיר/)).toBeTruthy();
  press("הלאה");
  expect(screen.queryByRole("button", { name: other })).toBe(null);
  press("קשת");
  press("לדלג אל הסוף");
  expect(title("שתי קשתות, וזה עלה")).toBeTruthy();
  press("הלאה");
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ phase: "paper" }));
  for (let i = 0; i < 3 && title("כמה מכות צריך?"); i++) {
    fireEvent.click(screen.getAllByRole("button", { name: /מכות$|^מכה אחת$/ })[0] as HTMLElement);
    press("לדלג אל הסוף");
    press("הלאה");
  }
  expect(title("וכמה דפים נחתכו?")).toBeTruthy();
  // The points at the sides come by themselves, a moment after the rest.
  await act(async () => void (await import("@brainy/ui/points")));
  press("הערימה");
  expect(title("הערימה מהצד")).toBeTruthy();
  press("ממשיכים");
  press("10 דפים");
  press("לדלג אל הסוף");
  expect(title("היו שם 50 דפים")).toBeTruthy();
  press("הלאה");
  press("הלאה");
  expect(title("חלון בתוך הים")).toBeTruthy();
});

test("one guesses, looks who goes up, and then knows another one by its tail", async () => {
  const onFinish = vi.fn();
  const onSave = vi.fn();
  start({ onFinish, onSave, ...inSea });
  press("הכריש");
  expect(title("האם הכריש עולה למעלה?")).toBeTruthy();
  await goes(FOLLOWS + 0.2);
  expect(title("הכריש נשאר למטה")).toBeTruthy();
  press("הלאה");
  expect(screen.queryByRole("button", { name: "הכריש" })).toBe(null);
  press("הדולפין");
  press("לדלג אל הסוף");
  expect(title("הדולפין עלה לנשום")).toBeTruthy();
  press("הלאה");
  expect(onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ phase: "sea", sea: expect.objectContaining({ round: 1 }) }),
  );
  for (let i = 0; i < 2 && title("מי עובר שם?"); i++) {
    press("עולה");
    press("לדלג אל הסוף");
    press("הלאה");
  }
  expect(title("הזנב מספר מי עולה לנשום")).toBeTruthy();
  press("הלאה");
  expect(onFinish).toHaveBeenCalledOnce();
  press("עוד פעם");
  expect(title("מקסיקו: נייר גזור לחג")).toBeTruthy();
});

test("the jelly tells a little, and leads to the DNA only whoever presses that too", async () => {
  const go = vi.fn();
  start({ ways: [{ id: "biology", title: "", summary: "", go }], ...inSea });
  press(/^מדוזה זוהרת/);
  expect(title("מדוזה זוהרת")).toBeTruthy();
  expect(go).not.toHaveBeenCalled();
  press("למה היא זוהרת?");
  expect(go).toHaveBeenCalledOnce();
  press("ממשיכים");
  expect(title("חלון בתוך הים")).toBeTruthy();
});

test("whoever goes away in the middle comes back to it, and the steps of the example lead back to one's own", () => {
  const first = start(inSea);
  first.unmount();
  start();
  expect(title("חלון בתוך הים")).toBeTruthy();
  press("עזרה");
  press("דוגמה אחרת, צעד אחר צעד");
  expect(title(/^דוגמה/)).toBeTruthy();
  press("הצעד הבא");
  press("הצעד הקודם");
  press("הצעד הבא");
  press("הצעד הבא");
  press("עכשיו תורי");
  expect(title("חלון בתוך הים")).toBeTruthy();
});

test("nothing that helps or explains names the one that goes up, and every word is there and fits", () => {
  for (let seed = 1; seed < 60; seed++) {
    let n = seed * 7919;
    const random = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    const s = new Session({ ...quiet, random, saved: {} });
    const reads = () => {
      const { title, text } = said(s, s.state);
      expect(`${title} ${text}`).not.toMatch(/undefined|null|\s\s/);
      expect(title.length).toBeLessThan(38);
      expect(text.length, text).toBeLessThan(88);
      return `${title} ${text}`;
    };
    reads();
    s.next();
    for (let guard = 0; s.state.phase === "paper" && guard < 30; guard++) {
      const { paper } = s;
      const { phase, round, tried } = paper.state;
      if (phase === "guess") {
        const told = [reads()];
        for (const p of paper.points) {
          s.point(p);
          told.push(reads());
        }
        s.point(null);
        while (s.hints) {
          s.hint();
          told.push(reads());
        }
        s.shows("open");
        for (let i = 0; i < 3; i++) {
          told.push(reads());
          s.shows("on");
        }
        // No number that is the answer, and not the name of the chisel beside that of the form.
        if (round === 2) expect(told.join(" ")).not.toMatch(/50|חמישים/);
        if (!round) for (const t of told) expect(t).not.toMatch(/האזמל (העגול|המקושת|הישר)|אזמל הזווית/);
        const left = paper.answers.filter((a) => !tried.includes(a));
        s.choose(left[seed % left.length] as Answer);
      } else {
        reads();
        if (phase === "cuts") s.saw();
        else s.next();
      }
    }
    expect(Object.keys(forms)).toContain(s.paper.form);
    for (let guard = 0; s.state.phase === "sea" && guard < 30; guard++) {
      const { sea } = s;
      if (sea.state.phase === "guess") {
        const told = [reads()];
        for (const p of sea.points) {
          s.point(p);
          told.push(reads());
        }
        s.point(null);
        while (s.hints) {
          s.hint();
          told.push(reads());
        }
        s.shows("open");
        for (let i = 0; i < 3; i++) {
          told.push(reads());
          s.shows("on");
        }
        const names = [...sea.state.task.pair, ...sea.state.task.far].map((a) => answers(a));
        for (const name of names) expect(told.join(" ")).not.toContain(name);
        // Each of the answers in turn, so that one reads what comes of a wrong one too.
        const left = sea.answers.filter((a) => !sea.state.tried.includes(a));
        const wrong = left.find((a) => a === "both" || (isAnimal(a) && !breathes(a)));
        s.choose(wrong ?? (left[seed % left.length] as Answer));
      } else if (sea.state.phase === "follows") {
        reads();
        sea.saw();
      } else {
        reads();
        s.next();
      }
    }
    expect(s.state.phase).toBe("over");
    reads();
  }
});
