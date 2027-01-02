import { describe, expect, test, vi } from "vitest";
import guide from "../packs/guide.json";
import pack from "../packs/rounds.json";
import { blows } from "./air";
import { seeded } from "./chance";
import { freshSeed, type Marks, MOST, marksOf, planOf, type Seed } from "./plan";
import { type Act, floorOf, type Id, type Round, round, script } from "./round";
import { Session } from "./session";
import { shows, solves } from "./shows";
import { nextOf } from "./song";
import { roundsOf } from "./words";

const scripts = pack.items.map((r) => script.parse(r));
const at = (id: Id) => scripts.findIndex((r) => r.id === id);
/** Hundreds of mines, easy and hard ones. */
const seeds: Seed[] = Array.from({ length: 600 }, (_, i) => ({ seed: i * 7_368_787, level: i % 2 ? 1 : 0 }));
const open = (saved?: unknown, more = {}) => {
  const [onFinish, onMoment, onKeep] = [vi.fn(), vi.fn(), vi.fn()];
  const s = new Session({ scripts, onFinish, onMoment, onKeep, saved, random: seeded(5), ...more });
  return { s, onFinish, onMoment, onKeep };
};
const right = (s: Session): Act[] => {
  const { round, plan } = s.state;
  return round.choices.map((c) => c.act).filter((a) => solves(plan, round.id, a));
};
const wrong = (s: Session) => s.state.round.choices.map((c) => c.act).filter((a) => !right(s).includes(a));
/** Plays a round, with these choices or the right ones, and goes on. */
const play = (s: Session, with_: Act[] = right(s)) => {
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
const wordsOf = (say: string) => say.split(/[\s.,:?-]+/);

describe("the wind", () => {
  const air = { whole: 12, easy: 3 };
  test("it comes down where there is no fire, and turns round when the fire goes to the other shaft", () => {
    expect(blows({ fire: null }, air).enters).toBeNull();
    expect(blows({ fire: "far" }, air).enters).toBe("near");
    expect(blows({ fire: "near" }, air).enters).toBe("far");
  });
  test("the easy way takes three times as much, and a bigger fire doesn't change that", () => {
    expect(blows({ fire: "far" }, air)).toMatchObject({ short: 9, crews: 3 });
    const big = blows({ fire: "far", big: 2 }, air);
    expect(big.short / big.crews).toBe(3);
  });
  test("with the door closed all of it goes past those who dig", () => {
    expect(blows({ fire: "far", shut: true }, air)).toMatchObject({ short: 0, crews: 12 });
  });
});

describe("the mines that are made while one plays", () => {
  const each = (f: (r: Round, seed: Seed) => void) => {
    for (const seed of seeds) for (const r of roundsOf(scripts, seed)) f(r, seed);
  };
  test("all of them can be drawn and come out in whole numbers", () => {
    for (const seed of seeds) {
      const { whole, easy, each, songs, step, at } = planOf(seed);
      const name = JSON.stringify(planOf(seed));
      const wind = blows({ fire: "far" }, { whole, easy });
      for (const n of [whole / each, wind.short, wind.crews, ...songs])
        expect(Number.isInteger(n), name).toBe(true);
      expect(whole, name).toBeLessThanOrEqual(MOST.parts);
      expect(whole / each, name).toBeLessThanOrEqual(MOST.crews);
      expect(wind.short, name).toBeGreaterThan(wind.crews);
      expect(songs[0], name).toBeLessThanOrEqual(MOST.notes);
      expect(songs[2], name).toBeGreaterThan(0);
      expect([nextOf(step, songs[0]), nextOf(step, songs[1])], name).toEqual(songs.slice(1));
      expect([...at].sort(), name).toEqual([0, 1, 2]);
    }
  });
  test("every round has a single answer, each of the others says why not, and nothing in it is left open", () =>
    each((r, seed) => {
      const plan = planOf(seed);
      const name = `${JSON.stringify(seed)} ${r.id}`;
      expect(() => round.parse(r), name).not.toThrow();
      expect(JSON.stringify(r), name).not.toMatch(/[{]\w+[}]|undefined|NaN/);
      if (r.choices.length === 1) return;
      if (r.id === "listen")
        return expect(
          r.choices.every((c) => c.tells),
          name,
        ).toBe(true);
      const is = r.choices.filter((c) => solves(plan, r.id, c.act));
      expect(is, name).toHaveLength(1);
      expect(r.choices, name).toHaveLength(r.id === "door" ? 2 : 3);
      expect(new Set(r.choices.map((c) => c.word)).size, name).toBe(r.choices.length);
      for (const c of r.choices) expect(!!c.tells, `${name} ${c.act}`).toBe(!is.includes(c));
      expect(r.hint, name).toBeTruthy();
    }));
  test("neither a hint nor a point at the side gives the answer away", () =>
    each((r, seed) => {
      if (r.id === "listen" || r.choices.length === 1) return;
      const is = r.choices.find((c) => solves(planOf(seed), r.id, c.act))?.word ?? "";
      // In which shaft the fire is has to be told, and the answer is the other one.
      for (const say of [r.hint, r.more, ...(r.points ?? []).flatMap((p) => [p.title, p.more])])
        if (say) expect(wordsOf(say), `${JSON.stringify(seed)} ${r.id}: ${say}`).not.toContain(is);
    }));
  test("the right one stands everywhere, and every kind of mistake comes", () => {
    const where: Record<string, Set<number>> = {};
    const acts: Record<string, Set<string>> = {};
    each((r, seed) => {
      if (r.choices.length < 3) return;
      const plan = planOf(seed);
      const is = r.choices.findIndex((c) => solves(plan, r.id, c.act));
      where[r.id] = (where[r.id] ?? new Set()).add(is);
      for (const c of r.choices) acts[r.id] = (acts[r.id] ?? new Set()).add(c.act);
    });
    // The two ways stand as they do in the hall.
    for (const [id, at] of Object.entries(where)) expect(at.size, id).toBe(id === "turns" ? 1 : 3);
    expect(acts.tired?.size).toBe(4);
    expect(acts.first?.size).toBe(5);
    expect(acts.wash?.size).toBe(7);
  });
  test("the same seed makes the same one again", () => {
    for (const seed of seeds.slice(0, 20)) expect(roundsOf(scripts, seed)).toEqual(roundsOf(scripts, seed));
  });
  test("one after the other, none of the last ones comes again, and in the end all of them came", () => {
    for (const level of [0, 1] as const) {
      const random = seeded(level + 11);
      const lately: Marks[] = [];
      for (let i = 0; i < 300; i++) lately.push(marksOf(planOf(freshSeed(level, lately, random))));
      lately.forEach((m, i) => {
        for (const was of lately.slice(Math.max(0, i - 4), i)) {
          expect(was[0]).not.toBe(m[0]);
          expect(was[1]).not.toBe(m[1]);
        }
        if (i) expect(lately[i - 1]?.[2]).not.toBe(m[2]);
      });
      expect(new Set(lately.map((m) => m[2])).size).toBe(6);
      expect(new Set(lately.map((m) => m[0])).size).toBeGreaterThan(8);
      expect(new Set(lately.map((m) => m[1])).size).toBe(7);
    }
  });
  test("the gas goes only when all of the wind comes to it", () => {
    for (const seed of seeds.slice(0, 60)) {
      const plan = planOf(seed);
      const wash = roundsOf(scripts, seed).at(-1) as Round;
      for (const { act } of wash.choices) {
        const show = shows(plan, "wash", act);
        if (show.what !== "wash") throw new Error("It washes");
        expect(show.clean).toBe(show.shut.length === 2 && !show.shut.includes(plan.at[2]));
      }
    }
  });
});

describe("the rounds", () => {
  test("the help tells of another place", () => {
    for (const { say } of guide.slice(0, -1)) expect(say).not.toMatch(/פיר|חוצב|כנרית|●/);
  });
  test("every round says what its floor is for, and up to three points are at each side", () => {
    for (const [i, r] of scripts.entries()) {
      expect(r.goal).toBeTruthy();
      const { s } = open();
      s.begin(i);
      s.next();
      for (const side of ["left", "right"])
        expect(s.points.filter((p) => p.side === side).length).toBeLessThanOrEqual(3);
    }
    expect(scripts.map((r) => floorOf(r.id)).join()).toMatch(/^(air,){7}(song,?){6}$/);
  });
});

describe("the game", () => {
  test("from the beginning to the end, and what it was for comes first on each floor", () => {
    const { s, onFinish, onMoment } = open();
    expect(s.told.title).toBe(scripts[0]?.opens?.title);
    for (const r of scripts) {
      expect(s.state.round.id).toBe(r.id);
      expect(s.state.opens).toBe(!!r.opens);
      if (s.last) break;
      play(s);
    }
    s.act(right(s)[0] as Act);
    s.shown();
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ correct: 9, total: 9 }));
    expect(onMoment).toHaveBeenLastCalledWith("wash");
    expect(s.state.badge).toBe(true);
  });
  test("all of it is in one mine, and from the beginning it is another one. Whoever knows it gets harder ones", () => {
    const { s, onKeep } = open();
    const { plan } = s.state;
    while (!s.last) {
      play(s);
      expect(s.state.plan).toBe(plan);
    }
    play(s);
    expect(s.state.at).toBe(0);
    expect(marksOf(s.state.plan)).not.toEqual(marksOf(plan));
    expect(onKeep).toHaveBeenLastCalledWith(expect.objectContaining({ level: 1 }));
    expect(onKeep.mock.lastCall?.[0].lately).toHaveLength(2);
  });
  test("nothing is given away while it is shown, and nothing else can be chosen", () => {
    const { s } = open();
    to(s, "enters");
    const { round } = s.state;
    s.act("fire");
    expect(s.told).toEqual({ title: round.title, more: round.more });
    s.act("other");
    expect(s.state.picked).toBe("fire");
    s.shown();
    expect(s.state).toMatchObject({ done: true, missed: true, show: null });
    expect(s.told).toEqual({ title: round.choices.find((c) => c.act === "fire")?.tells, more: round.why });
  });
  test("where one can change something one tries again, and sees why not", () => {
    const { s } = open();
    to(s, "door");
    s.act("blaze");
    s.shown();
    expect(s.state).toMatchObject({ done: false, tried: ["blaze"] });
    expect(s.told.more).toBe(scripts[at("door")]?.tells.blaze);
    s.act("door");
    expect(s.state.show).toMatchObject({ what: "door" });
    s.shown();
    expect(s.state.done).toBe(true);
  });
  test("one listens at both tunnels, in any order", () => {
    for (const turn of [false, true]) {
      const { s } = open();
      to(s, "listen");
      const [a, b] = turn ? right(s).reverse() : right(s);
      s.act(a as Act);
      s.shown();
      expect(s.state.done).toBe(false);
      s.act(a as Act);
      s.shown();
      expect(s.state.done).toBe(false);
      s.act(b as Act);
      s.shown();
      expect(s.state).toMatchObject({ done: true, missed: false });
    }
  });
  test("the badge is for whoever foretold the wind and sent it alone", () => {
    const { s } = open();
    to(s, "moved");
    play(s, ["stops"]);
    to(s, "wash");
    s.act(right(s)[0] as Act);
    s.shown();
    expect(s.state.badge).toBe(false);
    // Whoever missed it can come back to it and earn it.
    s.begin(at("moved"));
    s.act("turns");
    s.shown();
    expect(s.state.badge).toBe(true);
  });
  test("it waits at the same point in the same mine, and what is old or broken does no harm", () => {
    const { s } = open();
    to(s, "wash");
    const [not] = wrong(s);
    s.act(not as Act);
    s.shown();
    const kept = JSON.parse(JSON.stringify(s.begun));
    const again = open(kept, { random: seeded(99) }).s;
    expect(again.state).toMatchObject({
      round: s.state.round,
      plan: s.state.plan,
      tried: [not],
      opens: false,
    });
    // An older version didn't keep which mine it was.
    expect(open({ round: "wash", tried: ["none"], first: {} }).s.state).toMatchObject({ tried: [] });
    for (const bad of [null, 7, "x", { round: "nowhere" }, { round: "wash", tried: 3, first: null, seed: 4 }])
      for (const kept of [null, 3, { level: 7, lately: [3, null] }])
        expect(() => open(bad, { kept })).not.toThrow();
  });
  test("she is never lost: every choice about her ends with her singing, or with another try", () => {
    for (let i = 0; i < 12; i++) {
      const { s } = open(undefined, { random: seeded(i) });
      to(s, "tired");
      for (const act of wrong(s)) {
        s.act(act);
        s.shown();
        expect(s.ready).toBe(true);
      }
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
    s.act("other");
    expect(s.points).toEqual([]);
    expect(s.state.point).toBeNull();
  });
});
