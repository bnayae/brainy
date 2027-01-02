// @vitest-environment node
import { expect, test } from "vitest";
import game from "../index";
import words from "../packs/origin.json";
import { answer, type Kept, keptOf, Session } from ".";
import { cluesOf, rightOf } from "./origin";

const begin = (
  kept: Kept,
  { ore = false, there = true, saved = undefined as unknown, random = Math.random } = {},
) => {
  const bag = { ore, asked: 0, kept: [] as Kept[], moments: [] as string[] };
  const s = new Session({
    scripts: game.packs[0]?.items ?? [],
    kept,
    saved,
    keep: (k) => bag.kept.push(k),
    onFinish: () => {},
    onMoment: (m) => bag.moments.push(m),
    has: () => true,
    give: () => {},
    random,
    mine: {
      there: () => there,
      ore: () => bag.ore,
      took: () => {
        bag.ore = false;
      },
      wants: () => {
        bag.asked++;
      },
    },
  });
  s.come();
  return { s, bag };
};
const right = (s: Session) => s.choice?.pick((s.state.origin?.of ?? []).findIndex(rightOf));

test("it is asked once there is bronze, between two plates, and the work waits behind it as it was", () => {
  expect(begin({ made: 0 }).s.state.phase).toBe("know");
  expect(begin({ made: 1 }, { there: false }).s.state.phase).toBe("mix");
  const { s, bag } = begin({ made: 1 });
  expect(s.state).toMatchObject({ phase: "origin", origin: { at: "where" } });
  const { order } = s.state;
  for (const wrong of ["sea", "forest"] as const) {
    s.choice?.pick(s.state.origin?.of.indexOf(wrong) ?? -1);
    expect(s.state.origin?.right).toBe(false);
  }
  expect(s.choice?.wrong).toHaveLength(2);
  right(s);
  s.on();
  expect(s.state.origin?.at).toBe("stone");
  s.on();
  expect(s.state).toMatchObject({ origin: { at: "open" }, found: 1 });
  expect(bag).toMatchObject({ asked: 1, kept: [{ made: 1, found: 1 }], moments: ["malachite"] });
  s.on();
  expect(s.state).toMatchObject({ phase: "mix", origin: null, order });
});
test("nobody in the middle of a plate is stopped", () => {
  const saved = { order: "belly", mix: { base: 27, extra: 2 }, hints: 0 };
  const { s } = begin({ made: 3 }, { saved });
  expect(s.state).toMatchObject({ phase: "mix", mix: { extra: 2 } });
  expect(s.asks).toBeNull();
});
test("whoever goes away in the middle finds the question, and an opening that was seen stays", () => {
  const { s } = begin({ made: 2 });
  s.choice?.pick(s.state.origin?.of.indexOf("sea") ?? -1);
  s.peek("jug");
  s.leave();
  expect(s.state).toMatchObject({ open: false, origin: { at: "where", look: null } });
  s.come();
  expect(s.choice?.wrong).toHaveLength(1);
  right(s);
  s.on();
  s.leave();
  expect(s.state).toMatchObject({ open: false, phase: "trial", origin: null, found: 1 });
  // Without stones there is nothing to ask.
  s.come();
  expect(s.state.phase).toBe("trial");
});
test("what was brought becomes a bar, and only then one asks about tin", () => {
  const { s, bag } = begin({ made: 2, found: 1 }, { ore: true });
  expect(s.state.origin?.at).toBe("ore");
  s.smelt();
  expect(s.busy).toBe(true);
  s.melted();
  expect(bag.ore).toBe(false);
  expect(s.state).toMatchObject({ origin: { at: "tin" }, found: 2 });
  s.choice?.pick(s.state.origin?.of.indexOf("here") ?? -1);
  right(s);
  expect(bag.kept.at(-1)).toEqual({ made: 2, found: 3 });
  s.on();
  expect(s.state.phase).toBe("trial");
  // It is over, also for the next plates.
  s.leave();
  s.come();
  expect(s.state.phase).toBe("trial");
});
test("what one chooses from comes in another order each time", () => {
  const orders = new Set(Array.from({ length: 60 }, () => begin({ made: 1 }).s.state.origin?.of.join()));
  expect(orders.size).toBe(6);
});
test("what is asked never says what is right, and neither does what lies there to look at, nor the help", () => {
  const { where, clues, tin, guide } = words;
  const before = [where.title, where.more, where.choices.sea.title, where.choices.sea.more];
  const all = [...before, where.choices.forest.more, clues.stone.more, clues.jug.more, ...guide].join(" ");
  expect(all).not.toMatch(/מתחת|אדמה|חוצב|מכרה|מלכיט/);
  expect([tin.title, tin.more, tin.choices.here.more, clues.tinstone.more].join(" ")).not.toMatch(
    /מרחוק|ספינ/,
  );
  for (const at of ["where", "tin"] as const)
    for (const clue of cluesOf(at).clues) expect(words.clues).toHaveProperty(clue);
});
test("what was kept is checked", () => {
  expect(keptOf({ made: 3, found: 9 }, 8)).toEqual({ made: 3, found: 3 });
  expect(keptOf({ made: 3, found: "x" }, 8)).toEqual({ made: 3 });
});
test("from one material to the next nothing comes between, and whoever comes to the bench is still asked", () => {
  const plates = (game.packs[0]?.items[0]?.orders ?? []).filter((o) => o.use === "build").length;
  let there = false;
  const one = new Session({
    scripts: game.packs[0]?.items ?? [],
    kept: { made: plates },
    keep: () => {},
    onFinish: () => {},
    onMoment: () => {},
    has: () => true,
    give: () => {},
    random: () => 0.3,
    mine: { there: () => there, ore: () => false, took: () => {}, wants: () => {} },
  });
  one.come();
  there = true;
  const before = one.state.script.id;
  for (let i = 0; i < 40 && one.state.phase !== "done"; i++) {
    const { phase, order, mix, script } = one.state;
    if (phase === "mix") {
      const want = answer(script, order.ask);
      for (const part of ["base", "extra"] as const) one.add(part, want[part] - mix[part]);
      one.pour();
    } else if (phase === "pour") one.poured();
    else if (phase === "strike") {
      one.strike();
      one.cast();
    } else if (phase === "told") one.goOn();
    else if (phase === "try") {
      one.choice?.pick(0);
      one.strike();
      one.shown();
      one.goOn();
    } else if (phase === "why") {
      one.explain(order.why?.reasons.findIndex((r) => r.right) ?? 0);
      one.fit();
    } else if (phase === "fit") one.fitted();
  }
  expect(one.state.phase).toBe("done");
  one.goOn();
  expect(one.state.script.id).not.toBe(before);
  expect(one.state).toMatchObject({ phase: "mix", origin: null });
  one.leave();
  one.come();
  expect(one.state).toMatchObject({ phase: "origin", origin: { at: "where" } });
});
test("whoever comes to the bench from the menu is asked too, as long as the giant isn't whole", () => {
  const { s } = begin({ made: 1 });
  s.leave();
  s.practise();
  expect(s.state).toMatchObject({ open: true, phase: "origin", origin: { at: "where" } });
  const whole = begin({ made: 8 }).s;
  whole.practise();
  expect(whole.state).toMatchObject({ open: true, origin: null });
});
