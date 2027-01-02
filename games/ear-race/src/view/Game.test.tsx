// @vitest-environment jsdom
import type { Fork, RaceOptions, Shown } from "@brainy/world/race";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import game from "..";
import { ROUND } from "../logic";

/** The race without a picture: the test says where it is. */
const race = vi.hoisted(() => ({
  o: null as unknown as RaceOptions,
  did: [] as string[],
  fork: null as Fork | null,
  can: { go: true, again: false, learn: false },
}));
vi.mock("@brainy/world/race", () => ({
  raceFiles: () => [],
  Race: class {
    can = race.can;
    constructor(_: unknown, o: RaceOptions) {
      race.o = o;
    }
    async load() {
      race.fork = race.o.next();
      race.o.onProgress?.(1);
    }
    steer() {}
    spots = [
      [0.25, 0.5],
      [0.75, 0.5],
    ];
    learn = () => {
      race.did.push("learn");
      race.can.learn = false;
      race.can.go = true;
      race.o.onSays({ phase: "learns" });
    };
    hear = (i: number) => race.did.push(`hear ${race.fork?.words[i]}`);
    lean = (side: number) => race.did.push(`lean ${side}`);
    again = (slowly?: boolean) => race.did.push(slowly ? "slowly" : "again");
    rest = (on: boolean) => race.did.push(on ? "rests" : "goes on");
    // As the race does it: in an example the word is said, and after it one's own question is asked again.
    shows = (step: Shown | null) => {
      race.did.push(step ? `shows ${step.says === null ? "both" : step.words[step.says]}` : "asks again");
      race.o.onSays(
        step
          ? { phase: "shows", word: step.says === null ? undefined : step.words[step.says] }
          : { phase: "asks" },
      );
    };
    go = () => race.did.push("go");
    restart = () => race.did.push("restart");
    dispose = () => race.did.push("gone");
  },
}));
vi.mock("@brainy/world/street", () => ({
  has3D: () => true,
  Sound: class {
    on = true;
    mixer = null;
    wake() {}
    quiet() {}
    close() {}
  },
}));
const { default: Game } = await import("./Game");
const pack = game.packs[0];
if (!pack) throw new Error("No pack");
const content = { ...pack, items: pack.items.map((i) => game.item.parse(i)) };
const says = (phase: string, word?: string) =>
  act(() => {
    race.can.go = ["waits", "learns", "told", "ends"].includes(phase);
    race.can.learn = ["runs", "meets", "asks", "stands"].includes(phase);
    race.o.onSays({ phase, word } as Parameters<RaceOptions["onSays"]>[0]);
  });
const left = vi.fn();
const finished = vi.fn();
const calls = () => [...document.querySelectorAll("[data-next]")].map((b) => b.getAttribute("aria-label"));

beforeEach(async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("fetch", async () => ({ ok: false }));
  race.did = [];
  render(<Game content={content} look="" onFinish={finished} onLeave={left} />);
  await act(async () => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the race by ear on the page", () => {
  it("never writes the word while one has to choose", () => {
    for (const phase of ["asks", "stands"]) {
      says(phase);
      for (const w of content.items.flatMap((p) => p.words)) {
        expect(screen.queryByText(w.means)).toBeNull();
        expect(document.querySelector(".er-word")).toBeNull();
      }
    }
  });
  it("has a way on, a way out and at most one thing that calls, in every state", () => {
    for (const phase of [
      "waits",
      "runs",
      "meets",
      "asks",
      "stands",
      "learns",
      "right",
      "wrong",
      "told",
      "ends",
    ]) {
      says(phase, ["meets", "right", "wrong"].includes(phase) ? "sheep" : undefined);
      expect(calls().length, phase).toBeLessThanOrEqual(1);
      screen.getByRole("button", { name: "חזרה" }).click();
      const button = document.querySelector<HTMLElement>(".b-action, .b-next button, .b-message button");
      expect(button, phase).not.toBeNull();
    }
    expect(left).toHaveBeenCalledTimes(10);
  });
  it("calls for exactly what helps now: to begin, to hear again, to go on, and once more at the end", () => {
    const now = (phase: string) => {
      says(phase);
      return calls();
    };
    expect(now("waits")).toEqual(["להתחיל"]);
    expect(now("asks")).toEqual([]);
    expect(now("stands")).toEqual(["לשמוע שוב"]);
    expect(now("told")).toEqual(["הלאה"]);
    expect(now("ends")).toEqual(["עוד סיבוב"]);
  });
  it("lets one stop until one turned, and shows both words with their meanings alike", () => {
    const stop = () => screen.queryByRole("button", { name: "לעצור ולשמוע את שתיהן" });
    for (const phase of ["waits", "right", "wrong", "told", "ends"]) {
      says(phase);
      expect(stop(), phase).toBeNull();
    }
    for (const phase of ["runs", "meets", "asks", "stands"]) {
      says(phase);
      expect(stop(), phase).not.toBeNull();
    }
    race.did = [];
    act(() => stop()?.click());
    expect(race.did).toEqual(["learn"]);
    const two = [...document.querySelectorAll<HTMLElement>(".er-two")];
    const words = content.items.find((p) => p.id === race.fork?.pair)?.words ?? [];
    expect(two.map((b) => b.querySelector(".er-word")?.textContent)).toEqual(race.fork?.words);
    for (const b of two) {
      const word = words.find((w) => w.word === b.querySelector(".er-word")?.textContent);
      expect(b.textContent).toContain(word?.means);
      // Nothing about one of them is other than about the other one: the answer isn't told.
      expect(b.hasAttribute("data-said")).toBe(false);
    }
    act(() => two[1]?.click());
    act(() => two[1]?.click());
    expect(race.did.slice(1)).toEqual([`hear ${race.fork?.words[1]}`, `hear ${race.fork?.words[1]}`]);
    act(() => screen.getByRole("button", { name: "להמשיך לרוץ" }).click());
    expect(race.did.at(-1)).toBe("go");
  });
  it("offers to stop gently: after the other way, or when one stands for long, and never by itself", () => {
    vi.useFakeTimers();
    says("stands");
    expect(calls()).toEqual(["לשמוע שוב"]);
    act(() => void vi.advanceTimersByTime(7000));
    expect(calls()).toEqual(["לעצור ולשמוע את שתיהן"]);
    act(() => race.o.onPicked(race.fork as Fork, false));
    says("asks");
    expect(calls()).toEqual(["לעצור ולשמוע את שתיהן"]);
    expect(race.did).not.toContain("learn");
    vi.useRealTimers();
  });
  it("lets one hear it again at any moment, once something was said", () => {
    says("runs");
    expect(screen.getByRole("button", { name: "לשמוע שוב" }).getAttribute("aria-disabled")).toBe("true");
    race.can.again = true;
    for (const phase of ["meets", "asks", "stands", "right", "runs", "wrong"]) {
      race.did = [];
      says(phase, phase === "meets" ? "ship" : undefined);
      const button = screen.getByRole("button", { name: "לשמוע שוב" });
      expect(button.getAttribute("aria-disabled"), phase).toBe("false");
      button.click();
      expect(race.did, phase).toEqual(["again"]);
    }
    race.can.again = false;
  });
  it("shows the word once it was said, with the sound that decides marked in it", () => {
    const word = asked()?.words[0];
    says("wrong", word?.word);
    expect(document.querySelector(".er-word b")?.textContent).toBe(word?.parts[1]);
    screen.getByText(word?.means as string);
  });
  it("comes to an end, and after it another round begins with all of it again", () => {
    const round = () => {
      let n = 0;
      act(() => {
        // The first one was already taken by the race itself.
        do {
          race.o.onPicked({} as never, true);
          n++;
        } while (race.o.next() && n < 100);
      });
      return n;
    };
    expect(round()).toBe(ROUND * 3);
    act(() => void race.o.next());
    expect(round()).toBe(ROUND * 3);
  });
  it("reports the end once, with how many were right at all", () => {
    act(() => {
      race.o.onPicked({} as never, true);
      race.o.onPicked({} as never, false);
    });
    says("ends");
    expect(finished).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ correct: 1, total: 2 }));
  });
  const press = (name: string) => act(() => screen.getByRole("button", { name }).click());
  const said = () => race.fork?.words[race.fork.says] as string;
  const asked = () => content.items.find((p) => p.id === race.fork?.pair);
  const ask = () => document.querySelector(".er-ask")?.textContent ?? "";

  it("says first what one gains by it, and then what to do", () => {
    says("waits");
    expect(ask()).toMatch(/^מאמנים את האוזן.*גם מבין.*שומעים מילה, ורצים לצד שלה/);
  });
  it("waits while one looks for help, and runs on after it", () => {
    says("asks");
    race.did = [];
    press("עזרה");
    press("עזרה");
    expect(race.did).toEqual(["rests", "goes on"]);
  });
  it("gives two hints that teach how to listen, the second with the word slowly, and no answer in them", () => {
    says("asks");
    race.did = [];
    press("עזרה");
    press("רמז קטן");
    expect(ask()).toContain(asked()?.hints[0]);
    press("עזרה");
    press("עוד רמז");
    expect(ask()).toContain(asked()?.hints[1]);
    expect(race.did.filter((d) => d === "again" || d === "slowly")).toEqual(["again", "slowly"]);
    expect(document.querySelector(".er-word")).toBeNull();
    press("עזרה");
    expect(screen.queryByText("עוד רמז")).toBeNull();
  });
  it("shows how to hear it on another pair, at one's own pace, and then it is one's own turn", () => {
    says("asks");
    press("עזרה");
    press("לשמוע על זוג אחר");
    for (let n = 0; n < 2; n++) {
      const word = document.querySelector(".er-word")?.textContent;
      expect(word).toBeTruthy();
      expect(word).not.toBe(said());
      expect(race.did.findLast((d) => /shows|asks/.test(d))).toBe(`shows ${word}`);
      expect(calls()).toEqual(["הבא"]);
      press("לשמוע שוב");
      press("הבא");
    }
    expect(ask()).toContain("וזה ההבדל ביניהן");
    expect(ask()).not.toContain(asked()?.differs);
    press("עכשיו תורי");
    expect(race.did.at(-1)).toBe("asks again");
    expect(ask()).toMatch(/לאן פונים|איזה צליל/);
  });
  it("tells at the end what was reached, with the pairs of this round", () => {
    says("ends");
    const text = document.querySelector(".b-message")?.textContent ?? "";
    for (const w of asked()?.words ?? []) expect(text).toContain(w.word);
    expect(text).toContain("רק צליל אחד");
  });
});
