import { expect, test, vi } from "vitest";
import pack from "../../packs/mosaic.json";
import { comesTo } from "../marks";
import { figureOf, like, written } from "./figure";
import { area, dotsOf, type Form, kindOf, movesOf, placed } from "./form";
import { fox, frame, parts } from "./fox";
import { type FoxItem, item, area as itemArea, lights, stages } from "./item";
import { missOf, shine } from "./miss";
import { type Ground, type Scene, Session, taskView } from "./session";
import { demo, why } from "./teach";
import { together } from "./together";

const items = pack.items.map((t) => item.parse(t));
const about = (name: string) => items.find((t) => t.about === name) as FoxItem;
/** The area of a polygon, however it stands. */
const measured = (dots: readonly (readonly number[])[]) =>
  Math.abs(
    dots.reduce((sum, [x = 0, y = 0], i) => {
      const [u = 0, v = 0] = dots[(i + 1) % dots.length] ?? [];
      return sum + x * v - u * y;
    }, 0),
  ) / 2;

test("every part of the fox gets its light once, and what is lit together has the same area", () => {
  expect(stages.flatMap((s) => lights[s]).toSorted()).toEqual(parts.toSorted());
  for (const p of parts) expect(measured(dotsOf(fox[p])), p).toBe(area(fox[p]));
  for (const [x, y] of parts.flatMap((p) => dotsOf(fox[p]))) {
    expect(x > frame.x0 + 1.25 && x < frame.x1 - 1.25).toBe(true);
    expect(y > frame.y0 + 1.25 && y < frame.y1 - 1.25).toBe(true);
  }
  expect(area(fox.hip)).toBe(area(fox.chest));
  expect(area(fox.tip)).toBe(area(fox.snout));
  expect(area(fox.ear1) + area(fox.ear2)).toBe(area(fox.tip));
  for (const n of [2, 3, 4] as const) {
    expect(area(fox[`leg${n}`])).toBe(area(fox.leg1));
    expect(area(fox[`paw${n}`])).toBe(area(fox.paw1));
  }
});

test("a shape and its twin become a rectangle, and no row gets longer on the way", () => {
  const all: Form[] = [
    ...parts.map((p) => fox[p]),
    ...Object.values(like.steps).flatMap((f) => f.forms),
    ...Object.values(like.together).flatMap((f) => f.forms),
  ];
  for (const f of all) {
    const m = movesOf(f);
    for (let step = 0; step <= m.steps; step += 0.25) {
      const { own, twin } = placed(dotsOf(f), m, step);
      expect(measured(own)).toBeCloseTo(area(f));
      if (twin) expect(measured(twin)).toBeCloseTo(area(f));
    }
    const { own, twin } = placed(dotsOf(f), m, m.steps);
    const [xs, ys] = [[...own, ...(twin ?? [])].map((d) => d[0]), own.map((d) => d[1])];
    const box = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    expect(box, JSON.stringify(f)).toBeCloseTo(kindOf(f) === "slant" ? area(f) : 2 * area(f));
  }
});

test("the light falls inside, exactly as much as it takes, and what is too much falls around", () => {
  for (const t of items) {
    const f = figureOf(t);
    const n = itemArea(t);
    const good = shine(f, n);
    expect(good.miss).toBeNull();
    expect(good.full).toEqual(f.forms.map(() => 1));
    expect(good.lit).toHaveLength(n);
    expect(good.spilled).toEqual([]);
    const less = shine(f, n - 1);
    expect(less.full.at(-1)).toBeLessThan(1);
    expect(less.lit).toHaveLength(n - 1);
    expect(shine(f, n + 3).spilled).toHaveLength(3);
  }
});

test("a number says how it was found", () => {
  const miss = (name: string, n: number) => missOf(figureOf(about(name)), n)?.kind;
  expect([miss("body", 16), miss("body", 12), miss("body", 30)]).toEqual(["halved", "added", "light"]);
  expect([miss("hip", 20), miss("chest", 20), miss("hip", 9)]).toEqual(["twin", "twin", "added"]);
  expect([miss("head", 30), miss("head", 18), miss("head", 9), miss("head", 13)]).toEqual([
    "twin",
    "one",
    "one",
    "added",
  ]);
  expect([miss("leg", 6), miss("leg", 2), miss("leg", 10), miss("leg", 7)]).toEqual([
    "part",
    "part",
    "paw",
    "light",
  ]);
});

test("every calculation comes to its number, and only one way is the right one", () => {
  for (const t of items) {
    const n = itemArea(t);
    const reasons = why(t);
    if (!reasons) continue;
    expect(reasons.filter((r) => r.tell === null).map((r) => comesTo(r.math))).toEqual([n]);
    for (const r of reasons) if (r.tell) expect(comesTo(r.math), r.math).not.toBe(n);
  }
  for (const stage of stages) {
    const answers = items.filter((t) => t.use === stage).map(itemArea);
    for (const { math, send } of demo(stage).beats) {
      const [left = "", right] = (math ?? "").split(" = ");
      if (right) expect(comesTo(left), math).toBe(Number(right));
      if (send) expect(answers).not.toContain(send);
    }
    const { steps } = together(stage);
    for (const s of steps) expect(s.options).toContain(s.answer);
    expect(answers).not.toContain(steps.at(-1)?.answer);
  }
});

/** A place that shows nothing, and does everything at once. */
const place = () => {
  const seen: Ground[] = [];
  const scene: Scene = {
    show: (g) => seen.push(g),
    quiet: vi.fn(),
    approach: vi.fn(),
    at: "aim",
    within: "aim",
    toWay: vi.fn(),
    way: null,
    beckon: vi.fn(),
    perform: async () => {},
    pour: async () => {},
    celebrate: vi.fn(async () => {}),
    steer: vi.fn(),
  };
  return { scene, seen, now: () => seen.at(-1) as Ground };
};
const begin = (saved?: unknown) => {
  const s = new Session({ items, flat: false, onCue() {}, onFinish: vi.fn(), wait: async () => {}, saved });
  const p = place();
  s.attach(p.scene);
  return { s, ...p };
};
const tick = () => new Promise((done) => setTimeout(done, 0));
async function send(s: Session, n: number) {
  s.act();
  s.turn(n - s.state.amount);
  s.act();
  await tick();
}
/** Answers how one knows it, if that is asked, and goes on. */
async function goOn(s: Session) {
  if (s.state.phase === "why") s.explain(s.state.why?.reasons.findIndex((r) => r.tell === null) ?? 0);
  s.goOn();
  await tick();
}

test("part after part gets its colour, those that are alike together, until the fox is whole", async () => {
  const { s, now } = begin();
  for (const [i, stage] of stages.entries()) {
    expect(s.state.course.stage).toBe(stage);
    expect(now().done).toEqual(stages.slice(0, i).flatMap((p) => lights[p]));
    expect(now().all).toBe(false);
    await send(s, itemArea(s.state.item));
    expect([...now().asked, ...now().also].toSorted()).toEqual([...lights[stage]].toSorted());
    expect(now().whole).toBe(stage === "leg");
    if (s.state.phase === "why") expect(now().all).toBe(false);
    await goOn(s);
  }
  expect(s.state.screen).toBe("over");
  expect([...now().done, ...now().asked, ...now().also]).toHaveLength(parts.length);
  // The next fox is grey again, and asks about the other one of two that are alike.
  s.practice("body");
  expect(now().done).toEqual([]);
  s.practice("hip");
  expect(s.state.item.about).toBe("chest");
});

test("after a mistake one sees what was counted, and the same part is asked again", async () => {
  const { s, now } = begin();
  s.practice("hip");
  await send(s, 20);
  expect(taskView(s)).toMatchObject({
    told: "missed",
    next: "again",
    title: "זה מספיק גם לתאום. צריך רק חצי.",
  });
  expect(now()).toMatchObject({ joined: 1, over: true, all: false });
  s.goOn();
  await send(s, 5);
  expect(taskView(s)?.next).toBe("together");
  s.goOn();
  // With other numbers, so the answer isn't told.
  expect(s.state.together?.steps.at(-1)?.answer).not.toBe(10);
  s.goOn();
  expect(s.state).toMatchObject({ phase: "ask", item: { about: "hip" } });
  // Now it is seen as a rectangle from the start.
  expect(now()).toMatchObject({ joined: 2, over: false });
  await send(s, 10);
  // It is right, and then one is asked how one knows it.
  expect(s.state).toMatchObject({ phase: "why", poured: { miss: null } });
});

test("a hint shows the height, and then the rectangle, and never tells the number", () => {
  const { s, now } = begin();
  for (const stage of stages) {
    s.practice(stage);
    const n = itemArea(s.state.item);
    for (const _ of [1, 2]) {
      s.hint();
      expect(taskView(s)?.text?.match(/\d+/g) ?? []).not.toContain(`${n}`);
    }
    expect(now().tall).toBe(false);
    expect(now().joined).toBe(stage === "leg" ? 0 : stage === "body" || stage === "tail" ? 1 : 2);
  }
  s.practice("tip");
  s.hint();
  expect(now().tall).toBe(true);
});

test("the steps are on a shape of light with other numbers, and the part waits as it was", async () => {
  const { s, now } = begin();
  await send(s, 30);
  s.goOn();
  s.watch();
  await tick();
  expect(now()).toMatchObject({ ghost: true, asked: [], done: [], whole: false });
  expect(taskView(s)?.demo).toEqual({ step: 0, of: 4 });
  s.turnPage(1);
  await tick();
  expect(now().joined).toBe(1);
  s.turnPage(1);
  await tick();
  s.turnPage(1);
  await tick();
  expect(taskView(s)?.next).toBe("start");
  expect(now().also).toEqual([]);
  s.start();
  expect(s.state).toMatchObject({ phase: "ask", item: { about: "body" }, amount: 30 });
  expect(now().ghost).toBe(false);
});

test("the colours stay for another day", async () => {
  const { s } = begin();
  await send(s, 32);
  await goOn(s);
  const later = begin(JSON.parse(JSON.stringify(s.saved)));
  expect(later.now().done).toEqual(["body"]);
  expect(later.s.state.item.about).toBe("tail");
});

test("no length is written over another one", () => {
  const out = { near: [0, -0.9], far: [0, 0.9], left: [-0.8, 0], right: [0.8, 0] } as const;
  const all = [...items.map(figureOf), ...Object.values(like.steps), ...Object.values(like.together)];
  for (const f of all) {
    const at = written(f).map(({ from, to, face }) => [
      (from[0] + to[0]) / 2 + out[face][0],
      (from[1] + to[1]) / 2 + out[face][1],
    ]);
    at.forEach(([x = 0, y = 0], i) => {
      for (const [u = 0, v = 0] of at.slice(i + 1))
        expect(Math.hypot(x - u, y - v), JSON.stringify(written(f))).toBeGreaterThan(1.3);
    });
  }
});

test("one like it is solved together on the mosaic itself, and at the end there is only another practice", async () => {
  const p = place();
  let way: number | null = null;
  const s = new Session({ items, flat: false, onCue() {}, onFinish: vi.fn(), wait: async () => {} });
  s.attach({
    ...p.scene,
    get way() {
      return way;
    },
  });
  s.practice("hip");
  for (const _ of [1, 2]) {
    await send(s, 20);
    s.goOn();
    await tick();
  }
  const { steps } = together("hip");
  expect(taskView(s)?.together).toMatchObject({ step: 0, of: steps.length + 1 });
  expect(taskView(s)?.heard).toBe("");
  for (const step of steps) {
    // The light draws the shape that is asked about, with what was done to it so far.
    expect(p.now()).toMatchObject({ ghost: true, figure: like.together.hip, joined: step.joined, asked: [] });
    way = step.options.indexOf(step.answer);
    s.act();
  }
  expect(taskView(s)).toMatchObject({ next: "back", together: { found: steps.at(-1)?.answer } });
  s.goOn();
  expect(p.now()).toMatchObject({ ghost: false, asked: [s.state.item.about] });
  expect(s.state).toMatchObject({ phase: "ask", amount: 20 });

  s.practice("leg");
  await send(s, 8);
  await goOn(s);
  await tick();
  expect(p.now().choices?.map((c) => c?.text)).toEqual([undefined, "עוד אימון", undefined]);
  way = 1;
  s.act();
  expect(s.state).toMatchObject({ screen: "play", phase: "ask", course: { stage: "body" } });
});
