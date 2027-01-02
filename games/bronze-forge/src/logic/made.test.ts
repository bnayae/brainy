// @vitest-environment node
import { describe, expect, test } from "vitest";
import game from "../index";
import { answer, type Kept, lay, made, type Order, order, plateOf, type Script, Session, testOf } from ".";

const scripts = game.packs[0]?.items as Script[];
/** Numbers that look random, and are the same every time. */
const dice = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const fits = (script: Script, one: Order) => {
  expect(() => order.parse(one)).not.toThrow();
  expect(JSON.stringify(one)).not.toMatch(/[{]\w+[}]/);
  const { base, extra } = answer(script, one.ask);
  expect([one.id, Number.isInteger(base), Number.isInteger(extra)]).toEqual([one.id, true, true]);
  expect(base).toBeLessThanOrEqual(script.most.base);
  expect(extra).toBeLessThanOrEqual(script.most.extra);
  expect(lay(script, { base, extra }, true)).toHaveLength(base + extra);
};

describe.each(scripts.map((s) => [s.id, s] as const))("%s", (_, script) => {
  test("every exercise that can come fits on the bench, and its words are whole", () => {
    if (!script.thing) for (const one of made(script, 1)) fits(script, testOf(script, one));
    for (const one of made(script, 2))
      for (let seed = 1; seed <= 40; seed++) {
        const plate = plateOf(script, one, dice(seed * 7919));
        fits(script, plate);
        const reasons = plate.why?.reasons ?? [];
        for (const of of ["text", "tell", "draw"] as const)
          expect([one.id, new Set(reasons.map((r) => r[of])).size]).toEqual([one.id, 3]);
      }
  });
  test("nothing that is said before the answer tells it", () => {
    for (const one of made(script, 2)) {
      const { ask, say, hints } = plateOf(script, one, () => 0);
      const { base, extra } = answer(script, ask);
      const given = Object.values(ask);
      // The last hint may name how many sets there are, and still leaves the other metal to whoever plays.
      // How many parts go with one is the recipe, and it may be said.
      for (const text of [say, hints[0] ?? ""])
        for (const n of text.match(/\d+/g) ?? [])
          if (!given.includes(+n) && +n !== script.parts) expect([base, extra]).not.toContain(+n);
    }
  });
  test("the right reason comes in every place", () => {
    const at = new Set<number>();
    for (let seed = 1; seed <= 60; seed++)
      for (const one of made(script, 2))
        at.add(plateOf(script, one, dice(seed)).why?.reasons.findIndex((r) => r.right) ?? -1);
    expect([...at].sort()).toEqual([0, 1, 2]);
  });
});

const begin = (kept: Kept, random: () => number, saved?: unknown) => {
  const box = { kept };
  const s = new Session({
    scripts,
    kept,
    saved,
    keep: (k) => {
      box.kept = k;
    },
    onFinish: () => {},
    onMoment: () => {},
    has: () => true,
    give: () => {},
    random,
    now: () => 0,
  });
  s.come();
  return { s, box };
};
const finish = (s: Session) => {
  const { order, mix, script } = s.state;
  const want = answer(script, order.ask);
  s.add("base", want.base - mix.base);
  s.add("extra", want.extra - mix.extra);
  s.pour();
  s.cast();
  s.goOn();
  while (s.state.phase === "try") {
    const { attempt } = s;
    s.choice?.pick(attempt?.guesses.findIndex((g) => !g.right) ?? 0);
    s.strike();
    s.shown();
    s.goOn();
  }
  s.explain(order.why?.reasons.findIndex((r) => r.right) ?? -1);
  s.fit();
  s.fitted();
  s.goOn();
};

test("once the giant is whole there are always other plates, also on the next visit", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const random = dice(seed * 7919);
    let { s, box } = begin({ made: 8 }, random);
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      const { id } = s.state.order;
      expect(seen.slice(-7)).not.toContain(id);
      seen.push(id);
      finish(s);
      expect(s.state.made).toBe(8);
      if (i % 9 === 8) ({ s, box } = begin(box.kept, random));
    }
    expect(new Set(seen).size).toBeGreaterThan(9);
  }
});
test("a test asks of every kind, never the same twice, and mostly not what the last one asked", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { s } = begin({ made: 3 }, dice(seed * 7919));
    const rounds = [0, 1].map(() => {
      s.examine();
      const ids: string[] = [];
      while (s.state.phase !== "over") {
        ids.push(s.state.order.id);
        s.add("base", 1);
        s.add("extra", 1);
        s.pour();
        s.cast();
        s.goOn();
      }
      return ids;
    });
    for (const ids of rounds) {
      expect(new Set(ids).size).toBe(5);
      expect(new Set(ids.map((id) => id.split("-")[1])).size).toBe(3);
    }
    expect(rounds[1]?.filter((id) => rounds[0]?.includes(id))).toEqual([]);
  }
});
test("a plate that was made up waits in the middle too, also after the app was closed", () => {
  const { s, box } = begin({ made: 8 }, dice(5));
  const part = s.given.includes("extra") ? "base" : "extra";
  s.add(part, 3);
  const saved = JSON.parse(JSON.stringify(s.begun));
  const { s: t } = begin(box.kept, dice(99), saved);
  expect(t.state.order.id).toBe(s.state.order.id);
  expect(t.state.mix).toEqual(s.state.mix);
});

describe("the things that are made beside the giant", () => {
  const things = scripts.filter((x) => x.thing).map((x) => x.id);
  test("each comes once before anything comes again, and then no material comes twice in a row", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const random = dice(seed * 7919);
      let { s, box } = begin({ made: 8 }, random);
      const seen: string[] = [];
      for (let i = 0; i < 24; i++) {
        seen.push(s.state.script.id);
        finish(s);
        if (i % 5 === 4) ({ s, box } = begin(box.kept, random));
      }
      expect(seen.slice(0, things.length).sort()).toEqual([...things].sort());
      for (const [i, id] of seen.entries()) expect(id).not.toBe(seen[i - 1]);
      expect(new Set(seen).size).toBe(scripts.length);
      expect([...(box.kept.things ?? [])].sort()).toEqual([...things].sort());
    }
  });
  test("the first time everything about it is tried, and later one thing that comes by chance", () => {
    const later = new Map<string, Set<number>>();
    for (let seed = 1; seed <= 60; seed++) {
      const { s } = begin({ made: 8 }, dice(seed * 7919));
      for (let i = 0; i < 9; i++) {
        const { order, script, things: had } = s.state;
        const all = script.thing?.tries.map((_, n) => n);
        if (!all) expect(order.tries).toBeUndefined();
        else if (!had.includes(script.id)) {
          expect(order.tries).toEqual(all);
          expect(order.why?.ask).toBe(script.thing?.whys[0]?.ask);
        } else {
          expect(order.tries).toHaveLength(1);
          const was = later.get(script.id) ?? new Set();
          later.set(script.id, was.add(order.tries?.[0] ?? -1));
        }
        finish(s);
      }
    }
    for (const x of scripts)
      if (x.thing) expect([x.id, later.get(x.id)?.size]).toEqual([x.id, x.thing.tries.length]);
  });
  test("no guess is a mistake, and whoever gets up in the middle comes back to the same point", () => {
    const { s } = begin({ made: 8 }, dice(3));
    const { order, mix, script } = s.state;
    const want = answer(script, order.ask);
    s.add("base", want.base - mix.base);
    s.add("extra", want.extra - mix.extra);
    s.pour();
    s.cast();
    s.goOn();
    expect(s.state.phase).toBe("try");
    s.leave();
    s.come();
    s.choice?.pick(0);
    expect(s.state.missed).toBe(false);
    expect(s.state.trying.step).toBe("press");
    s.strike();
    expect(s.busy).toBe(true);
    s.leave();
    s.come();
    expect(s.state.trying).toEqual({ at: 0, step: "seen", guess: 0 });
    s.goOn();
    expect(s.state.trying).toEqual({ at: 1, step: "guess", guess: null });
  });
  test("what was kept is read, whatever is there", () => {
    const { s } = begin({ made: 8, things: ["no such thing"] }, dice(3));
    expect(s.state.script.thing).toBeDefined();
  });
});
