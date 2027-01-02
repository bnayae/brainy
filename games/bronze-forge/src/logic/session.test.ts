import { type CardSet, cardProblems } from "@brainy/game-sdk";
import { describe, expect, test } from "vitest";
import game from "../index";
import cards from "../packs/cards.json";
import stories from "../packs/stories.json";
import {
  answer,
  judge,
  type Kept,
  keptOf,
  lay,
  nothing,
  PAIR,
  plates,
  type Script,
  Session,
  soFar,
  story,
} from "./index";

const [bronze] = (game.packs[0]?.items ?? []) as unknown as [Script];
const begin = (kept: Kept = nothing, had: string[] = [], saved?: unknown) => {
  const seen = { kept: [] as Kept[], cards: [...had], moments: [] as string[], results: [] as unknown[] };
  const s = new Session({
    scripts: game.packs[0]?.items ?? [],
    kept,
    saved,
    keep: (k) => seen.kept.push(k),
    onMoment: (m) => seen.moments.push(m),
    has: (c) => seen.cards.includes(c),
    give: (c) => seen.cards.push(c),
    onFinish: (r) => seen.results.push(r),
    random: () => 0.4,
    now: () => 0,
  });
  s.come();
  return { s, seen };
};
/** Plays one order as it should be, up to the plate on the giant. */
/** Through the trial of the two plates, where there is one. */
const tries = (s: Session) => {
  s.guess("cooled");
  s.weighed();
  s.goOn();
  s.goOn();
};
const make = (s: Session) => {
  const { order } = s.state;
  for (const k of order.know ?? []) {
    s.pick(k.right);
    s.known();
  }
  tries(s);
  const want = answer(bronze, order.ask);
  s.add("base", want.base - s.state.mix.base);
  s.add("extra", want.extra - s.state.mix.extra);
  s.pour();
  s.cast();
  s.goOn();
  s.explain(order.why?.reasons.findIndex((r) => r.right) ?? -1);
  s.fit();
  s.fitted();
};

describe("bronze", () => {
  test.each([
    [9, 1],
    [18, 2],
    [27, 3],
  ])("%i copper and %i tin is good bronze", (copper, tin) => {
    expect(judge(bronze, { total: copper + tin }, { base: copper, extra: tin })).toMatchObject({
      cast: "good",
      right: true,
    });
  });
  test("without tin it bends, and with too much it rings and cracks", () => {
    expect(judge(bronze, { total: 10 }, { base: 10, extra: 0 })).toMatchObject({
      cast: "soft",
      much: 1,
      right: false,
    });
    expect(judge(bronze, { total: 10 }, { base: 8, extra: 2 })).toMatchObject({ cast: "brittle", much: 1 });
    // Nearly right is only a little wrong.
    expect(judge(bronze, { base: 18 }, { base: 19, extra: 2 }).much).toBeLessThan(0.3);
  });
  test("the right ratio in the wrong amount is told apart", () => {
    expect(judge(bronze, { total: 20 }, { base: 9, extra: 1 })).toMatchObject({
      cast: "good",
      size: "less",
      right: false,
    });
    expect(judge(bronze, { total: 20 }, { base: 27, extra: 3 })).toMatchObject({
      size: "more",
      right: false,
    });
  });
  test("every bar lies on the bench, and not two in one place", () => {
    for (const sets of [true, false])
      for (const [copper, tin] of [
        [9, 1],
        [18, 0],
        [45, 5],
        [45, 12],
        [0, 12],
        [13, 4],
      ] as const) {
        const all = lay(bronze, { base: copper, extra: tin }, sets);
        expect(all).toHaveLength(copper + tin);
        expect(new Set(all.map((b) => `${b.x.toFixed(3)} ${b.z.toFixed(3)}`)).size).toBe(copper + tin);
        for (const b of all) {
          expect(Math.abs(b.x) + 0.23 * b.size).toBeLessThan(1.45);
          expect(Math.abs(b.z) + 0.1 * b.size).toBeLessThan(0.86);
        }
      }
  });
});

describe("the orders", () => {
  test("they finish the giant, each plate once and in its order", () => {
    expect(bronze.orders.filter((o) => o.use === "build").map((o) => o.plate)).toEqual([...plates]);
  });
  test("the right reason isn't always in the same place", () => {
    const at = bronze.orders.flatMap((o) => (o.why ? [o.why.reasons.findIndex((r) => r.right)] : []));
    expect(new Set(at).size).toBe(3);
  });
  test("the stories and the cards fit their form", () => {
    expect(stories.map((s) => story.parse(s).id)).toEqual(["hephaestus", "talos", "cyclopes", "prometheus"]);
    const set = {
      ...cards,
      cards: cards.cards.map((c) => ({ ...c, picture: "there" })),
    } as unknown as CardSet;
    expect(cardProblems(set)).toEqual([]);
    // Every story has its card, and every card comes from one of the plates.
    const all = cards.cards.map((c) => c.id).sort();
    expect(stories.map((s) => `greece/${s.id}`).sort()).toEqual(all);
    expect(bronze.orders.flatMap((o) => ("card" in o ? [o.card] : [])).sort()).toEqual(all);
  });
});

describe("a visit", () => {
  test("the plate waits on the anvil until the player strikes, and one may leave it there", () => {
    const { s } = begin({ made: 1 });
    s.add("base", 9);
    s.add("extra", 1);
    s.strike();
    expect(s.state).toMatchObject({ phase: "mix", struck: false });
    s.pour();
    expect(s.busy).toBe(true);
    s.poured();
    expect(s.state).toMatchObject({ phase: "strike", struck: false });
    expect(s.busy).toBe(false);
    expect(s.begun).toMatchObject({ mix: { base: 9, extra: 1 } });
    s.strike();
    expect(s.state.struck).toBe(true);
    expect(s.busy).toBe(true);
    s.cast();
    expect(s.state).toMatchObject({ phase: "told", missed: false });
    // Another one, and this time nobody strikes.
    const { s: t } = begin({ made: 1 });
    t.add("base", 5);
    t.pour();
    t.poured();
    t.leave();
    expect(t.state).toMatchObject({ open: false, phase: "told", mix: { base: 5, extra: 0 } });
  });
  test("what doesn't work can be changed and tried again, and nothing is lost", () => {
    const { s } = begin({ made: 1 });
    s.add("base", 9);
    s.pour();
    expect(s.state).toMatchObject({ phase: "pour", verdict: { cast: "soft" } });
    s.cast();
    s.goOn();
    expect(s.state).toMatchObject({ phase: "mix", mix: { base: 9, extra: 0 }, made: 1, missed: true });
    s.add("extra", 1);
    s.pour();
    s.cast();
    s.goOn();
    expect(s.state).toMatchObject({ phase: "why", missed: false });
    // A right answer isn't enough: the plate waits for the reason.
    s.fit();
    expect(s.state.phase).toBe("why");
    s.explain(1);
    expect(s.state.why).toEqual({ picked: 1, wrong: [1] });
    s.explain(0);
    s.fit();
    s.fitted();
    expect(s.plates).toEqual(["foot", "shin"]);
  });
  test("the bars are told apart first, and a wrong one can't be pressed twice", () => {
    const { s } = begin();
    s.pick("gold");
    s.pick("gold");
    expect(s.state.know).toEqual({ at: 0, wrong: ["gold"], right: false });
    s.known();
    expect(s.state.know.at).toBe(0);
    s.pick("copper");
    s.known();
    expect(s.state.know).toEqual({ at: 1, wrong: [], right: false });
  });
  test("what was given stays", () => {
    const { s } = begin({ made: 2 });
    tries(s);
    s.add("base", 5);
    s.add("extra", -3);
    s.add("extra", 99);
    expect(s.state.mix).toEqual({ base: 18, extra: 12 });
  });
  test("before the third plate one guesses which of two bends more, and no guess is a mistake", () => {
    for (const guess of PAIR) {
      const { s } = begin({ made: 2 });
      s.come();
      expect(s.state.phase).toBe("trial");
      // Nothing goes on before one guessed, and nothing is poured.
      s.goOn();
      s.weighed();
      s.pour();
      expect(s.state.trial).toEqual({ at: "guess", guess: null });
      s.choice?.pick(PAIR.indexOf(guess));
      expect([s.choice, s.busy, s.state.trial]).toEqual([null, true, { at: "load", guess }]);
      // Whoever walks away in the middle comes back to what came of it.
      s.leave();
      s.come();
      expect(s.state.trial).toEqual({ at: "seen", guess });
      expect(soFar(s.state).wrong).toBe(0);
      s.goOn();
      expect(s.state.trial.at).toBe("look");
      s.goOn();
      expect(s.state.phase).toBe("mix");
    }
    // Once the giant is whole it doesn't come again, and not in a test.
    for (let i = 0; i < 8; i++) expect(begin({ made: 8 }, [], undefined).s.state.phase).toBe("mix");
  });
  test("eight plates finish the giant, four cards come on the way, each once, and all of it is kept", () => {
    const { s, seen } = begin();
    const came: (string | null)[] = [];
    for (let i = 0; i < 8; i++) {
      if (i) s.goOn();
      make(s);
      came.push(s.state.card);
      s.seen();
    }
    expect(came.map((c) => c?.slice(7) ?? "")).toEqual([
      "hephaestus",
      "",
      "",
      "cyclopes",
      "",
      "",
      "prometheus",
      "talos",
    ]);
    expect(s.whole).toBe(true);
    expect(seen.kept.at(-1)).toEqual({ made: 8 });
    expect(seen.moments).toEqual([...plates]);
    s.goOn();
    make(s);
    expect(s.state.made).toBe(8);
    s.again();
    expect(seen.kept.at(-1)).toMatchObject({ made: 0 });
    // The giant is built again, and no card comes twice.
    make(s);
    expect(s.state.card).toBeNull();
    expect(seen.cards).toHaveLength(4);
  });
  test("a test has one try for each order, no hints, and changes nothing of the giant", () => {
    const { s, seen } = begin({ made: 3 });
    s.examine();
    const { count } = s.state.test as { count: number };
    for (let i = 0; i < count; i++) {
      s.hint();
      expect(s.state.hints).toBe(0);
      const want = answer(bronze, s.state.order.ask);
      s.add("base", want.base - s.state.mix.base);
      s.add("extra", (i === 0 ? want.extra + 1 : want.extra) - s.state.mix.extra);
      if (i === 0 && s.given.includes("extra")) s.add("base", 1);
      s.pour();
      s.cast();
      s.goOn();
    }
    expect(s.state.phase).toBe("over");
    expect(seen.results).toEqual([{ correct: count - 1, total: count, durationMs: 0 }]);
    expect(s.state.made).toBe(3);
    s.leave();
    expect(s.state).toMatchObject({ open: false, test: null });
  });
  test("whatever was kept on the device, the game opens", () => {
    for (const v of [null, 3, "x", {}, { made: -4 }, { made: 99 }])
      expect(() => begin(keptOf(v, 8))).not.toThrow();
    expect(keptOf({ made: 99, old: 1 }, 8)).toEqual({ made: 8 });
  });
});

describe("walking away", () => {
  test("what is only being shown is over at once, and the plate isn't lost", () => {
    const { s } = begin({ made: 1 });
    const want = answer(bronze, s.state.order.ask);
    s.add("base", want.base - s.state.mix.base);
    s.add("extra", want.extra - s.state.mix.extra);
    s.pour();
    s.leave();
    expect(s.state).toMatchObject({ open: false, phase: "told" });
    s.come();
    s.goOn();
    s.explain(s.state.order.why?.reasons.findIndex((r) => r.right) ?? -1);
    s.fit();
    s.leave();
    expect(s.state).toMatchObject({ open: false, made: 2 });
    expect(s.state.phase).not.toBe("fit");
  });
  test("an order in the middle waits, also after the app was closed, and only the very same one", () => {
    const { s } = begin({ made: 1 });
    expect(s.begun).toBeNull();
    s.add("extra", 3);
    s.hint();
    const saved = JSON.parse(JSON.stringify(s.begun));
    expect(begin({ made: 1 }, [], saved).s.state).toMatchObject({ mix: { extra: 3 }, hints: 1 });
    expect(begin({ made: 2 }, [], saved).s.state.hints).toBe(0);
    for (const odd of [null, 7, "x", { ...saved, mix: { base: -4, extra: 9999 } }, { order: saved.order }])
      expect(() => begin({ made: 1 }, [], odd)).not.toThrow();
  });
});

test("whoever listens hears how it goes: what was right, what wasn't, and that a plate is ready", () => {
  const { s } = begin({ made: 1 });
  const { order } = s.state;
  s.add("base", 1);
  s.add("extra", 9);
  s.pour();
  s.cast();
  expect(s.state.verdict?.right).toBe(false);
  expect(soFar(s.state)).toMatchObject({ wrong: 1, right: 0, over: false, at: order.id });
  s.goOn();
  expect(soFar(s.state)).toMatchObject({ wrong: 0, right: 0 });
  make(s);
  expect(soFar(s.state)).toMatchObject({ wrong: 0, right: 1, over: true });
  s.goOn();
  expect(soFar(s.state)).toMatchObject({ right: 0, over: false });
});
