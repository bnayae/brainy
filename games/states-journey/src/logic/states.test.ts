import { describe, expect, test, vi } from "vitest";
import game from "../index";
import coming from "../packs/coming.json" with { type: "json" };
import { answer } from "./answer";
import { freeze, give } from "./heat";
import { came, counts, example, FULL, type Options, range, round, Session, stations, vary } from "./index";
import { carries } from "./lake";
import { comesOut, crosses, depth, HARD_MS, hardness } from "./pool";
import { lifts, needs } from "./ship";
import { atWall, least, melt } from "./snow";

/** The stations that wait for their own place (packs/coming.json) are checked as well. They come in the order of the way. */
const all = [...(game.packs[0]?.items ?? []), ...coming.items.map((r) => round.parse(r))];
const written = stations.flatMap((at) => all.filter((r) => r.at === at));
/** As it was written, with its words filled in. */
const rounds = vary(written, 0);
const of = (id: string) => rounds.find((r) => r.id === id) as (typeof rounds)[number];

describe("the physics", () => {
  test("freezing gives exactly what melting takes", () => {
    for (let n = 0; n <= FULL; n++) expect(give(freeze(0, n), n)).toBe(0);
    expect(freeze(10, 5)).toBe(FULL);
    expect(give(2, 5)).toBe(0);
  });
  test("white ice has to be twice as thick, and slush never carries", () => {
    for (let n = 0; n < 20; n++) expect(carries("white", 2 * n)).toBe(carries("clear", n));
    expect(carries("slush", 1000)).toBe(false);
  });
  test("snow fills up first, and nothing gets lost on the way", () => {
    const snow = { blocks: 12, holds: 3 };
    expect([0, 3, 4, 9, 30].map((h) => melt(snow, h).runs)).toEqual([0, 0, 1, 6, 9]);
    for (let h = 0; h < 20; h++) {
      const { water, held, runs } = melt(snow, h);
      expect(held + runs).toBe(water);
      expect(water).toBe(Math.min(h, snow.blocks));
    }
  });
  test("the least heat is really the least", () => {
    for (let holds = 0; holds < 5; holds++)
      for (let top = 1; top < 9; top++) {
        const snow = { blocks: 12, holds };
        const heat = least(snow, top) as number;
        expect(atWall(melt(snow, heat).runs, top)).toBe("breaks");
        expect(atWall(melt(snow, heat - 1).runs, top)).not.toBe("breaks");
      }
    expect(least({ blocks: 5, holds: 3 }, 6)).toBeNull();
  });
  test("the pool carries whoever strikes it, and lets go of whoever is slow", () => {
    expect(depth(HARD_MS)).toBe(0);
    expect(depth(60_000)).toBe(1);
    expect([hardness(0), hardness(5000)]).toEqual([1, 0]);
    expect(crosses([200, 200, 200])).toEqual({ over: true, at: 3 });
    expect(crosses([200, 200, 3000, 200])).toEqual({ over: false, at: 2 });
    expect([comesOut("fast"), comesOut("slow")]).toEqual([false, true]);
  });
  test("ten litres lift almost eight kilograms", () => {
    expect(lifts(10)).toBeCloseTo(7.8, 1);
    for (const load of [14, 22, 60, 70]) {
      const litres = needs(load, 10);
      expect(lifts(litres)).toBeGreaterThanOrEqual(load);
      expect(lifts(litres - 10)).toBeLessThan(load);
    }
  });
});

describe("the content", () => {
  test("every station is there, in the order of the way, and ends with why", () => {
    expect([...new Set(rounds.map((r) => r.at))]).toEqual([...stations]);
    for (const at of stations)
      expect(rounds.filter((r) => r.at === at).some((r) => r.asks.what === "why")).toBe(true);
    expect(new Set(rounds.map((r) => r.id)).size).toBe(rounds.length);
  });
  test("every round has an answer that one can give, and every other one is told why", () => {
    for (const r of rounds) {
      const right = answer(r);
      expect(right, r.id).not.toBeNull();
      expect(came(r, right as string | number)).toBe("right");
      const turns = range(r);
      if (turns) {
        expect(counts(r.asks)).toBe(true);
        expect((right as number) > turns.from && (right as number) < turns.to, r.id).toBe(true);
        expect(((right as number) - turns.from) % turns.step).toBe(0);
        expect(Object.keys(r.tells).sort()).toEqual(["high", "low"]);
      } else {
        expect(r.choices.filter((c) => c.act === right).length, r.id).toBe(1);
        const others = r.choices.map((c) => c.act).filter((a) => a !== right);
        expect(Object.keys(r.tells).sort(), r.id).toEqual(others.sort());
      }
    }
  });
  test("the answers are these", () => {
    expect(rounds.map(answer)).toEqual([
      "clear",
      9,
      "gave",
      "nothing",
      "held",
      9,
      "run",
      "slow",
      "locks",
      "water",
      80,
      "mountain",
    ]);
  });
  test("the thickest ice isn't the one, so that one has to look and not only to measure", () => {
    const { asks } = of("lake-way");
    if (asks.what !== "way") throw new Error("not the way");
    const right = asks.ways.find((w) => w.act === answer(of("lake-way")));
    expect(Math.min(...asks.ways.map((w) => w.marks))).toBe(right?.marks);
  });
  test("every station says first what is made and found out there, and names it at the end", () => {
    const names = { lake: "קפאו", wall: "שיטפון", pool: "עמילן ומים", ship: "הליום" };
    for (const at of stations) {
      const here = rounds.filter((r) => r.at === at);
      expect(here.map((r) => !!r.aim)).toEqual(here.map((_, i) => i === 0));
      expect(here.map((r) => !!r.made)).toEqual(here.map((_, i) => i === here.length - 1));
      expect(here.at(-1)?.made).toContain(names[at]);
    }
  });
  test("no point says the number that is asked", () => {
    for (const r of rounds.filter((r) => counts(r.asks)))
      for (const p of r.points) expect(p.text.match(/\d+/g) ?? [], p.id).not.toContain(String(answer(r)));
  });
  test("help shows another one, never this one", () => {
    for (const r of rounds) {
      const steps = example(r);
      expect(steps.length > 0, r.id).toBe(counts(r.asks));
      for (const s of steps) if (s.say === "all") expect(s.n, r.id).not.toBe(answer(r));
    }
  });
});

const begin = (more: Partial<Options> = {}) => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  const s = new Session({ rounds, onFinish, onMoment, now: () => 0, ...more });
  const give = (a: string | number) => {
    if (typeof a === "string") s.act(a);
    else {
      const r = range(s.state.round);
      s.turn(-1000);
      s.turn((a - (r?.from ?? 0)) / (r?.step ?? 1));
      s.act();
    }
  };
  const right = () => {
    if (s.state.opens) s.next();
    give(answer(s.state.round) as string | number);
    s.shown();
  };
  return { s, give, right, onFinish, onMoment };
};

describe("other numbers each time", () => {
  const made = Array.from({ length: 400 }, (_, i) => vary(written, i + 1));
  test("every one of them can be solved, leaves something for the way, and never says its number", () => {
    for (const all of made)
      for (const r of all) {
        const right = answer(r);
        expect(came(r, right as string | number), r.id).toBe("right");
        const turns = range(r);
        if (turns) expect((right as number) > turns.from && (right as number) < turns.to).toBe(true);
        if (r.asks.what === "heat") expect(r.asks.has - (right as number)).toBe(r.asks.keep);
        if (r.asks.what === "sees") expect(right).toBe("nothing");
        expect(JSON.stringify(r)).not.toMatch(/\{\w+\}|undefined|null/);
        if (turns)
          for (const p of r.points) expect(p.text.match(/\d+/g) ?? [], p.id).not.toContain(String(right));
        for (const s of example(r)) if (s.say === "all") expect(s.n).not.toBe(right);
      }
  });
  test("they really differ, and what one chooses stands elsewhere", () => {
    const seen = (id: string, what: (r: (typeof written)[number]) => unknown) =>
      new Set(
        made.map((all) => JSON.stringify(what(all.find((r) => r.id === id) as (typeof written)[number]))),
      );
    expect(seen("wall-heat", answer).size).toBe(4);
    expect(seen("wall-heat", (r) => r.asks).size).toBe(8);
    expect(seen("ship-litres", answer).size).toBe(4);
    for (const r of written.filter((r) => r.choices.length === 3 && r.asks.what !== "way"))
      expect(seen(r.id, (r) => r.choices.map((c) => c.act)).size, r.id).toBe(6);
  });
  test("mostly the clear ice carries though it is thinner, and sometimes the white one that is thick enough", () => {
    const ways = made.map((all) => all.find((r) => r.id === "lake-way") as (typeof written)[number]);
    const was = of("lake-way");
    expect(new Set(ways.map(answer))).toEqual(new Set(["clear", "white"]));
    for (const r of ways) {
      if (r.asks.what !== "way") throw new Error("not the way");
      const marks = Object.fromEntries(r.asks.ways.map((w) => [w.ice, w.marks])) as Record<string, number>;
      const { clear = 0, white = 0, slush = 0 } = marks;
      // The thickest never carries, whichever it is.
      expect(clear < white && white < slush).toBe(true);
      // They lie where they lie, and each says how thick it is.
      expect(r.choices.map((c) => c.act)).toEqual(was.choices.map((c) => c.act));
      for (const c of r.choices) expect(c.word).toContain(String(marks[c.act]));
      // A script is whole: what is told fits the one that carries.
      const right = answer(r) as string;
      expect(Object.keys(r.tells).sort()).toEqual(["clear", "slush", "white"].filter((a) => a !== right));
      expect([r.done, r.why]).toEqual(
        right === "clear" ? [was.done, was.why] : [was.scripts?.[right]?.done, was.scripts?.[right]?.why],
      );
    }
  });
  test("a station keeps its numbers to its end and for whoever comes back, and has others the next time", () => {
    let n = 7;
    const s = new Session({ rounds: written, onFinish: vi.fn(), onMoment: vi.fn(), seed: () => n++ });
    s.station("wall");
    const holds = () => s.rounds.flatMap((r) => ("holds" in r.asks ? [r.asks.holds] : []));
    expect(new Set(holds()).size).toBe(1);
    const was = s.rounds;
    s.next();
    s.act("nothing");
    s.shown();
    s.next();
    expect(s.rounds).toBe(was);
    const saved = JSON.parse(JSON.stringify(s.begun));
    const back = new Session({
      rounds: written,
      onFinish: vi.fn(),
      onMoment: vi.fn(),
      seed: () => 99,
      saved,
    });
    expect(back.rounds).toEqual(was);
    s.station("wall");
    expect(s.rounds).not.toBe(was);
  });
});

describe("the game", () => {
  test("whoever knows everything comes to the end with four abilities", () => {
    const { s, right, onFinish, onMoment } = begin();
    for (const _ of rounds) {
      right();
      expect(s.state.done).toBe(true);
      s.next();
    }
    expect(onFinish).toHaveBeenCalledExactlyOnceWith({ correct: 12, total: 12, durationMs: 0 });
    expect(onMoment.mock.calls.flat()).toEqual(stations.flatMap((a) => [`over-${a}`, `able-${a}`]));
    expect(s.state.round.id).toBe("lake-way");
  });
  test("the heat of the lake melts the snow, and three marks go on with us", () => {
    const { s, right } = begin();
    const heat: number[] = [];
    for (const _ of rounds) {
      right();
      heat.push(s.state.heat);
      s.next();
    }
    expect(heat).toEqual([0, 12, 12, 12, 12, 3, 3, 3, 3, 3, 3, 3]);
  });
  test("what didn't work out costs nothing, is told why, and is no ability", () => {
    const { s, give, right, onMoment } = begin();
    s.station("wall");
    expect(s.state.heat).toBe(12);
    s.next();
    give("breaks");
    expect(s.told.more).toBe(of("wall-sees").more);
    s.shown();
    expect(s.told.more).toBe(of("wall-sees").tells.breaks);
    right();
    s.next();
    right();
    s.next();
    for (const [n, tells] of [
      [6, "low"],
      [11, "high"],
    ] as const) {
      give(n);
      s.shown();
      expect(s.state.heat).toBe(12);
      expect(s.told.more).toBe(of("wall-heat").tells[tells]);
    }
    right();
    expect(s.state).toMatchObject({ heat: 3, done: true, tried: [6, 11] });
    expect(onMoment.mock.calls.flat()).toEqual(["over-wall"]);
  });
  test("the aim comes before any step, stays in sight, and is named when it is reached", () => {
    const { s, give, right } = begin();
    s.station("wall");
    const { aim } = of("wall-sees");
    expect(s.told).toEqual({ title: aim?.make, more: aim?.learn });
    expect(s.shines).toBeNull();
    give("nothing");
    expect(s.state.show).toBeNull();
    for (const id of ["wall-sees", "wall-why", "wall-heat"]) {
      right();
      expect(s.state.round.id).toBe(id);
      expect(s.aim).toBe(aim);
      expect(s.told.made).toBe(of(id).made);
      s.next();
    }
    expect(s.aim).toBe(of("pool-gait").aim);
    expect(s.state.opens).toBe(true);
  });
  test("a point pauses, and only the next clue shines", () => {
    const { s, give } = begin();
    s.next();
    expect(s.shines?.id).toBe("knock");
    s.read("knock");
    give("clear");
    expect(s.state.show).toBeNull();
    s.close();
    expect(s.shines?.id).toBe("bubbles");
    s.read("bubbles");
    s.close();
    expect(s.shines).toBeNull();
    s.read("nothing like it");
    expect(s.state.reads).toBeNull();
    give("clear");
    expect(s.state.show?.came).toBe("right");
  });
  test("the ring stays in its range, and nothing is checked before one asks", () => {
    const { s } = begin();
    s.begin(1);
    s.turn(-5);
    expect(s.state.turned).toBe(0);
    s.turn(99);
    expect(s.state.turned).toBe(FULL);
    expect(s.state.show).toBeNull();
    s.act("clear");
    expect(s.state.show?.given).toBe(FULL);
  });
  test("one can leave in the middle, and come back to the same point", () => {
    const { s, right } = begin();
    expect(s.begun).toBeNull();
    right();
    s.next();
    right();
    const saved = JSON.parse(JSON.stringify(s.begun));
    const back = begin({ saved }).s;
    expect(back.state.round.id).toBe("lake-why");
    expect(back.state.heat).toBe(12);
    for (const old of [null, 7, "x", {}, { round: "gone" }, { round: "wall-why", heat: 99, first: 3 }])
      expect(() => begin({ saved: old })).not.toThrow();
    expect(begin({ saved: { round: "wall-why", heat: 99 } }).s.state.heat).toBe(0);
  });
});
