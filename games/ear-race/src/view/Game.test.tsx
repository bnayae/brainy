// @vitest-environment jsdom
import type { RaceOptions } from "@brainy/world/race";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import game from "..";

/** The race without a picture: the test says where it is. */
const race = vi.hoisted(() => ({
  o: null as unknown as RaceOptions,
  did: [] as string[],
  can: { go: true, again: false },
}));
vi.mock("@brainy/world/race", () => ({
  raceFiles: () => [],
  Race: class {
    can = race.can;
    constructor(_: unknown, o: RaceOptions) {
      race.o = o;
    }
    async load() {
      race.o.next();
      race.o.onProgress?.(1);
    }
    steer() {}
    lean = (side: number) => race.did.push(`lean ${side}`);
    again = () => race.did.push("again");
    hint = () => race.did.push("hint");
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
    race.can.go = ["waits", "told", "ends"].includes(phase);
    race.o.onSays({ phase, word } as Parameters<RaceOptions["onSays"]>[0]);
  });
const left = vi.fn();
const finished = vi.fn();
const calls = () => [...document.querySelectorAll("[data-next]")].map((b) => b.getAttribute("aria-label"));

beforeEach(async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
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
    for (const phase of ["waits", "runs", "meets", "asks", "stands", "right", "wrong", "told", "ends"]) {
      says(phase, ["meets", "right", "wrong"].includes(phase) ? "sheep" : undefined);
      expect(calls().length, phase).toBeLessThanOrEqual(1);
      screen.getByRole("button", { name: "חזרה" }).click();
      const button = document.querySelector<HTMLElement>(".b-action, .b-next button, .b-message button");
      expect(button, phase).not.toBeNull();
    }
    expect(left).toHaveBeenCalledTimes(9);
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
    says("wrong", "sheep");
    expect(document.querySelector(".er-word b")?.textContent).toBe("ee");
    screen.getByText("כבשה");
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
    expect(round()).toBe(content.items.length * 3);
    act(() => void race.o.next());
    expect(round()).toBe(content.items.length * 3);
  });
  it("reports the end once, with how many were right at all", () => {
    act(() => {
      race.o.onPicked({} as never, true);
      race.o.onPicked({} as never, false);
    });
    says("ends");
    expect(finished).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ correct: 1, total: 2 }));
  });
});
