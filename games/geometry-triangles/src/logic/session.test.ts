import type { GameResult } from "@brainy/game-sdk";
import { beforeEach, expect, test } from "vitest";
import triangles from "../packs/triangles.json";
import { answerOf, type Item, type Shape } from "./item";
import { type Round, taskOf } from "./round";
import { type How, type Scene, Session, taskView } from "./session";
import { summaryOf } from "./summary";
import { biggest, type Together } from "./together";
import { kindOf } from "./triangle";

// The whole game with no screen, no street and no React: the scene here only writes down what it was asked.
let said: string[] = [];
let results: GameResult[] = [];
let reach: (() => void) | null = null;
let stands = -1;
/** The circle that was left just now. */
let left = -1;
let circles = true;
beforeEach(() => {
  said = [];
  results = [];
  reach = null;
  stands = -1;
  left = -1;
});
const scene = (slow = false): Scene => ({
  show: (task, marks) => said.push(`show ${task.stand} ${marks.map((m) => m ?? "-").join(" ")}`),
  mark: (i, m) => m && said.push(`mark ${i} ${m}`),
  quiet: () => {},
  approach: (i) => said.push(`approach ${i}`),
  explain: async (i) => {
    if (i !== null) said.push(`explain ${i}`);
  },
  get chosen() {
    return stands;
  },
  get within() {
    return stands < 0 ? left : stands;
  },
  floor: (floor) => floor && said.push(`floor ${floor.words.map((w) => w ?? "-").join(", ")}`),
  beckon: () => said.push("beckon"),
  settle: (on) => {
    circles = !on;
  },
  perform: (i, act) => {
    said.push(`perform ${i} ${act ?? "any"}`);
    return slow ? new Promise((done) => (reach = done)) : Promise.resolve();
  },
  steer: (x, y) => (x || y) && said.push(`steer ${x} ${y}`),
  cheer: () => said.push("cheer"),
});
const start = (how: How, flat = false) =>
  new Session({
    items: triangles.items as Item[],
    how,
    flat,
    onHow: () => {},
    onCue: (cue) => said.push(cue),
    onFinish: (r) => results.push(r),
    onLeave: () => said.push("left"),
    random: () => 0.5,
    wait: () => Promise.resolve(),
  });
const settle = () => new Promise((done) => setTimeout(done));
const view = (s: Session) => taskView(s) as NonNullable<ReturnType<typeof taskView>>;
const task = (s: Session) => taskOf(s.state.round as Round);
const wrong = (s: Session) => [0, 1, 2].filter((i) => i !== answerOf(task(s))) as [number, number];

test("a practice from landing in it to the summary, with two misses and solving together", async () => {
  const s = start("watch");
  s.attach(scene());
  s.begin("practice");
  expect(said.at(-1)).toBe("show roof - - -");
  said = [];
  expect(view(s)).toMatchObject({ done: 0, total: 5, told: null, hints: 0 });
  // The mark is told to whoever can't see it, and it says nothing about the kind.
  expect(view(s).marked).toMatch(/על כל גג מסומנת הזווית הגדולה/);
  expect(view(s).marked).not.toMatch(/ישר|קהה|חד/);
  s.hint();
  s.hint();
  s.hint();
  expect(view(s)).toMatchObject({ hints: 2, help: { hint: false, steps: true, missed: false } });
  expect(view(s).text).toMatch(/הזווית המסומנת/);

  const [a, b] = wrong(s);
  s.press(a);
  expect(s.open).toBe(false);
  await settle();
  expect(view(s)).toMatchObject({ told: "shown", next: "again", proven: a, hints: null });
  expect(view(s).things[a]).toMatchObject({ mark: "wrong", free: false });
  // The steps of how one tells the kinds apart are always there, and the round waits.
  expect(view(s).help).toEqual({ hint: false, steps: true, alone: false, missed: true });
  s.learn();
  s.back();
  s.goOn();
  s.press(a); // the marked one can't be chosen again
  expect(s.open).toBe(true);
  s.press(b);
  await settle();
  expect(view(s).next).toBe("together");
  s.goOn();

  const angles = s.state.together?.angles as Shape["angles"];
  expect(kindOf(angles)).toBe(task(s).ask);
  const big = angles.indexOf(Math.max(...angles));
  s.tell((big + 1) % 3);
  expect(s.state.together).toMatchObject({ step: "where", again: true });
  s.tell(big);
  s.tell(kindOf(angles));
  expect(s.state.together?.step).toBe("done");
  s.goOn();
  expect(s.state.together).toBeNull();
  expect(view(s).things.every((t) => t.mark === null && t.free)).toBe(true);

  for (let i = 0; i < 5; i++) {
    s.press(answerOf(task(s)));
    await settle();
    expect(view(s)).toMatchObject({ told: "right", next: i === 4 ? "summary" : "task", done: i + 1 });
    s.goOn();
  }
  expect(s.state.screen).toBe("over");
  expect(said.at(-1)).toBe("cheer");
  expect(results).toEqual([]);
  expect(summaryOf(s.state.round as Round)).toMatchObject({ test: false, next: "test", answers: [] });
});

test("a test says nothing about an answer until the end, and only a test is a score", async () => {
  const s = start("solve");
  s.begin("test");
  for (let i = 0; i < 5; i++) {
    expect(view(s)).toMatchObject({ hints: null, told: null, text: undefined });
    s.press(i < 2 ? wrong(s)[0] : answerOf(task(s)));
    await settle();
  }
  expect(said).toEqual(Array(5).fill("saved"));
  expect(results).toEqual([expect.objectContaining({ correct: 3, total: 5 })]);
  const end = summaryOf(s.state.round as Round);
  expect(end).toMatchObject({ test: true, next: "practice" });
  expect(end.answers.map((a) => !!a.chosen)).toEqual([true, true, false, false, false]);
});

test("standing in a circle the action answers, and outside of them it is told where to go", async () => {
  const s = start("do");
  s.begin("practice");
  s.act(); // the street isn't there yet
  expect(said).toEqual([]);
  s.attach(scene());
  s.press(2);
  s.steer(1, 0);
  expect(s.ready).toBe(false);
  s.act();
  expect(said).toEqual(["show roof - - -", "approach 2", "steer 1 0", "beckon"]);
  expect(view(s).text).toMatch(/העיגולים/);
  stands = wrong(s)[0];
  s.enter();
  expect(view(s).text).not.toMatch(/העיגולים/);
  expect(s.ready).toBe(true);
  s.act();
  s.steer(0, 1); // not while an answer is on its way
  await settle();
  expect(said).toContain(`perform ${stands} send`);
  expect(said).not.toContain("steer 0 1");
  s.goOn();
  // Still in the circle of the one that was just checked.
  expect(s.open).toBe(true);
  expect(s.ready).toBe(false);
  // The feet were faster than the hand: the press still belongs to the circle that was left just now.
  const late = start("do");
  late.begin("practice");
  late.attach(scene());
  stands = -1;
  left = answerOf(task(late));
  late.act();
  await settle();
  expect(late.state.round.phase).toBe("right");
});

test("running up to a triangle and touching it is an answer too, only for who plays by doing", async () => {
  const s = start("do");
  s.attach(scene());
  s.begin("practice");
  const right = answerOf(task(s));
  s.touch(right);
  await settle();
  expect(said).toContain(`perform ${right} touch`);
  expect(view(s)).toMatchObject({ told: "right" });
  expect(view(s).title).not.toMatch(/\d/);
  s.goOn();
  s.setHow("watch");
  s.touch(answerOf(task(s)));
  await settle();
  expect(view(s).told).toBeNull();
});

test("another way of playing in the middle keeps the progress, and leaving forgets an answer on its way", async () => {
  const s = start("watch");
  s.attach(scene());
  s.begin("practice");
  const [a] = wrong(s);
  s.press(a);
  await settle();
  s.toggleMenu();
  expect(s.open).toBe(false);
  s.setHow("solve");
  s.attach(null);
  expect(view(s)).toMatchObject({ told: "shown", proven: a });
  s.setHow("watch");
  s.attach(scene(true));
  expect(said.at(-1)).toBe(`show roof ${[0, 1, 2].map((i) => (i === a ? "wrong" : "-")).join(" ")}`);
  s.goOn();
  s.press(answerOf(task(s)));
  s.begin("practice");
  reach?.();
  await settle();
  expect(s.state.round.answers).toEqual([]);
  expect(s.open).toBe(true);
  // Going back closes what is open, one at a time, and leaves only when nothing is.
  s.toggleMenu();
  expect(s.deep).toBe(true);
  s.back();
  s.learn();
  expect(view(s).steps).toMatchObject({ step: 0 });
  s.back();
  expect(s.deep).toBe(false);
  expect(s.open).toBe(true);
  expect(said).not.toContain("left");
  s.back();
  expect(said.at(-1)).toBe("left");
});

test("without a scene everything is solved on paper", () => {
  const s = start("do", true);
  expect(s.how).toBe("solve");
  s.begin("practice");
  expect(s.open).toBe(true);
});

test("one lands in the first task, and a round that wasn't touched gives its tasks back", () => {
  const s = start("do");
  const { items } = s.state.round;
  expect(s.state).toMatchObject({ screen: "play", round: { stage: "practice", index: 0 } });
  s.begin("practice");
  expect(s.state.round.items).toEqual(items);
});

test("how to play is there for every question, and not once something was told", async () => {
  const s = new Session({
    items: triangles.items as Item[],
    how: "watch",
    flat: false,
    onHow: () => {},
    onCue: () => {},
    onFinish: () => {},
    random: () => 0.5,
  });
  s.attach(scene());
  expect(view(s).howTo?.go.touch).toMatch(/^לוחצים/);
  s.setHow("do");
  expect(view(s).howTo?.go.touch).toMatch(/^רצים/);
  stands = answerOf(task(s));
  s.act();
  await settle();
  expect(view(s).howTo).toBeNull();
  s.goOn();
  expect(view(s).howTo?.go.touch).toMatch(/^רצים/);
  s.goFlat();
  expect(view(s).howTo).toBeNull();
  s.back(); // the first screen of the app: nowhere to go
  expect(s.state.screen).toBe("play");
});

test("nobody is ever stuck: one can walk and leave after every answer", async () => {
  const s = start("do");
  s.attach(scene());
  s.begin("practice");
  const walk = () => {
    said = [];
    s.steer(1, 0);
    s.steer(0, 0);
    return said.includes("steer 1 0");
  };
  const answer = async (i: number) => {
    stands = i;
    s.act();
    await settle();
  };
  const [a, b] = wrong(s);
  await answer(a);
  expect(view(s).told).toBe("shown");
  expect(walk()).toBe(true);
  expect(circles).toBe(true);
  // Coming into another circle is another try, and what was checked stays checked.
  s.enter();
  expect(s.state.round).toMatchObject({ phase: "ask", misses: [a] });
  await answer(b);
  s.moveOn();
  expect(s.state.round).toMatchObject({ phase: "ask", misses: [] });
  await answer(answerOf(task(s)));
  expect(view(s).told).toBe("right");
  expect(circles).toBe(false);
  expect(walk()).toBe(true);
  expect(view(s).told).toBe("right");
  s.moveOn();
  expect(s.state.round).toMatchObject({ phase: "ask", index: 1 });
  expect(circles).toBe(true);
});

test("a practice waits for another day, and what doesn't fit any more is left out", async () => {
  const again = (saved: unknown) =>
    new Session({
      items: triangles.items as Item[],
      how: "do",
      flat: true,
      onHow() {},
      onCue() {},
      onFinish() {},
      saved,
    });
  const s = start("watch");
  s.attach(scene());
  expect(s.saved).toBeNull();
  s.press(answerOf(task(s)));
  await settle();
  // Right already: the next one waits, and not the message.
  const old = JSON.parse(JSON.stringify(s.saved));
  expect(again(old).state.round).toMatchObject({ phase: "ask", index: 1, answers: [{ right: true }] });
  expect(again(old).state.round.items).toEqual(s.state.round.items);
  s.begin("test");
  expect(s.saved).toBeUndefined();
  for (const bad of [
    undefined,
    null,
    7,
    {},
    { ...old, index: 9 },
    { ...old, items: [] },
    { ...old, answers: 1 },
  ])
    expect(again(bad).state.round).toMatchObject({ index: 0, answers: [] });
});

test("what is explained stands in the street, one step after another, and the task waits behind it", async () => {
  const s = start("do");
  s.attach(scene());
  s.begin("practice");
  const asked = said.at(-1);
  s.learn();
  // Each step is about one roof, and whoever plays goes along to it. The circles are away, and one can walk.
  const about = [];
  for (let i = 0; i < 4; i++) {
    expect(view(s).steps).toMatchObject({ step: i, of: 4, last: i === 3 ? "start" : null });
    expect(circles).toBe(false);
    expect(s.walks).toBe(true);
    const { proven, things } = view(s);
    about.push(things[proven as number]?.kind);
    if (i === 2) {
      s.turn(-1);
      expect(view(s).steps?.step).toBe(1);
      s.turn(1);
    }
    if (i < 3) s.turn(1);
  }
  expect(about).toEqual(["ישר זווית", "חד זוויות", "קהה זווית", "ישר זווית"]);
  s.turn(1);
  expect(view(s).steps).toBeNull();
  expect(said.findLast((x) => x.startsWith("show"))).toBe(asked);
  expect(circles).toBe(true);
});

test("solving together: the energy goes to the largest corner, and then one stands on what one sees", async () => {
  const s = start("do");
  s.attach(scene());
  s.begin("practice");
  const go = async (i: number) => {
    stands = i;
    s.enter();
    s.act();
    await settle();
  };
  for (const i of wrong(s)) {
    await go(i);
    s.goOn();
  }
  expect(view(s)).toMatchObject({ stand: "statue", steps: { step: 0, of: 3 }, floor: null });
  const at = biggest(s.state.together as Together);
  await go((at + 1) % 3);
  expect(s.state.together).toMatchObject({ step: "where", again: true });
  expect(said).toContain(`perform ${(at + 1) % 3} send`);
  await go(at);
  expect(view(s).floor?.words).toEqual(["קטנה מהפינה", "מתאימה בדיוק", "גדולה מהפינה"]);
  expect(view(s).proven).toBe(at);
  const right = ["acute", "right", "obtuse"].indexOf(task(s).ask);
  await go((right + 1) % 3);
  expect(s.state.together).toMatchObject({ step: "compare", again: true });
  await go(right);
  expect(view(s)).toMatchObject({ steps: { step: 2, last: "back" }, floor: null });
  s.goOn();
  expect(view(s).steps).toBeNull();
  expect(s.state.round).toMatchObject({ phase: "ask", index: 0, misses: [] });
});

test("the end of a test is in the street: where to go on is on the ground, and so is each answer", async () => {
  const s = start("do");
  s.attach(scene());
  s.begin("test");
  for (let i = 0; i < 5; i++) {
    stands = i === 1 ? wrong(s)[0] : answerOf(task(s));
    s.act();
    await settle();
  }
  expect(view(s)).toMatchObject({ title: "4 מתוך 5 במבחן", answers: [true, false, true, true, true] });
  expect(view(s).floor).toEqual({ words: ["עוד אימון", "מה היה במבחן", "מבחן חדש"], next: 2 });
  stands = 1;
  s.act();
  s.turn(1);
  expect(view(s)).toMatchObject({ told: "shown", steps: { step: 1, of: 5 }, floor: null });
  expect(
    view(s)
      .things.map((t) => t.mark)
      .sort(),
  ).toEqual([null, "right", "wrong"]);
  for (let i = 0; i < 4; i++) s.turn(1);
  expect(view(s).floor).not.toBeNull();
  stands = 0;
  s.act();
  expect(s.state).toMatchObject({ screen: "play", round: { stage: "practice", index: 0 } });
});

test("whoever walks on to the statues is asked about one of them, and every task still comes once", () => {
  const s = start("do");
  s.attach(scene());
  const before = s.state.round;
  expect(taskOf(before).stand).toBe("roof");
  s.cameTo("roof");
  expect(s.state.round).toBe(before);
  said = [];
  s.cameTo("statue");
  expect(taskOf(s.state.round).stand).toBe("statue");
  expect(said.some((x) => x.startsWith("show statue"))).toBe(true);
  expect(new Set(s.state.round.items)).toEqual(new Set(before.items));
  expect(s.state.round.items.length).toBe(before.items.length);
  // And back again.
  s.cameTo("roof");
  expect(taskOf(s.state.round).stand).toBe("roof");
});

test("whoever is in the middle of one keeps it, wherever they walk", async () => {
  const s = start("do");
  s.attach(scene());
  s.hint();
  const { round } = s.state;
  s.cameTo("statue");
  expect(s.state.round).toBe(round);
  const other = start("do");
  other.attach(scene());
  stands = (answerOf(taskOf(other.state.round)) + 1) % 3;
  other.act();
  await new Promise((r) => setTimeout(r));
  const missed = other.state.round;
  expect(missed.phase).toBe("shown");
  other.cameTo("statue");
  expect(other.state.round).toBe(missed);
  other.moveOn();
  other.cameTo("statue");
  expect(taskOf(other.state.round).stand).toBe("roof");
});
