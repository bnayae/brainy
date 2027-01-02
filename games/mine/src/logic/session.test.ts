import { describe, expect, test, vi } from "vitest";
import guide from "../packs/guide.json";
import pack from "../packs/rounds.json";
import { type Act, blows, floorOf, type Id, notes, round, Session, shows, solves, WHOLE } from ".";

const rounds = pack.items.map((r) => round.parse(r));
const open = (saved?: unknown) => {
  const [onFinish, onMoment] = [vi.fn(), vi.fn()];
  const s = new Session({ rounds, onFinish, onMoment, saved });
  return { s, onFinish, onMoment };
};
const right = (id: Id) =>
  (rounds.find((r) => r.id === id) as (typeof rounds)[number]).choices
    .map((c) => c.act)
    .filter((a) => solves(id, a));
/** Plays a round, with these choices or the right ones, and goes on. */
const play = (s: Session, with_: Act[] = right(s.state.round.id)) => {
  if (s.state.opens) s.next();
  for (const a of with_) {
    s.act(a);
    s.shown();
  }
  s.next();
};
const to = (s: Session, id: Id) => {
  while (s.state.round.id !== id) play(s);
  if (s.state.opens) s.next();
};

describe("the wind", () => {
  test("it comes down where there is no fire, and turns round when the fire goes to the other shaft", () => {
    expect(blows({ fire: null }).enters).toBeNull();
    expect(blows({ fire: "far" }).enters).toBe("near");
    expect(blows({ fire: "near" }).enters).toBe("far");
  });
  test("the easy way takes three times as much, and a bigger fire doesn't change that", () => {
    expect(blows({ fire: "far" })).toMatchObject({ short: 9, crews: 3 });
    const big = blows({ fire: "far", big: 2 });
    expect(big.short / big.crews).toBe(3);
  });
  test("with the door closed all of it goes past those who dig", () => {
    expect(blows({ fire: "far", shut: true })).toMatchObject({ short: 0, crews: WHOLE });
  });
});

describe("the rounds", () => {
  test("every one that asks has a single answer, and the others say why not", () => {
    for (const r of rounds) {
      if (r.choices.length === 1 || r.id === "listen") continue;
      expect(right(r.id), r.id).toHaveLength(1);
      for (const { act } of r.choices) expect(!!r.tells[act], `${r.id} ${act}`).toBe(!solves(r.id, act));
      expect(r.hint, r.id).toBeTruthy();
    }
  });
  test("the answers are where the mine and the song put them", () => {
    expect(right("enters")).toEqual(["near"]);
    expect(right("turns")).toEqual(["short"]);
    expect(right("crews")).toEqual(["4"]);
    expect(right("moved")).toEqual(["turns"]);
    expect(right("half")).toEqual(["2"]);
    expect(right("wash")).toEqual(["pair"]);
  });
  test("she sings half in every tunnel, and all of it where the wind went through. She always sings", () => {
    expect([0, 1, 2].map((t) => notes(t as 0 | 1 | 2))).toEqual([8, 4, 2]);
    expect(notes(2, true)).toBe(8);
  });
  test("neither a hint nor a point at the side gives the answer away", () => {
    for (const r of rounds) {
      const answers = r.choices.filter((c) => r.choices.length > 1 && solves(r.id, c.act));
      for (const { word } of r.id === "listen" ? [] : answers)
        for (const say of [r.hint, r.more, ...(r.points ?? []).flatMap((p) => [p.title, p.more])])
          if (say) expect(say.split(/[\s.,:?]+/), `${r.id}: ${say}`).not.toContain(word);
    }
  });
  test("the help tells of another place", () => {
    for (const { say } of guide.slice(0, -1)) expect(say).not.toMatch(/פיר|חוצב|כנרית|●/);
  });
  test("every round says what its floor is for, and up to three points are at each side", () => {
    for (const r of rounds) {
      expect(r.goal).toBeTruthy();
      for (const { s } of [open()]) {
        s.begin(rounds.indexOf(r));
        s.next();
        for (const side of ["left", "right"])
          expect(s.points.filter((p) => p.side === side).length).toBeLessThanOrEqual(3);
      }
    }
    expect(rounds.map((r) => floorOf(r.id)).join()).toMatch(/^(air,){7}(song,?){6}$/);
  });
});

describe("the game", () => {
  test("from the beginning to the end, and what it was for comes first on each floor", () => {
    const { s, onFinish, onMoment } = open();
    expect(s.told.title).toBe(rounds[0]?.opens?.title);
    for (const r of rounds) {
      expect(s.state.round.id).toBe(r.id);
      expect(s.state.opens).toBe(!!r.opens);
      if (r.id === rounds.at(-1)?.id) break;
      play(s);
    }
    s.act("pair");
    s.shown();
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 9, total: 9 }));
    expect(onMoment).toHaveBeenLastCalledWith("wash");
    expect(s.state.badge).toBe(true);
  });
  test("nothing is given away while it is shown, and nothing else can be chosen", () => {
    const { s } = open();
    to(s, "enters");
    s.act("far");
    expect(s.told).toEqual({ title: rounds[1]?.title, more: rounds[1]?.more });
    s.act("near");
    expect(s.state.picked).toBe("far");
    s.shown();
    expect(s.state).toMatchObject({ done: true, missed: true, show: null });
    expect(s.told).toEqual({ title: rounds[1]?.tells.far, more: rounds[1]?.why });
  });
  test("where one can change something one tries again, and sees why not", () => {
    const { s } = open();
    to(s, "door");
    s.act("blaze");
    s.shown();
    expect(s.state).toMatchObject({ done: false, tried: ["blaze"] });
    expect(s.told.more).toBe(rounds[3]?.tells.blaze);
    s.act("door");
    expect(s.state.show).toEqual({ what: "door" });
    s.shown();
    expect(s.state.done).toBe(true);
  });
  test("one listens at both tunnels, in any order", () => {
    for (const order of [["one", "two"] as const, ["two", "one"] as const]) {
      const { s } = open();
      to(s, "listen");
      s.act(order[0]);
      s.shown();
      expect(s.state.done).toBe(false);
      s.act(order[0]);
      s.shown();
      expect(s.state.done).toBe(false);
      s.act(order[1]);
      s.shown();
      expect(s.state).toMatchObject({ done: true, missed: false });
    }
  });
  test("the badge is for whoever foretold the wind and sent it alone", () => {
    const { s } = open();
    to(s, "moved");
    play(s, ["stops"]);
    to(s, "wash");
    play(s, ["pair"]);
    expect(s.state.badge).toBe(false);
  });
  test("whoever missed it can come back to it and earn it", () => {
    const { s } = open();
    to(s, "moved");
    play(s, ["stops"]);
    to(s, "wash");
    s.act("pair");
    s.shown();
    expect(s.state.badge).toBe(false);
    s.begin(rounds.findIndex((r) => r.id === "moved"));
    s.act("turns");
    s.shown();
    expect(s.state.badge).toBe(true);
  });
  test("it waits at the same point, and what is old or broken does no harm", () => {
    const { s } = open();
    to(s, "wash");
    s.act("none");
    s.shown();
    const kept = JSON.parse(JSON.stringify(s.begun));
    const again = open(kept).s;
    expect(again.state).toMatchObject({ round: { id: "wash" }, tried: ["none"], opens: false });
    for (const bad of [null, 7, "x", { round: "nowhere" }, { round: "wash", tried: 3, first: null }])
      expect(() => open(bad)).not.toThrow();
  });
  test("she is never lost: every choice about her ends with her singing, or with another try", () => {
    for (const act of ["seeds", "sing"] as const) {
      const { s } = open();
      to(s, "tired");
      s.act(act);
      s.shown();
      expect(s.ready).toBe(true);
      s.act("away");
      s.shown();
      expect(s.state.done).toBe(true);
    }
  });
  test("a point explains, and goes when something is chosen", () => {
    const { s } = open();
    to(s, "enters");
    const [first] = s.points;
    expect(first?.next).toBe(true);
    s.point(first?.id ?? "");
    expect(s.told.title).toBe(first?.title);
    s.act("near");
    expect(s.points).toEqual([]);
    expect(s.state.point).toBeNull();
  });
  test("what is shown follows from the same rules", () => {
    expect(shows("wash", "pair")).toEqual({ what: "wash", shut: [0, 1], clean: true });
    expect(shows("wash", "third")).toMatchObject({ clean: false });
    expect(shows("half", "0")).toEqual({ what: "listen", at: 2, notes: 2 });
  });
});
