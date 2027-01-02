// @vitest-environment node
import { describe, expect, test } from "vitest";
import game from "../index";
import { Session, type Step, stepOf, waitsOf } from ".";
import { rightOf } from "./origin";

/** `mine`: one can go there, and the stones are already here once somebody wants them. */
const begin = (made: number, random: () => number, mine = false) => {
  let ore = false;
  return new Session({
    mine: {
      there: () => mine,
      ore: () => ore,
      took: () => {
        ore = false;
      },
      wants: () => {
        ore = true;
      },
    },
    scripts: game.packs[0]?.items ?? [],
    kept: { made },
    keep: () => {},
    onFinish: () => {},
    onMoment: () => {},
    has: () => false,
    give: () => {},
    random,
    now: () => 0,
  });
};
/** Numbers that look random, and are the same every time. */
const dice = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
/** Whoever does what the step says gets on. `wrong`: and makes a mistake where one can. */
const does: Record<Exclude<Step, "over">, (s: Session, wrong: boolean) => unknown> = {
  pick: (s, wrong) => {
    const ask = s.state.order.know?.[s.state.know.at];
    const other = ask?.of.find((m) => m !== ask.right && !s.state.know.wrong.includes(m));
    if (ask) s.pick((wrong && other) || ask.right);
  },
  where: (s, wrong) => {
    const { of = [], wrong: was = [] } = s.state.origin ?? {};
    const other = of.findIndex((p, i) => !rightOf(p) && !was.includes(i));
    s.choice?.pick(wrong && other >= 0 ? other : of.findIndex(rightOf));
  },
  closer: (s) => s.on(),
  stone: (s) => s.on(),
  lift: (s) => s.on(),
  ore: (s) => s.smelt(),
  build: (s) => s.on(),
  known: (s) => s.known(),
  guess: (s, wrong) => s.choice?.pick(wrong ? 1 : 0),
  hit: (s) => s.strike(),
  on: (s) => s.goOn(),
  peek: (s) => s.goOn(),
  work: (s) => s.goOn(),
  base: (s) => s.add("base", 9),
  extra: (s, wrong) => s.add("extra", wrong ? 7 : 1),
  change: (s) => {
    const metal = s.given.includes("extra") ? "base" : "extra";
    if (!s.add(metal, 1)) s.add(metal, -1);
  },
  pour: (s) => s.pour(),
  strike: (s) => s.strike(),
  why: (s) => s.goOn(),
  again: (s) => s.goOn(),
  question: (s) => s.goOn(),
  sum: (s) => s.goOn(),
  reason: (s, wrong) => {
    const { order, why } = s.state;
    const all = order.why?.reasons ?? [];
    const other = all.findIndex((r, i) => !r.right && !why.wrong.includes(i));
    s.explain(wrong && other >= 0 ? other : all.findIndex((r) => r.right));
  },
  fly: (s) => s.fit(),
  order: (s) => s.goOn(),
  card: (s) => s.seen(),
  // What the place says when it has shown it.
  watch: (s) => {
    if (s.state.phase === "origin") s.melted();
    else if (s.state.phase === "trial") s.weighed();
    else if (s.state.phase === "try") s.shown();
    else if (s.state.phase === "pour") s.poured();
    else if (s.state.phase === "strike") s.cast();
    else s.fitted();
  },
};

describe("the next step", () => {
  test("in every state there is one, and whoever does it gets on, also after mistakes and walking away", () => {
    const seen = new Set<Step>();
    for (let seed = 1; seed <= 60; seed++) {
      const random = dice(seed * 7919);
      const s = begin(seed % 9, random, seed % 2 > 0);
      s.come();
      if (seed % 5 === 0) s.examine();
      for (let i = 0; i < 160; i++) {
        const step = stepOf(s);
        seen.add(step);
        if (step === "over") {
          s.leave();
          s.come();
          continue;
        }
        const before = s.state;
        does[step](s, random() < 0.3);
        expect(s.state, `${step} leads nowhere`).not.toBe(before);
        // Getting up in the middle of anything: what waits is known, and coming back there is a step again.
        if (random() < 0.12) {
          s.leave();
          expect(waitsOf(s, seed % 9)).toBeTruthy();
          expect(s.state.phase).not.toMatch(/pour|strike|fit/);
          s.come();
        }
      }
    }
    expect([...seen].sort()).toEqual([...Object.keys(does), "over"].sort());
  });

  test("the same again isn't the next step after a plate that didn't hold", () => {
    const s = begin(1, () => 0.4);
    s.come();
    s.add("base", 5);
    s.add("extra", 5);
    expect(stepOf(s)).toBe("pour");
    s.pour();
    s.cast();
    expect(stepOf(s)).toBe("again");
    s.goOn();
    expect(stepOf(s)).toBe("change");
    s.add("extra", -4);
    expect(stepOf(s)).toBe("pour");
  });

  test("whoever walks around hears first what was reached, and then what waits", () => {
    const s = begin(1, () => 0.4);
    expect(waitsOf(s, 1)).toBe("fresh");
    s.come();
    s.add("base", 9);
    s.leave();
    expect(waitsOf(s, 1)).toBe("begun");
    s.come();
    s.pour();
    s.leave();
    expect(waitsOf(s, 1)).toBe("missed");
    s.come();
    s.goOn();
    s.leave();
    expect(waitsOf(s, 1)).toBe("missed");
    s.come();
    s.add("extra", 1);
    s.pour();
    s.leave();
    expect(waitsOf(s, 1)).toBe("held");
    s.come();
    s.goOn();
    s.explain(s.state.order.why?.reasons.findIndex((r) => r.right) ?? -1);
    s.fit();
    s.leave();
    expect(waitsOf(s, 1)).toBe("placed");
    expect(
      waitsOf(
        begin(8, () => 0),
        8,
      ),
    ).toBe("whole");
  });
});
