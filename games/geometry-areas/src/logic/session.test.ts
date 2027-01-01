import type { GameResult } from "@brainy/game-sdk";
import { beforeEach, expect, test } from "vitest";
import yards from "../packs/yards.json";
import { enter, missed, solved, stages } from "./course";
import { isOn, area as tiles } from "./floor";
import { type Item, isShape, nameOf } from "./item";
import { pour } from "./miss";
import { soFar } from "./round";
import { type Ground, type Scene, Session, type Spot, summaryOf, taskView } from "./session";
import * as shapes from "./shapes";
import { demo } from "./show";
import { type Step, stepOf, together } from "./together";
import { told } from "./words";

// The whole game with no screen, no 3D and no React: the scene here only writes down what it was asked.
const area = (i: Item) => (isShape(i) ? shapes.area(i) : tiles(i));
let said: string[] = [];
let results: GameResult[] = [];
let at: Spot | null = null;
/** The circle that was left just now. */
let left: Spot | null = null;
let way: number | null = null;
let ground: Ground | null = null;
beforeEach(() => {
  said = [];
  results = [];
  at = null;
  left = null;
  way = null;
  ground = null;
  shows.long = false;
  shows.end = null;
});
/** A show that goes on until its end, or until it is stopped. */
const shows = {
  long: false,
  end: null as (() => void) | null,
  stop() {
    if (this.end) said.push("hush");
    this.end?.();
    this.end = null;
  },
};
const scene: Scene = {
  show: (g) => {
    ground = g;
  },
  quiet: (on) => void (on && shows.stop()),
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
  pour: async (p) => void said.push(`pour ${p.lit.length}+${p.spilled.length}`),
  celebrate: () => {
    said.push("party");
    return shows.long ? new Promise((done) => (shows.end = done)) : Promise.resolve();
  },
  steer: (x, y) => (x || y) && said.push(`steer ${x} ${y}`),
};
const start = (flat = false) => {
  const s = new Session({
    items: yards.items as Item[],
    flat,
    onCue: (cue) => said.push(cue),
    onFinish: (r) => results.push(r),
    onLeave: () => said.push("left"),
    random: () => 0.5,
    wait: () => Promise.resolve(),
  });
  if (!flat) s.attach(scene);
  return s;
};
const settle = () => new Promise((done) => setTimeout(done));
const view = (s: Session) => taskView(s) as NonNullable<ReturnType<typeof taskView>>;
const go = async (s: Session, spot: Spot) => {
  s.press(spot);
  s.act();
  await settle();
};
const set = async (s: Session, n: number) => {
  if (!s.state.aiming) await go(s, "aim");
  while (s.state.amount + 10 <= n) s.turn(10);
  while (s.state.amount < n) s.turn(1);
};
const solve = async (s: Session, n = area(s.state.item)) => {
  await set(s, n);
  s.act();
  await settle();
};

test("it opens in the first stage, and nothing happens outside of the circles", () => {
  const s = start();
  expect(s.state.course.stage).toBe("count");
  expect(ground?.help).toMatchObject({ tiles: "clear", step: true, lengths: false });
  expect(s.ready).toBe(false);
  s.act();
  expect(said).toEqual(["beckon"]);
  expect(view(s).text).toMatch(/קודם נכנסים לאחד העיגולים/);
  s.arrive();
  // What there is to do is told only to who asked for words.
  expect(view(s).text).toBeUndefined();
  expect(view(s).rule).toMatch(/כל אריח שדורכים עליו/);
  // The feet were faster than the hand: the press still belongs to the circle that was left just now.
  left = "aim";
  s.act();
  expect(s.state.aiming).toBe(true);
});

test("tiles are counted once, and only on the floor", () => {
  const s = start();
  s.step(0, 0);
  s.step(0, 0);
  s.step(1, 0);
  s.step(-1, 0);
  expect(s.state.counted).toHaveLength(2);
  expect(view(s).text).toBe("2 אריחים נספרו");
  s.hint();
  expect(ground?.shown).toHaveLength(area(s.state.item) - 2);
});

test("setting how much light: tens and ones, nothing below zero, and nobody runs meanwhile", async () => {
  const s = start();
  s.turn(1);
  expect(s.state.amount).toBe(0);
  await go(s, "aim");
  expect(ground?.aiming).toBe(true);
  expect(s.ready).toBe(false);
  s.act();
  expect(view(s).text).toMatch(/על אפס/);
  s.turn(10);
  s.turn(1);
  s.turn(1);
  s.turn(-1);
  expect([s.state.amount, ground?.amount, s.ready]).toEqual([11, 11, true]);
  s.turn(-20);
  expect(s.state.amount).toBe(0);
  for (let i = 0; i < 12; i++) s.turn(10);
  expect(s.state.amount).toBe(99);
  s.steer(1, 0);
  expect(said).not.toContain("steer 1 0");
  // Going back closes it, and what was set stays.
  s.back();
  expect([s.state.aiming, s.state.amount]).toEqual([false, 99]);
  s.steer(1, 0);
  expect(said).toContain("steer 1 0");
});

test("a miss keeps what was set, two in a row are solved together, and the floor waits with more help", async () => {
  const s = start();
  s.practice("lengths");
  const { item, id } = s.state;
  await solve(s, area(item) - item.w);
  expect(view(s)).toMatchObject({ told: "missed", next: "again", title: "שורה אחת נשארה חשוכה." });
  expect(said.at(-1)).toBe("miss");
  s.goOn();
  expect(s.state.amount).toBe(area(item) - item.w);
  await solve(s, area(item) - item.w);
  expect(view(s).next).toBe("together");
  s.goOn();
  const t = () => s.state.together as NonNullable<typeof s.state.together>;
  // It is on the stage itself, and the answers are circles on the ground.
  expect(t().floor).not.toBe(item);
  expect(ground).toMatchObject({ floor: t().floor, amount: 0 });
  expect(s.walks).toBe(true);
  const step = () => stepOf(t()) as Step;
  const stand = (answer: number) => {
    way = step().options.indexOf(answer);
    s.act();
  };
  const wrong = step().options.find((n) => n !== step().answer) as number;
  stand(wrong);
  expect(view(s)).toMatchObject({ text: step().help, together: { step: 0, of: t().steps.length + 1 } });
  expect(ground?.choices?.filter((c) => c?.wrong).map((c) => c?.text)).toEqual([`${wrong}`]);
  // The same one isn't an answer any more.
  expect(s.ready).toBe(false);
  while (stepOf(t())) {
    expect(new Set(step().options).size).toBe(3);
    expect(ground?.shown).toEqual(step().shows);
    stand(step().answer);
  }
  expect(view(s)).toMatchObject({ next: "back", together: { found: area(ground?.floor as Item) } });
  expect(ground?.choices).toBeNull();
  s.goOn();
  expect(s.state.item).toBe(item);
  expect(s.state.id).toBeGreaterThan(id);
  expect(s.state.amount).toBe(area(item) - item.w);
  expect(s.help).toMatchObject({ tiles: "clear", line: true });
  await solve(s, area(item));
  expect(view(s)).toMatchObject({ told: "right", next: "floor" });
  s.goOn();
  // Only for that one floor.
  expect(s.help).toMatchObject({ tiles: "fade", line: false });
});

test("two right in a row go on by themselves to the next stage, until the summary", async () => {
  const s = start();
  s.step(0, 0);
  await solve(s);
  expect(view(s)).toMatchObject({ told: "right", next: "floor", done: 0 });
  expect(said).toContain("party");
  s.goOn();
  s.step(0, 0);
  await solve(s);
  expect(view(s).next).toBe("stage");
  s.goOn();
  // The first one without counting any row: this is easy already.
  expect(s.state.course.stage).toBe("rows");
  await solve(s);
  s.goOn();
  expect(s.state.course.stage).toBe("edge");
  expect(s.help).toMatchObject({ tiles: "edge", lengths: false });
  await solve(s);
  s.goOn();
  // So the fourth floor is a smooth one already for whoever needs no help. From here on it takes two in a row.
  expect(s.state.course.stage).toBe("lengths");
  s.hint();
  await solve(s);
  s.goOn();
  for (const next of ["big", "corner"]) {
    for (let i = 0; i < 2; i++) {
      expect(s.help).toMatchObject({ tiles: "fade", lengths: true });
      await solve(s);
      s.goOn();
    }
    expect(s.state.course.stage).toBe(next);
  }
  // From rectangles to what becomes one. There one also tells how one knows it, once in every kind.
  await solve(s);
  s.goOn();
  for (const next of [...shapes.kinds, null]) {
    await solve(s);
    s.goOn();
    if (next !== "half") expect(s.state.phase).not.toBe("why");
    if (!next) break;
    expect(s.state.course.stage).toBe(next);
    expect(view(s)).toMatchObject({ done: shapes.kinds.indexOf(next), total: 4 });
    await solve(s);
    expect(s.state.phase).toBe("why");
    s.explain(s.state.why?.reasons.findIndex((r) => r.tell === null) ?? -1);
    expect(
      view(s)
        .math?.map((t) => t.text)
        .join(""),
    ).toMatch(/ = \d+$/);
    s.goOn();
  }
  expect(s.state.screen).toBe("over");
  expect(results).toEqual([]);
  expect(summaryOf(s.state).answers).toEqual([]);
});

test("on a smooth floor the tiles come back with an answer, after a mistake and with the second hint", async () => {
  for (const stage of ["edge", "lengths", "big", "corner"] as const) {
    const s = start();
    s.practice(stage);
    const own = s.help.tiles;
    const tiles = () => ground?.help.tiles;
    expect(tiles()).toBe(stage === "edge" ? "edge" : "fade");
    s.hint();
    expect(tiles()).toBe(own);
    expect(ground?.shown.length).toBeGreaterThan(0);
    s.hint();
    expect(tiles()).toBe("clear");
    s.practice(stage);
    await solve(s, area(s.state.item) - 1);
    expect([view(s)?.told, tiles()]).toEqual(["missed", "clear"]);
    s.goOn();
    expect(tiles()).toBe("edge");
    await solve(s, area(s.state.item));
    expect([view(s)?.told, tiles()]).toEqual(["right", "clear"]);
    s.goOn();
    expect(tiles()).toBe(own);
  }
});

test("a side longer than ten is divided after ten, and one who forgot to multiply the rest hears it", async () => {
  const s = start();
  s.practice("big");
  const { w, h } = s.state.item;
  expect(w).toBeGreaterThan(10);
  await go(s, "split");
  await go(s, "split");
  expect(s.state.split).toBe("down");
  expect(view(s).text).toBe(`מלבן של 10 על ${h}, ומלבן של ${w - 10} על ${h}`);
  const poured = pour({ w: 12, h: 6 }, 62);
  expect(poured.miss).toEqual({ kind: "rest", rest: 2, rows: 6 });
  expect(poured.lit).toHaveLength(62);
  expect(told({ kind: "rest", rest: 2, rows: 6 })).toBe("גם את ה־2 כופלים ב־6.");
  await solve(s);
  expect(view(s).title).toBe(`בול! ${10 * h} ועוד ${(w - 10) * h} הם ${w * h}`);
  const steps = together({ w: 12, h: 4 }).steps;
  expect(steps.map((x) => x.answer)).toEqual([40, 8, 48]);
});

test("a line counts row after row, and another line divides both ways", async () => {
  const s = start();
  s.practice("rows");
  const { item } = s.state;
  await go(s, "line");
  await go(s, "line");
  expect(ground?.counted).toHaveLength(2 * item.w);
  expect(view(s).text).toBe(`2 שורות של ${item.w}: ${2 * item.w}`);
  s.practice("corner");
  expect(s.spots).toContain("split");
  await go(s, "split");
  expect(s.state.split).toBe("across");
  await go(s, "split");
  expect(s.state.split).toBe("down");
  s.hint();
  expect(ground?.shown.every(([x, y]) => isOn(s.state.item, x, y))).toBe(true);
});

test("a test has no help, tells nothing until its end, and then pours all of them", async () => {
  for (const subject of ["rect", "big", "corner"] as const) {
    said = [];
    results = [];
    const s = start();
    s.examine(subject);
    const floors = s.state.test?.items as Item[];
    expect(new Set(floors).size).toBe(5);
    expect(s.spots).toEqual(["aim"]);
    for (const [i, f] of floors.entries()) {
      expect(view(s)).toMatchObject({ done: i, total: 5, hints: null, told: null, text: undefined });
      s.hint();
      s.step(0, 0);
      expect(s.state.counted).toEqual([]);
      await solve(s, area(f) + (i === 1 ? 1 : 0));
    }
    for (let i = 0; i < 20 && s.state.screen !== "over"; i++) await settle();
    expect(said.filter((x) => x.startsWith("pour "))).toHaveLength(5);
    expect(said).not.toContain("party 1");
    expect(results).toEqual([expect.objectContaining({ correct: 4, total: 5 })]);
    expect(summaryOf(s.state)).toMatchObject({ title: "4 מתוך 5 במבחן", learned: true, subject });
    await settle();
    // Where to go on is on the ground too: all of them once more, another test, or a practice.
    expect(ground?.choices?.map((c) => c?.text)).toEqual(["עוד אימון", "מה היה במבחן", "מבחן חדש"]);
    expect(view(s)?.over?.answers).toEqual([true, false, true, true, true]);
    const go = (i: number) => {
      way = i;
      s.act();
    };
    go(1);
    expect(s.state).toMatchObject({ screen: "play", phase: "review" });
    s.skip();
    expect(s.state.screen).toBe("over");
    await settle();
    expect(results).toHaveLength(1);
    go(0);
    expect(s.state).toMatchObject({ screen: "play", phase: "ask", test: null });
    expect(s.lesson.words.subjectOf(s.state.course.stage)).toBe(subject);
  }
});

test("another round leaves behind what was still on its way", async () => {
  const s = start();
  await set(s, 3);
  s.act();
  s.practice("rows");
  await settle();
  expect(s.state).toMatchObject({ phase: "ask", busy: false, amount: 0, poured: null });
});

test("without 3D a press does it at once", async () => {
  const s = start(true);
  s.turn(area(s.state.item));
  s.send();
  await settle();
  expect(view(s).told).toBe("right");
  s.toggleMenu();
  expect(s.open).toBe(false);
  s.back();
  s.back();
  expect(said).toContain("left");
});

test("only the first floor of a stage, at once and without help, leads straight to the next stage", () => {
  const how = { alone: true, quick: true };
  const start = enter("count");
  expect(solved(start, how)).toMatchObject({ stage: "rows" });
  expect(solved(missed(start), how)).toMatchObject({ stage: "count" });
  expect(solved(start, { ...how, quick: false })).toMatchObject({ stage: "count", streak: 1 });
});

test("the steps of every stage are of a floor that isn't asked there, and every number in them is right", async () => {
  const s = start();
  for (const stage of stages) {
    const { item, beats } = demo(stage);
    const asked = (yards.items as Item[]).filter((i) => i.use === stage || i.use.startsWith("test"));
    expect(asked.map(nameOf), stage).not.toContain(nameOf(item));
    for (const { math } of beats) {
      const [way, sum] = math?.split(" = ") ?? [];
      const n = way && Function(`return ${way.replaceAll("×", "*").replaceAll(":", "/")}`)();
      if (sum) expect(n, math).toBe(Number(sum));
    }
    expect(beats.at(-1)).toMatchObject({ go: "aim", send: area(item) });
    // The explorer can really do all of it with the circles that are there.
    s.practice(stage);
    let there = s.spots;
    s.watch();
    for (const { go } of beats) {
      if (go) expect(there, stage).toContain(go);
      await settle();
      there = s.spots;
      s.turnPage(1);
    }
    await settle();
    expect(s.state.poured, stage).toMatchObject({ miss: null });
    s.start();
  }
});

test("help is there also after an answer, and the task waits as it was", async () => {
  const s = start();
  // It comes only to whoever asks.
  expect(s.state.phase).toBe("ask");
  expect(view(s).help).toEqual({ hint: true, steps: true, alone: false, missed: false });
  const n = area(s.state.item);
  s.step(0, 0);
  s.watch();
  expect(view(s).help).toMatchObject({ hint: false, steps: false });
  await settle();
  s.start();
  expect(ground?.counted).toEqual([[0, 0]]);
  await solve(s, n + 1);
  const { item, poured } = s.state;
  expect(view(s).help).toEqual({ hint: false, steps: true, alone: false, missed: true });
  s.watch();
  await settle();
  s.back();
  expect(s.state).toMatchObject({ phase: "missed", item, poured, amount: n + 1 });
  s.goOn();
  expect(view(s).help).toMatchObject({ hint: true, missed: true });
  await go(s, "aim");
  s.turn(-1);
  await solve(s, n);
  s.watch();
  await settle();
  s.start();
  expect(view(s)).toMatchObject({ told: "right", next: "floor", help: { steps: true, missed: false } });
  s.goOn();
  expect(s.state.course.solved).toBe(1);
  s.examine("rect");
  expect(view(s).help).toEqual({ hint: false, steps: false, alone: true, missed: false });
});

test("nobody is ever stuck: one can walk away from everything that is told, shown or celebrated", async () => {
  shows.long = true;
  const s = start();
  const walk = () => {
    said = [];
    s.steer(1, 0);
    s.steer(0, 0);
    return said.includes("steer 1 0");
  };
  expect(walk()).toBe(true);
  expect(ground?.spots).toContain("aim");
  // The show goes on, and the stick ends it. What was found stays on the screen, and the circles go.
  await solve(s);
  expect(s.state.phase).toBe("right");
  expect(ground?.spots).toEqual([]);
  expect(walk()).toBe(true);
  expect(said).toContain("hush");
  expect(view(s).told).toBe("right");
  // Going on in the middle of a show ends it too.
  s.goOn();
  await solve(s);
  said = [];
  s.goOn();
  expect(ground?.spots).toContain("aim");
  // After a miss the circles are still there, and coming into one is another try.
  await solve(s, 1);
  expect(s.state.phase).toBe("missed");
  expect(walk()).toBe(true);
  expect(s.state.phase).toBe("missed");
  s.arrive();
  expect(s.state).toMatchObject({ phase: "ask", poured: null, amount: 1 });
  // In a demonstration too, and it waits where it was.
  s.watch();
  await settle();
  expect(s.state.phase).toBe("demo");
  expect(walk()).toBe(true);
  expect(s.state.phase).toBe("demo");
  s.start();
  // The dial takes the stick only while it is open.
  await go(s, "aim");
  expect(walk()).toBe(false);
  s.back();
  expect(walk()).toBe(true);
});

test("a finger that still lies on the stick doesn't end the show that begins", async () => {
  shows.long = true;
  const s = start();
  await set(s, area(s.state.item));
  s.steer(1, 0);
  s.act();
  await settle();
  said = [];
  s.steer(0.9, 0);
  expect(said).toEqual([]);
  s.steer(0, 0);
  s.steer(1, 0);
  expect(said).toEqual(["hush", "steer 1 0"]);
});

test("whoever goes to another place keeps what was reached, and finds the next thing to do", async () => {
  const s = start();
  const { id } = s.state;
  await solve(s);
  const { after } = s.state;
  s.moveOn();
  expect(s.state).toMatchObject({ phase: "ask", poured: null, course: after });
  expect(s.state.id).toBeGreaterThan(id);
  await solve(s, 1);
  s.moveOn();
  expect(s.state).toMatchObject({ phase: "ask", poured: null, amount: 1 });
  s.watch();
  s.moveOn();
  expect(s.state).toMatchObject({ phase: "ask", demo: null, amount: 1 });
  // In the middle of a task nothing changes.
  const before = s.state;
  s.moveOn();
  expect(s.state).toEqual(before);
});

test("a practice waits for another day, and what doesn't fit any more is left out", async () => {
  const again = (saved: unknown) =>
    new Session({ items: yards.items as Item[], flat: true, onCue() {}, onFinish() {}, saved });
  const day = (s: Session) => JSON.parse(JSON.stringify(s.saved));
  const s = start();
  // Nothing was done yet, so nothing waits.
  expect(s.saved).toBeNull();
  await solve(s);
  const { after } = s.state;
  // Right already: the next one waits, and not the message.
  expect(again(day(s)).state).toMatchObject({ phase: "ask", course: after });
  s.goOn();
  await solve(s, 1);
  const { item, course } = s.state;
  expect(again(day(s)).state).toMatchObject({ phase: "ask", poured: null, item, course });
  // A test is done in one go. What waited before it still waits.
  s.examine("rect");
  expect(s.saved).toBeUndefined();
  for (const old of [undefined, null, 7, "x", {}, { course: { stage: "gone" }, clear: [] }, { course: 3 }])
    expect(again(old).state.course).toEqual(enter("count"));
  const changed = again({ course, clear: ["gone"], item: { use: course.stage, w: 99, h: 99 } });
  expect(changed.state).toMatchObject({ course, clear: [] });
  expect(changed.state.item.w).toBeLessThan(99);
});

test("the twin or the part that moves shows the way, and the light is seen on the shape as it is", async () => {
  const s = start();
  s.practice("half");
  // The first of a kind calls to what moves, and only then to the light.
  expect(ground).toMatchObject({ next: "twin", joined: 0, help: { tiles: "clear" } });
  await go(s, "twin");
  expect(ground).toMatchObject({ next: "aim", joined: 1 });
  expect(view(s).text).toMatch(/^ביחד עם התאום: מלבן/);
  const n = area(s.state.item);
  // Whoever forgets to take half sees the twin full of light too.
  await solve(s, 2 * n);
  expect(ground).toMatchObject({ joined: 1, poured: { twin: true } });
  expect(view(s).title).toBe("האור מילא גם את התאום. צריך רק חצי.");
  s.goOn();
  for (let i = 0; i < 40 && s.state.amount !== n; i++) {
    if (!s.state.aiming) await go(s, "aim");
    s.turn(s.state.amount - n >= 10 ? -10 : -1);
  }
  await solve(s, n);
  expect(ground).toMatchObject({ joined: 0, spots: [] });
  expect(s.state.phase).toBe("why");
  const wrong = s.state.why?.reasons.findIndex((r) => r.point.whole) ?? -1;
  s.explain(wrong);
  expect(ground?.joined).toBe(1);

  s.practice("slant");
  expect(s.spots).toEqual(["aim", "shift"]);
  await go(s, "shift");
  expect(ground?.joined).toBe(1);
  await go(s, "shift");
  expect(ground?.joined).toBe(0);

  // A parallelogram that came with a twin is calculated too: it becomes a rectangle at the same circle.
  s.practice("triangle");
  await go(s, "twin");
  expect(ground).toMatchObject({ next: "shift", joined: 1, spots: ["aim", "shift"] });
  expect(view(s).text).toMatch(/^ביחד עם התאום: מקבילית/);
  await go(s, "shift");
  expect(ground).toMatchObject({ next: "aim", joined: 2 });
  expect(view(s).text).toMatch(/^המקבילית נהייתה מלבן/);
  await go(s, "shift");
  expect(ground).toMatchObject({ next: "twin", joined: 0, spots: ["aim", "twin"] });
  // In a test nothing helps, and also what isn't needed is written.
  s.examine("shapes");
  expect(s.spots).toEqual(["aim"]);
  expect(ground?.help).toMatchObject({ all: true, tiles: "none" });
});

test("whoever listens hears how it goes: each miss, each one that is right, and the end of a test", async () => {
  const s = start();
  const now = () => soFar(s.state, s.lesson);
  s.practice("lengths");
  const right = area(s.state.item);
  expect(now()).toEqual({ wrong: 0, right: 0, over: false, at: "lengths" });
  await solve(s, right - 1);
  expect(now()).toMatchObject({ wrong: 1, right: 0 });
  s.goOn();
  expect(now().wrong).toBe(0);
  await solve(s, right);
  expect(now()).toMatchObject({ wrong: 0, right: 1 });
  s.examine("rect");
  const floors = s.state.test?.items as Item[];
  for (const [i, f] of floors.entries()) {
    await solve(s, area(f) + (i === 1 ? 1 : 0));
    if (i === 1) expect(now()).toEqual({ wrong: 1, right: 1, over: false, at: "test" });
  }
  for (let i = 0; i < 20 && s.state.screen !== "over"; i++) await settle();
  expect(now()).toMatchObject({ wrong: 1, right: 4, over: true });
});
