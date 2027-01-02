import { describe, expect, it } from "vitest";
import { STAGES } from "./exercise";
import { Lesson, read } from "./lesson";
import { face } from "./make";
import { MEETS } from "./meets";

const counter =
  (from = 1) =>
  () =>
    from++;
const start = (kept?: unknown, from?: number) => {
  let saved: unknown;
  const lesson = new Lesson({
    kept,
    seed: counter(from),
    keep: (k) => (saved = JSON.parse(JSON.stringify(k))),
  });
  return { lesson, saved: () => saved };
};
const past = (l: Lesson) => {
  while (l.phase === "meet") l.on();
};
const wrong = (l: Lesson) =>
  l.exercise.choices.find((c) => c.id !== l.exercise.answer && c.id !== l.chosen)?.id as string;

describe("a stage", () => {
  it("shows what is new one at a time, and only the first time", () => {
    const { lesson, saved } = start();
    expect(lesson.stage).toBe("loop");
    // The first circuit has cells and a lamp, and what it is made of is not asked yet.
    expect(lesson.meet).toEqual(MEETS.loop[0]);
    const first: (string | undefined)[] = [];
    while (lesson.phase === "meet") {
      first.push(lesson.meet?.word);
      lesson.on();
    }
    expect(first.slice(0, 3)).toEqual(["מטענים", "סוללה", "נורה"]);
    expect(first.length).toBeLessThanOrEqual(4);
    expect(start(saved(), 1).lesson.phase).toBe("ask");
  });
  it("whoever goes straight to a later stage is shown what is on its wall", () => {
    const { lesson } = start();
    lesson.go("fuse");
    const words: (string | undefined)[] = [];
    while (lesson.phase === "meet") {
      words.push(lesson.meet?.word);
      lesson.on();
    }
    expect(words).toContain("סוללה");
    expect(words).toContain("נורה");
  });
  it("the current waits until something is tried, and a try that fails shows what happens", () => {
    const { lesson } = start();
    past(lesson);
    expect(lesson.wall.live).toBe(false);
    lesson.choose(wrong(lesson));
    expect([lesson.phase, lesson.missed, lesson.wall.live]).toEqual(["ask", 1, true]);
    expect(lesson.says).toBeTruthy();
    lesson.choose(lesson.exercise.answer);
    expect([lesson.phase, lesson.says]).toEqual(["solved", lesson.exercise.because]);
  });
  it("help first says where to look, then a step, and then solves another circuit", () => {
    const { lesson } = start();
    past(lesson);
    const own = face(lesson.exercise);
    expect(lesson.help).toBe("look");
    lesson.ask();
    const first = lesson.hint;
    expect([lesson.help, !!first]).toEqual(["step", true]);
    lesson.ask();
    expect(lesson.hint).not.toBe(first);
    lesson.ask();
    expect(face(lesson.example?.exercise as never)).not.toBe(own);
    lesson.choose(lesson.exercise.answer);
    expect(lesson.phase).toBe("ask");
    for (let i = 0; lesson.example && i < 9; i++) lesson.show("on");
    expect([lesson.example, face(lesson.exercise), lesson.phase]).toEqual([null, own, "ask"]);
    lesson.choose(lesson.exercise.answer);
    expect(lesson.solved()).toBe(1);
  });
  it("a point at the side stops what runs, until one is done with it", () => {
    const { lesson } = start();
    past(lesson);
    lesson.choose(wrong(lesson));
    lesson.look(1);
    expect(lesson.wall.live).toBe(false);
    lesson.look(null);
    expect(lesson.wall.live).toBe(true);
  });
  it("one goes through the whole ladder by right answers, and then nothing more is lit", () => {
    const { lesson } = start(undefined, 50);
    let steps = 0;
    for (const s of STAGES) {
      expect(lesson.stage).toBe(s);
      while (!lesson.able() && steps++ < 200) {
        past(lesson);
        lesson.choose(lesson.exercise.answer);
        lesson.on();
      }
      lesson.go();
    }
    expect(lesson.leads).toBe(null);
    expect(steps).toBeLessThan(60);
  });
  it("is never stuck: whatever is pressed, one thing leads on, and leaving loses nothing", () => {
    let n = 5;
    const dice = (m: number) => {
      n = (n * 48271) % 2147483647;
      return n % m;
    };
    const { lesson, saved } = start(undefined, 9);
    let most = 0;
    for (let i = 0; i < 9000; i++) {
      const acts = [
        () => lesson.on(),
        () => lesson.ask(),
        () => lesson.choose(lesson.exercise.choices[dice(lesson.exercise.choices.length)]?.id as string),
        () => lesson.show((["open", "on", "back", "close"] as const)[dice(4)] as "on"),
        () => lesson.look(dice(2) ? dice(3) : null),
        () => dice(20) === 0 && lesson.go(STAGES[dice(STAGES.length)]),
      ];
      acts[dice(acts.length)]?.();
      const ways =
        lesson.phase !== "ask" ||
        !!lesson.example ||
        lesson.exercise.choices.some((c) => c.id !== lesson.chosen);
      expect(ways).toBe(true);
      expect(lesson.wall.boards.length).toBeGreaterThan(0);
      const all = STAGES.reduce((a, s) => a + lesson.solved(s), 0);
      expect(all).toBeGreaterThanOrEqual(most);
      most = all;
    }
    expect(most).toBeGreaterThan(30);
    expect(STAGES.every((s) => read(saved())[s])).toBe(true);
  });
  it("reads whatever was kept", () => {
    for (const bad of [
      null,
      3,
      "x",
      [],
      { loop: 5 },
      { loop: { rung: { level: 99, knows: "a" }, solved: -4 } },
    ]) {
      const { lesson } = start(bad);
      expect(lesson.solved("loop")).toBe(0);
      expect(lesson.exercise).toBeTruthy();
    }
  });
});
