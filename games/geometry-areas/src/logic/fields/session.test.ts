import type { GameResult } from "@brainy/game-sdk";
import { beforeEach, expect, test } from "vitest";
import pack from "../../packs/fields.json";
import type { Seen } from "../teach";
import { stepOf } from "../together";
import { stages } from "./course";
import { area } from "./field";
import type { FieldItem } from "./item";
import { type Ground, type Scene, Session, type Spot, summaryOf, taskView } from "./session";

// The whole game in the fields with no screen: the scene here only writes down what it was asked.
let said: string[] = [];
let results: GameResult[] = [];
let efforts: string[] = [];
let at: Spot | null = null;
/** The circle that was left just now. */
let left: Spot | null = null;
let way: number | null = null;
let ground: Ground | null = null;
beforeEach(() => {
  said = [];
  results = [];
  efforts = [];
  at = null;
  left = null;
  way = null;
  ground = null;
});
const scene: Scene = {
  show: (g) => {
    ground = g;
  },
  quiet: () => {},
  approach: (spot) => {
    at = spot;
  },
  get at() {
    return at;
  },
  get within() {
    return at ?? left;
  },
  toWay: (i) => {
    way = i;
  },
  get way() {
    return way;
  },
  beckon: () => said.push("beckon"),
  perform: async (spot) => void said.push(spot),
  pour: async (p) => {
    // Water never comes on a field that is folded, pushed together or pointed at.
    expect([ground?.folded, ground?.joined, ground?.shown]).toEqual([false, false, []]);
    said.push(`water ${p.grown.length}+${p.mud.length}`);
  },
  celebrate: async () => void said.push("bloom"),
  steer: () => {},
};
const start = (flat = false, seen?: Seen) => {
  const s = new Session({
    items: pack.items as FieldItem[],
    flat,
    onCue: (cue) => said.push(cue),
    onFinish: (r) => results.push(r),
    onEffort: (name) => efforts.push(name),
    random: () => 0.5,
    wait: () => Promise.resolve(),
    seen,
  });
  if (!flat) s.attach(scene);
  return s;
};
const settle = () => new Promise((done) => setTimeout(done));
const view = (s: Session) => taskView(s) as NonNullable<ReturnType<typeof taskView>>;
const written = (s: Session) =>
  view(s)
    .math?.map((t) => t.text)
    .join("");
const go = async (s: Session, spot: Spot) => {
  s.press(spot);
  s.act();
  await settle();
};
const solve = async (s: Session, n = area(s.state.item)) => {
  if (!s.state.aiming) await go(s, "aim");
  s.turn(n - s.state.amount);
  s.act();
  await settle();
};

/** Which of the ways is the right one, and one that isn't. */
const ways = (s: Session) => {
  const all = s.state.why?.reasons ?? [];
  return { right: all.findIndex((r) => r.tell === null), wrong: all.findIndex((r) => r.tell !== null) };
};

test("it opens with trees across a field, and one half turns onto the other", async () => {
  const s = start();
  expect(s.state.course.stage).toBe("half");
  expect(ground?.spots).toEqual(["aim", "fold"]);
  expect(view(s).title).toBe("כמה מנות מים צריך החצי המסומן?");
  // What is asked about stands out from the start, and the circle of the halves comes first.
  expect(ground).toMatchObject({ marked: true, next: "fold" });
  await go(s, "fold");
  expect(said).toEqual(["fold", "count"]);
  expect(ground).toMatchObject({ folded: true, next: "aim" });
  expect(view(s).text).toMatch(/שווים בדיוק/);
  await go(s, "fold");
  expect(ground?.folded).toBe(false);
});

test("from the trees to the end, two of each and no more, and the road parts can be pushed together", async () => {
  const s = start();
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    seen.push(s.state.course.stage);
    if (s.state.course.stage === "road") {
      expect(ground?.spots).toEqual(["aim", "join"]);
      await go(s, "join");
      expect(ground?.joined).toBe(true);
      expect(view(s).text).toMatch(/נצמדו למלבן אחד/);
    }
    await solve(s);
    // Once in each stage one tells how one knows it, after it was seen to bloom.
    expect(s.state.phase).toBe(i % 2 ? "right" : "why");
    if (s.state.phase === "why") s.explain(ways(s).right);
    expect(view(s)).toMatchObject({ told: "right", replay: true });
    expect(ground?.marked).toBe(false);
    // Water is seen on the field as it is.
    expect([ground?.joined, ground?.folded]).toEqual([false, false]);
    // Every kind comes twice, also when something wasn't right at once.
    s.goOn();
  }
  expect(seen).toEqual(stages.flatMap((stage) => [stage, stage]));
  expect(s.state.screen).toBe("over");
  expect(summaryOf(s.state)).toMatchObject({ title: "כל השדות פורחים", subject: "trees" });
  expect(said.filter((x) => x === "bloom")).toHaveLength(9);
});

test("who waters the whole rectangle sees it behind the trees, and twice in a row it is solved together", async () => {
  const s = start();
  const { item } = s.state;
  await solve(s, item.w * item.h);
  expect(said).toContain(`water ${area(item)}+${area(item)}`);
  expect(view(s)).toMatchObject({ told: "missed", next: "again" });
  expect(view(s).title).toBe("המים עברו גם לחצי השני.");
  s.goOn();
  expect(s.state.amount).toBe(item.w * item.h);
  await solve(s, 1);
  expect(view(s).next).toBe("together");
  s.goOn();
  for (let t = s.state.together; t && stepOf(t); t = s.state.together) s.tell(stepOf(t)?.answer ?? 0);
  s.goOn();
  expect(s.state).toMatchObject({ phase: "ask", item });
});

test("hints point at the ground first, and never say the number", async () => {
  const s = start();
  s.hint();
  expect(ground?.shown.length).toBeGreaterThan(0);
  const first = view(s).text;
  s.hint();
  expect(view(s).text).not.toBe(first);
  s.practice("cross");
  s.hint();
  const { down, across, w, h } = s.state.item;
  expect(ground?.shown).toHaveLength(w + h - 1);
  expect(ground?.shown.every(([x, y]) => x === down || y === across)).toBe(true);
});

test("a test tells nothing until its end, and then every field is watered", async () => {
  const s = start();
  s.examine("roads");
  expect(ground?.spots).toEqual(["aim"]);
  for (let i = 0; i < 5; i++) {
    await solve(s, i ? area(s.state.item) : 1);
    // After two of them one tells how it was calculated, and nothing is told about that either.
    expect(s.state.phase === "why").toBe(i === 1 || i === 3);
    if (s.state.phase === "why") {
      expect(ground?.less).toEqual({ w: false, h: false });
      s.explain(ways(s)[i === 1 ? "right" : "wrong"]);
      expect(s.state).toMatchObject({ phase: "ask", why: null });
    }
  }
  await settle();
  expect(results).toMatchObject([{ correct: 4, total: 5 }]);
  const end = summaryOf(s.state);
  // Four are right, but only one of the two was told rightly, so there is a little more to practice.
  expect(end).toMatchObject({ learned: false, subject: "roads" });
  expect(end.text).toMatch(/הסברים נכונים: 1 מתוך 2/);
  expect(end.answers.map((a) => a.right)).toEqual([false, true, true, true, true]);
});

test("water comes to the field as it really is, and after a miss the help is there again", async () => {
  const s = start();
  s.practice("road");
  s.hint();
  const roads = ground?.shown.length;
  await go(s, "join");
  // The road isn't there now, so the hint points at what is.
  expect(ground?.shown.length).toBe(area(s.state.item));
  expect(ground?.shown.length).not.toBe(roads);
  await solve(s, area(s.state.item) - 1);
  expect(said.some((x) => x.startsWith("water"))).toBe(true);
  s.goOn();
  expect(ground?.joined).toBe(true);
});

test("a wrong way to calculate is seen on the field, and another can be chosen", async () => {
  const s = start();
  await solve(s);
  const { right, wrong } = ways(s);
  s.explain(wrong);
  expect(s.state).toMatchObject({ phase: "why", why: { wrong: [wrong] } });
  expect(ground?.shown.length).toBeGreaterThan(0);
  expect(ground?.whole).toBe(true);
  // The same one again does nothing.
  s.explain(wrong);
  expect(s.state.why?.wrong).toEqual([wrong]);
  s.explain(right);
  expect(view(s).told).toBe("right");
  expect(written(s)).toMatch(/ : 2 = \d+$/);
  s.goOn();
  expect(s.state.course).toMatchObject({ stage: "half", solved: 1 });
  // It wasn't known at once, so it is asked once more with the next field.
  await solve(s);
  expect(s.state.phase).toBe("why");
});

test("the ways are circles on the ground: one goes there, sees what it measures, and chooses it with the action", async () => {
  const s = start();
  await solve(s);
  const { right, wrong } = ways(s);
  expect(ground?.ways?.reasons).toHaveLength(3);
  expect(ground?.ways?.wrong).toEqual([]);
  // Nobody stands in one yet, so the action only shows where they are.
  expect(s.ready).toBe(false);
  s.act();
  expect(said.at(-1)).toBe("beckon");
  s.choose(wrong);
  s.arrive();
  expect(s.state).toMatchObject({ phase: "why", why: { seen: wrong, wrong: [] } });
  expect(s.ready).toBe(true);
  s.act();
  expect(s.state.why?.wrong).toEqual([wrong]);
  expect(written(s)).toMatch(/ = \d+$/);
  // What was tried can't be chosen again.
  expect(s.ready).toBe(false);
  s.choose(right);
  s.arrive();
  expect(ground?.trace?.marks.length).toBeGreaterThan(1);
  s.act();
  expect(view(s).told).toBe("right");
  expect(ground?.ways ?? null).toBeNull();
  const { again } = s.state;
  s.retrace();
  expect(s.state.again).toBe(again + 1);
});

test("the same field again, and what was reached stays", async () => {
  const s = start();
  for (let i = 0; i < 2; i++) {
    await solve(s);
    if (s.state.phase === "why") s.explain(ways(s).right);
    if (!i) s.goOn();
  }
  const { item, id } = s.state;
  expect(view(s).next).toBe("stage");
  s.replay();
  expect(s.state).toMatchObject({ phase: "ask", item, id: id + 1, amount: 0 });
  await solve(s, 1);
  s.goOn();
  await solve(s);
  expect(view(s)).toMatchObject({ told: "right", next: "stage", replay: true });
  s.goOn();
  expect(s.state.course.stage).toBe("road");
});

test("a hint writes one less on the length that a road took from, and on both when there are two", async () => {
  const s = start();
  expect(ground?.less).toEqual({ w: false, h: false });
  for (const stage of ["road", "cross"] as const) {
    s.practice(stage);
    expect(ground?.less).toEqual({ w: false, h: false });
    s.hint();
    const { down, across } = s.state.item;
    expect(ground?.less).toEqual({ w: down !== undefined, h: across !== undefined });
  }
  expect(ground?.less).toEqual({ w: true, h: true });
});

test("the first time in a stage the explorer solves one alone, and then it is the player's turn", async () => {
  const had = new Set<string>(["cross"]);
  const s = start(false, { has: (x) => had.has(x), add: (x) => void had.add(x) });
  const mine = s.state.demo?.back.item;
  expect(view(s)).toMatchObject({ demo: { step: 0, of: 5 }, next: "step" });
  expect(s.open).toBe(false);
  // Nothing goes on by itself, however long one reads.
  await settle();
  await settle();
  expect(s.state.demo?.index).toBe(0);
  s.turnPage(-1);
  expect(s.state.demo?.index).toBe(0);
  s.turnPage(1);
  await settle();
  s.turnPage(1);
  await settle();
  expect([s.state.demo?.index, ground?.folded]).toEqual([2, true]);
  // Back: the ground is as that step found it, and then it is shown again.
  s.turnPage(-1);
  await settle();
  expect([s.state.demo?.index, ground?.folded]).toEqual([1, false]);
  // Pressed twice while something still moves: it comes when that was seen.
  s.turnPage(1);
  s.turnPage(1);
  expect(s.state.demo?.index).toBe(2);
  await settle();
  expect([s.state.demo?.index, ground?.folded]).toEqual([3, true]);
  s.turnPage(1);
  expect(view(s)).toMatchObject({ demo: { step: 4, of: 5 }, next: "start" });
  await settle();
  s.turnPage(1);
  expect(s.state.demo?.index).toBe(4);
  expect(ground?.poured?.grown).toHaveLength(10);
  // Back from the water the field is dry again, and the half still lies on the other one.
  s.turnPage(-1);
  await settle();
  expect([ground?.poured, ground?.folded, ground?.amount]).toEqual([null, true, 0]);
  s.turnPage(1);
  await settle();
  expect(said).toEqual(expect.arrayContaining(["fold", "turn", "water 10+0", "right", "bloom"]));
  expect(view(s).next).toBe("start");
  expect(written(s)).toBe("5 × 4 : 2 = 10");
  // Then the player's own field, as it was.
  s.start();
  expect(s.state).toMatchObject({ phase: "ask", item: mine, amount: 0, demo: null });
  expect(had.has("half")).toBe(true);
  // One can always ask for it, and leave it with the way back.
  s.watch();
  expect(s.deep).toBe(true);
  s.back();
  expect(s.state).toMatchObject({ phase: "ask", item: mine });
  // It was seen here, so it doesn't come by itself.
  s.practice("cross");
  expect(s.state.phase).toBe("ask");
  // In a test there is none.
  s.examine("trees");
  expect(s.canWatch).toBe(false);
  s.watch();
  expect(s.state.phase).toBe("ask");
});

test("a demonstration that is cut in the middle comes again, and leaves nothing behind", async () => {
  const s = start(false, { has: () => false, add: () => {} });
  const mine = s.state.demo?.back.item;
  s.attach(null);
  expect(s.state).toMatchObject({ phase: "ask", item: mine });
  s.attach(scene);
  expect(s.state.phase).toBe("demo");
  s.practice("road");
  expect(s.state).toMatchObject({ phase: "demo", course: { stage: "road" } });
});

test("an effort is another way that worked, one without the hint, or knowing why, and never a number by luck", async () => {
  const s = start();
  const { item } = s.state;
  // The same wrong number twice is one try, and the right one after it is another way.
  await solve(s, item.w * item.h);
  s.goOn();
  await solve(s, item.w * item.h);
  s.goOn();
  for (let t = s.state.together; t && stepOf(t); t = s.state.together) s.tell(stepOf(t)?.answer ?? 0);
  s.goOn();
  expect(efforts).toEqual([]);
  await solve(s);
  expect(efforts).toEqual(["other-way"]);
  // The wrong way first tells nothing, and the right one at once does.
  const { right, wrong } = ways(s);
  s.explain(wrong);
  s.explain(right);
  expect(efforts).toEqual(["other-way"]);
  // It was solved with help before, and now it is solved alone.
  s.goOn();
  expect(s.state.course.stage).toBe("half");
  await solve(s);
  expect(efforts).toEqual(["other-way", "without-hint"]);
  s.explain(ways(s).right);
  expect(efforts).toEqual(["other-way", "without-hint", "knows-why"]);
  // Once more only because it is fun is no new effort.
  s.replay();
  await solve(s);
  expect(efforts).toHaveLength(3);
});

test("whoever only tries number after number made no effort, and neither is there one in a test", async () => {
  const s = start();
  for (const n of [1, 2, 3, 4]) {
    await solve(s, n);
    s.goOn();
    for (let t = s.state.together; t && stepOf(t); t = s.state.together) s.tell(stepOf(t)?.answer ?? 0);
    if (s.state.phase === "together") s.goOn();
  }
  await solve(s);
  expect(s.state.phase).toBe("why");
  expect(efforts).toEqual([]);
  s.examine("trees");
  for (let i = 0; i < 5; i++) {
    await solve(s, i ? area(s.state.item) : 1);
    if (s.state.phase === "why") s.explain(ways(s).right);
    await settle();
  }
  expect(results).toHaveLength(1);
  expect(efforts).toEqual([]);
});
