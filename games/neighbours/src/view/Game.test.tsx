import type { ContentPack } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import game from "../index";
import {
  type Answer,
  BLOW,
  breathes,
  type Canoe,
  type Canyon,
  type Choice,
  FOLLOWS,
  forms,
  GOES,
  isAnimal,
  type Paper,
  type Route,
  rocks,
  SEES,
  Session,
  STEAMS,
  type Way,
} from "../logic";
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

test("one finds out about the day, cuts paper for it, and then looks for the next neighbour", async () => {
  const onSave = vi.fn();
  start({ onSave });
  expect(title("קופצים לשכנים")).toBeTruthy();
  press("הלאה");
  expect(title("מקסיקו: מתכוננים ליום המתים")).toBeTruthy();
  press("שלט");
  await goes(GOES + 0.2);
  expect(title("לא שלט")).toBeTruthy();
  press("הלאה");
  expect(screen.queryByRole("button", { name: "שלט" })).toBe(null);
  press("פרחים");
  press("לדלג אל הסוף");
  expect(title("הפרחים מראים את הדרך")).toBeTruthy();
  press("הלאה");
  expect(title("מכינים נייר לשולחן")).toBeTruthy();
  const other = ["ישר", "עגול", "זווית"].find((name) => screen.queryByRole("button", { name })) as string;
  press(other);
  await goes(BLOW.begins + BLOW.each + BLOW.ends + 0.2);
  expect(title(/משאיר/)).toBeTruthy();
  press("הלאה");
  press("קשת");
  press("לדלג אל הסוף");
  expect(title("שתי קשתות, וזה עלה")).toBeTruthy();
  press("הלאה");
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ phase: "paper" }));
  expect(title("נייר לכל הרחוב")).toBeTruthy();
  // The points at the sides come by themselves, a moment after the rest.
  await act(async () => void (await import("@brainy/ui/points")));
  press("הערימה");
  expect(title("הערימה מהצד")).toBeTruthy();
  press("ממשיכים");
  press("10 דפים");
  press("לדלג אל הסוף");
  expect(title("היו שם 50 דפים")).toBeTruthy();
  press("הלאה");
  expect(title("ערב יום המתים")).toBeTruthy();
  press("הלאה");
  expect(title("מי השכנה הבאה?")).toBeTruthy();
  press("גואטמלה");
  press("לדלג אל הסוף");
  expect(title("גואטמלה נמצאת מדרום")).toBeTruthy();
  press("הלאה");
  press("ארצות הברית");
  press("לדלג אל הסוף");
  expect(title("ארצות הברית, מצפון")).toBeTruthy();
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
  expect(title("ארצות הברית: הגרנד קניון")).toBeTruthy();
  expect(onFinish).not.toHaveBeenCalled();
});

test("in the canyon one finds out for whom it is kept, reads its wall, and goes on to the next neighbour", async () => {
  const onFinish = vi.fn();
  const rock = { care: "whose", find: "trace", rock: "lime", round: 0 };
  start({ onFinish, saved: { phase: "rock", rock } });
  press("מי ששילם");
  await goes(SEES.care + 0.2);
  expect(title("לא רק מי ששילם")).toBeTruthy();
  press("הלאה");
  press("כולם");
  press("לדלג אל הסוף");
  expect(title("שומרים עליו בשביל כולם")).toBeTruthy();
  press("הלאה");
  press("אבן בוץ");
  await goes(SEES.trace + 0.2);
  expect(title("כאן נשאר עלה")).toBeTruthy();
  press("הלאה");
  press("אבן גיר");
  press("לדלג אל הסוף");
  expect(title("כאן נשארה צדפה")).toBeTruthy();
  press("הלאה");
  await act(async () => void (await import("@brainy/ui/points")));
  press("מה נשאר");
  expect(title("מה נשאר בשכבה")).toBeTruthy();
  press("ממשיכים");
  press("דיונות");
  press("לדלג אל הסוף");
  expect(title("דיונות לא מסבירות את זה")).toBeTruthy();
  press("הלאה");
  press("ים");
  press("לדלג אל הסוף");
  expect(title("פעם היה כאן ים")).toBeTruthy();
  press(/^מי זה/);
  expect(title("חבצלת ים: בעל חיים, ולא צמח")).toBeTruthy();
  press("ממשיכים");
  press("הלאה");
  press("הלאה");
  expect(title("מי השכנה הבאה?")).toBeTruthy();
  press("קובה");
  press("לדלג אל הסוף");
  expect(title("קובה היא אי")).toBeTruthy();
  press("הלאה");
  press("קנדה");
  press("לדלג אל הסוף");
  press("הלאה");
  expect(title("קנדה: הארזים שליד הים")).toBeTruthy();
  expect(onFinish).not.toHaveBeenCalled();
});

test("on the coast of Canada one learns what is taken of a cedar, softens the wood, and sees the canoe open", async () => {
  const onFinish = vi.fn();
  start({ onFinish, saved: { phase: "canoe", canoe: { tree: "bark", wood: "soft", round: 0 } } });
  press("כל הקליפה");
  await goes(STEAMS.tree + 0.2);
  expect(title("לא את כל הקליפה")).toBeTruthy();
  press("הלאה");
  press("רצועה");
  press("לדלג אל הסוף");
  expect(title("לוקחים רק רצועה")).toBeTruthy();
  press("הלאה");
  press("פטיש");
  press("לדלג אל הסוף");
  expect(title("העץ רעד, ונשאר קשה")).toBeTruthy();
  press("הלאה");
  press("אבנים חמות");
  press("לדלג אל הסוף");
  expect(title("החום והמים מרככים את העץ")).toBeTruthy();
  press("הלאה");
  await act(async () => void (await import("@brainy/ui/points")));
  press("תרמיל");
  expect(title("תרמיל של אפונה")).toBeTruthy();
  press("ממשיכים");
  press("האמצע");
  press("לדלג אל הסוף");
  expect(title("דווקא הקצוות עלו")).toBeTruthy();
  press("הלאה");
  expect(title("הסירה על המים")).toBeTruthy();
  press("הלאה");
  expect(onFinish).toHaveBeenCalledOnce();
  press("עוד פעם");
  expect(title("מקסיקו: מתכוננים ליום המתים")).toBeTruthy();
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
    const lands = () => {
      const here = s.here as Paper | Way | Canyon | Canoe;
      const { phase, round, tried } = here.state;
      if (phase === "guess") {
        const told = [reads()];
        for (const p of here.points) {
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
        // No number that is the answer, no name of a country, and not the chisel where one looks for it.
        const all = told.join(" ");
        const { find } = s.rock.state.task;
        if (s.state.phase === "way") expect(all).not.toMatch(/ארצות הברית|גואטמלה|בליז/);
        else if (s.state.phase === "north") expect(all).not.toMatch(/קנדה|קובה/);
        else if (s.state.phase === "rock") {
          // Not for whom it is kept or what one does, not the name of a layer, and not what was there.
          const answer = [
            /כולם|מציירים/,
            find === "trace" ? /אבן ה?(גיר|חול|בוץ)/ : /למטה הייתה/,
            /היה (כאן )?ים|דיונ|נהר/,
          ][round] as RegExp;
          expect(all).not.toMatch(answer);
        } else if (s.state.phase === "canoe") {
          // Neither what one takes of the tree, nor when one doesn't, nor what softens the wood or keeps the steam.
          const { tree, wood } = s.canoe.state.task;
          const answer = [
            tree === "bark" ? /רצוע/ : /אביב/,
            wood === "soft" ? /אבנים חמות/ : /מכס|מחצלת על/,
            /קצוות|קצה/,
          ][round] as RegExp;
          expect(all).not.toMatch(answer);
        } else if (round === 2) expect(all).not.toMatch(/50|חמישים/);
        else if (round && s.paper.state.task.craft === "tool")
          expect(all).not.toMatch(/האזמל (העגול|המקושת|הישר)|אזמל הזווית/);
        const left = (here.answers as readonly Choice[]).filter(
          (a) => !(tried as readonly Choice[]).includes(a),
        );
        s.choose(left[seed % left.length] as Choice);
      } else {
        reads();
        for (const p of here.points) {
          s.point(p);
          reads();
        }
        s.point(null);
        if (phase === "looks") s.saw();
        else s.next();
      }
    };
    for (let guard = 0; ["paper", "way"].includes(s.state.phase) && guard < 40; guard++) lands();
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
    for (let guard = 0; ["rock", "north", "canoe"].includes(s.state.phase) && guard < 60; guard++) lands();
    expect(rocks).toContain(s.rock.state.task.rock);
    expect(s.state.phase).toBe("over");
    reads();
  }
});
