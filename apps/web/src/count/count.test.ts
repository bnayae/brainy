import { beforeEach, describe, expect, it, vi } from "vitest";
import { Count, today } from "./count";
import { fresh, read, write } from "./store";
import type { Said } from "./tell";
import type { Visit } from "./visit";
import { weekOf } from "./week";

const DAY = 20_000;
const s = 1000;
/** Plays by the clock: a touch every second, and what is said in between. */
function plays(day = () => DAY) {
  const count = new Count(day);
  let ms = 0;
  const on = {
    count,
    say: (what: Said[1], at?: string, game?: boolean) => {
      count.hear([ms, what, at, game]);
      return on;
    },
    /** Goes into a street, or into a game. */
    street: (at: string) => on.say("in", at),
    game: (at: string) => on.say("in", at, true),
    play: (seconds: number) => {
      for (let i = 0; i < seconds; i++) {
        count.touch(ms);
        ms += s;
      }
      count.touch(ms);
      return on;
    },
    wait: (seconds: number) => {
      ms += seconds * s;
      return on;
    },
    away: () => {
      count.away(ms);
      return on;
    },
    visit: (at: string) => count.visits.find((v) => v.at === at),
  };
  return on;
}
beforeEach(() => localStorage.clear());

describe("how a visit ended: a test for each line of the table", () => {
  const end = (go: (on: ReturnType<typeof plays>) => void) => {
    localStorage.clear();
    const on = plays().game("roofs").play(90);
    go(on);
    on.street("geometry").street("roofs-after");
    return on.count.visits.find((v) => v.at === "roofs")?.end;
  };
  it("a round is over, and another one wasn't begun", () => {
    expect(end((on) => on.say("wrong").say("wrong").say("right").say("over"))).toBe("over");
    // Another one was begun.
    expect(end((on) => on.say("right").say("over").say("right"))).toBe("some");
  });
  it("two mistakes in a row before leaving", () => {
    expect(end((on) => on.say("right").say("wrong").say("wrong"))).toBe("hard");
    expect(end((on) => on.say("wrong").say("right").say("wrong"))).toBe("some");
  });
  it("out of an explanation, and nothing was tried after it", () => {
    expect(end((on) => on.say("right").say("steps"))).toBe("hard");
    expect(end((on) => on.say("steps").say("right"))).toBe("some");
    // A small hint isn't an explanation.
    expect(end((on) => on.say("right").say("hint"))).toBe("some");
  });
  it("a short look at a game, without trying", () => {
    const on = plays().game("roofs").play(20).street("geometry");
    expect(on.count.visits[0]).toMatchObject({ at: "roofs", end: "peek", next: "geometry" });
    // Whoever was there for long did something, and nobody knows what.
    expect(end(() => {})).toBe("some");
  });
  it("in the middle, after three right ones in a row", () => {
    expect(end((on) => on.say("wrong").say("right").say("right").say("right"))).toBe("easy");
    expect(end((on) => on.say("right").say("right"))).toBe("some");
  });
  it("the app was put away in the middle: only what is sure is said", () => {
    const closed = (...said: Said[1][]) => {
      localStorage.clear();
      const on = plays().game("roofs").play(10);
      for (const what of said) on.say(what);
      on.away();
      return read(DAY)[0]?.end;
    };
    expect(closed()).toBe("some");
    expect(closed("right", "right", "right")).toBe("some");
    expect(closed("wrong", "wrong")).toBe("hard");
    expect(closed("right", "over")).toBe("over");
  });
});

describe("in a street", () => {
  it("whoever only runs through on the way to another place didn't visit it", () => {
    const on = plays().street("square").play(8).street("geometry").play(8).game("roofs").play(90).away();
    expect(on.count.visits.map((v) => v.at)).toEqual(["roofs"]);
  });
  it("whoever goes back at once only looked", () => {
    const on = plays().street("square").play(60).street("chemistry").play(8).street("square");
    expect(on.visit("chemistry")).toMatchObject({ at: "chemistry", end: "peek" });
  });
  it("whoever walks around, or stands where something can be done, was there", () => {
    const long = plays().street("square").play(60).street("chemistry").play(40).street("square");
    expect(long.visit("chemistry")).toMatchObject({ at: "chemistry", end: "some" });
    const near = plays().street("square").play(60).street("chemistry").play(8).say("near").street("times");
    expect(near.visit("chemistry")).toMatchObject({ at: "chemistry", end: "some" });
  });
});

describe("the time", () => {
  const time = (go: (on: ReturnType<typeof plays>) => void) => {
    const on = plays().game("roofs").say("right");
    go(on);
    return on.street("square").count.visits[0]?.seconds;
  };
  it("is what was really played", () => expect(time((on) => on.play(90))).toBe(90));
  it("stops a minute after the last touch", () =>
    expect(time((on) => on.play(30).wait(600).play(10))).toBe(30 + 60 + 10));
  it("stops while something lies over the game", () =>
    expect(time((on) => on.play(30).say("aside").play(200).say("back").play(10))).toBe(40));
  it("stops while the app isn't on the screen", () =>
    expect(
      time((on) => {
        on.play(30).away().wait(300);
        on.count.here();
        on.play(10);
      }),
    ).toBe(40));
  it("goes on with the same visit when one is back within half a minute", () => {
    const on = plays().game("roofs").play(40).say("right").street("geometry").play(20).game("roofs").play(50);
    on.street("geometry");
    const roofs = on.count.visits.filter((v) => v.at === "roofs");
    expect(roofs).toHaveLength(1);
    expect(roofs[0]?.seconds).toBe(90);
    on.wait(31).game("roofs").play(5).say("right").street("geometry");
    expect(on.count.visits.filter((v) => v.at === "roofs")).toHaveLength(2);
  });
});

it("remembers the stage, the help, and where one went", () => {
  const on = plays().game("stage").play(20).say("right", "rows").say("hint", "edge").street("geometry");
  expect(on.count.visits[0]).toEqual({
    day: DAY,
    at: "stage",
    seconds: 20,
    end: "some",
    stage: "edge",
    help: true,
    next: "geometry",
  });
  on.away();
  expect(read(DAY)[0]).toEqual(on.count.visits[0]);
});

describe("what is kept", () => {
  const visit = (day: number, at = "roofs"): Visit => ({ day, at, seconds: 60, end: "over" });
  it("holds only the day, the place, the time, the end, the stage, help and where one went", () => {
    plays().game("roofs").play(20).say("right", "practice").street("square").away();
    expect(JSON.parse(localStorage.getItem("brainy.visits") as string)).toEqual([
      [DAY, "roofs", 20, 4, "practice", 0, "square"],
    ]);
    expect(localStorage.length).toBe(1);
  });
  it("is never written while one plays", () => {
    const on = plays().game("roofs");
    const writes = vi.spyOn(Storage.prototype, "setItem");
    on.play(200).say("right").say("wrong").say("over").say("aside").say("back");
    expect(writes).not.toHaveBeenCalled();
    on.street("square");
    expect(writes).toHaveBeenCalledOnce();
    writes.mockRestore();
  });
  it("goes by itself after eight weeks, and never takes more than 20 KB", () => {
    expect(fresh([visit(DAY - 56), visit(DAY - 55), visit(DAY + 1)], DAY)).toEqual([visit(DAY - 55)]);
    const many = Array.from({ length: 3000 }, (_, i) => visit(DAY - 40 + Math.floor(i / 100), `place-${i}`));
    write(many, DAY);
    expect(localStorage.getItem("brainy.visits")?.length).toBeLessThanOrEqual(20_000);
    expect(read(DAY).at(-1)).toEqual(many.at(-1));
  });
  it("may be anything, and the game goes on", () => {
    for (const was of ["", "{", "{}", "[1,null,[],[1,2,3,4]]", '[["a","b",1,0]]']) {
      localStorage.setItem("brainy.visits", was);
      expect(read(DAY)).toEqual([]);
    }
  });
  it("is missing where nothing can be kept, and the game goes on", () => {
    const no = () => {
      throw new Error("not allowed");
    };
    const spies = (["getItem", "setItem", "removeItem"] as const).map((f) =>
      vi.spyOn(Storage.prototype, f).mockImplementation(no),
    );
    const on = plays().game("roofs").play(20).say("right").street("square").away();
    expect(on.count.visits).toHaveLength(1);
    for (const spy of spies) spy.mockRestore();
  });
  it("is all gone when one asks for it, and what is played now begins again", () => {
    write([visit(DAY - 1)], DAY);
    const on = plays().game("roofs").play(200).say("right");
    on.count.forget();
    expect(on.count.visits).toEqual([]);
    expect(localStorage.getItem("brainy.visits")).toBeNull();
    on.play(10).say("right").street("square");
    expect(on.count.visits).toMatchObject([{ at: "roofs", seconds: 10 }]);
  });
});

it("the day begins at midnight where one is", () => {
  expect(today(new Date(2027, 0, 2, 0, 1)) - today(new Date(2027, 0, 1, 23, 59))).toBe(1);
  expect(today(new Date(2027, 0, 1, 0, 1))).toBe(today(new Date(2027, 0, 1, 23, 59)));
});

describe("the week", () => {
  const visit = (at: string, day: number, seconds: number, end: Visit["end"] = "over"): Visit => ({
    at,
    day,
    seconds,
    end,
  });
  it("has the longest first, and every way a visit ended", () => {
    const { rows } = weekOf(
      [
        visit("times", DAY, 60, "hard"),
        visit("roofs", DAY, 300),
        visit("roofs", DAY, 30, "easy"),
        visit("roofs", DAY - 1, 30, "some"),
        visit("harbour", DAY - 7, 900),
      ],
      DAY,
    );
    expect(rows).toEqual([
      {
        at: "roofs",
        seconds: 360,
        ends: [
          { end: "over", times: 1 },
          { end: "some", times: 2 },
        ],
      },
      { at: "times", seconds: 60, ends: [{ end: "hard", times: 1 }] },
    ]);
  });
  it("names the place one came back to on other days, and none when there was no coming back", () => {
    const once = [visit("roofs", DAY, 900), visit("roofs", DAY, 30), visit("times", DAY, 60)];
    expect(weekOf(once, DAY).most).toBeUndefined();
    expect(weekOf([...once, visit("times", DAY - 2, 10)], DAY).most).toBe("times");
  });
});
