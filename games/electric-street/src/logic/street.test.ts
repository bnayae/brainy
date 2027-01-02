import { expect, test, vi } from "vitest";
import pack from "../packs/rounds.json";
import {
  draw,
  flows,
  ground,
  KINDS,
  leaves,
  make,
  opening,
  READY,
  run,
  type Scene,
  Street,
  shines,
  TOP,
  tears,
  works,
} from ".";
import { round } from "./round";

const start = (kept?: unknown) => {
  const onFinish = vi.fn();
  const onMoment = vi.fn();
  const keep = vi.fn();
  let [time, seed] = [0, 7];
  const street = new Street({
    rounds: pack.items.map((r) => round.parse(r)),
    onFinish,
    onMoment,
    kept,
    keep,
    seed: () => (seed = (seed * 48271) % 2147483647),
    now: () => time,
  });
  return { street, onFinish, onMoment, keep, wait: (ms: number) => (time += ms) };
};
const close = (s: Street) => {
  s.press();
  s.arrived();
  s.on();
};
/** Until there is a circuit to answer. */
const asks = (s: Street) => {
  for (let i = 0; s.scene !== "ask" && i < 12; i++) s.on();
  return s.lesson.exercise;
};

test("the first circuit works only while its switch is closed", () => {
  expect(shines(opening(false))).toBe(false);
  expect(shines(opening(true))).toBe(true);
  // The same current in the lamp and in the switch, and none of it anywhere while there is one gap.
  expect(run(opening(true)).amps).toMatchObject({ lamp: 1, switch: 1 });
  expect(Object.values(run(opening(false)).amps).every((a) => Math.abs(a) < 1e-9)).toBe(true);
});
test("every circuit of a stage that is on the wall shines at last", () => {
  for (const stage of READY)
    for (const [kind, { from }] of Object.entries(KINDS[stage]))
      for (let level = from; level <= TOP; level++)
        for (let seed = 0; seed < 60; seed++)
          expect(shines(works(make(stage, kind, level, seed)))).toBe(true);
});
test("what can't bear it tears, and the right answer never does", () => {
  for (let seed = 0; seed < 40; seed++) {
    const fuse = make("fuse", "size", 1, seed);
    for (const { id, board } of fuse.choices) {
      if (!board) throw new Error("it is seen on the wall");
      const [size, needed] = [Number(id), Number(fuse.answer)];
      // Too small: it melts though nothing is wrong. Too big: more flows than the wires bear, and it doesn't cut.
      expect(tears(board), fuse.id).toBe(size < needed ? "fuse" : null);
      expect((run(board).amps.fuse ?? 0) > (board.bears ?? 0), fuse.id).toBe(size > needed);
    }
    const guard = make("law", "guard", 1, seed);
    for (const { id, board } of guard.choices)
      if (board && id === guard.answer) expect(tears(board), guard.id).toBeNull();
      else if (board && Number(id) < Number(guard.answer)) expect(tears(board), guard.id).toBe("lamp");
    for (const e of [fuse, guard]) expect(tears(works(e))).toBeNull();
  }
});
test("where nothing on the wall changes and no lamp waits, the current flows while one is asked", () => {
  expect(flows(make("same", "other", 0, 1))).toBe(true);
  expect(flows(make("law", "third", 0, 1))).toBe(true);
  expect(flows(make("ways", "join", 1, 1))).toBe(true);
  // A lamp that shines before one answers would say it.
  for (const [stage, kind] of [
    ["ways", "strong"],
    ["ohms", "wire"],
    ["power", "rate"],
  ] as const)
    expect(flows(make(stage, kind, 0, 1)), kind).toBe(false);
});
test("power begins with the lamp that is known, and each that is added takes as much as it does", () => {
  for (let seed = 0; seed < 60; seed++) {
    expect(draw("power", ground, [], seed).exercise.kind).toBe("adds");
    const e = make("power", "adds", seed % 3, seed);
    const lamps = (b: (typeof e.boards)[number]) => leaves(b.load).filter((p) => p.kind === "lamp");
    const [before, after] = [e.boards[0], e.after];
    if (!before || !after) throw new Error("one sees it before and after");
    expect(lamps(after).length).toBeGreaterThan(lamps(before).length);
    const now = run(after);
    const each = lamps(after).map((p) => now.amps[p.id] ?? 0);
    expect(new Set(each.map((i) => i.toFixed(6))).size).toBe(1);
    // Calm numbers: whole amps, and never more than three in one lamp. And the meter shows all of them together.
    expect([1, 2, 3]).toContain(each[0]);
    const all = leaves(after.load).find((p) => p.as === "meter");
    expect(Number(all?.name)).toBe((each[0] ?? 0) * each.length);
  }
});
test("first it says what is built and why it doesn't work yet, and then that it works and why", () => {
  const { street, onMoment, onFinish } = start();
  expect(street.told.title).toBe("בונים מעגל שמדליק את הפנס הראשון");
  expect(street.told.more).toContain("אין דרך שלמה");
  // Nothing has arrived while it is open, and nothing leads on.
  street.arrived();
  street.on();
  expect([street.scene, street.lit]).toEqual(["first", false]);
  street.press();
  expect(street.told.more).toContain("אל הפנס ובחזרה");
  street.arrived();
  expect(street.told.title).toBe("הפנס הראשון מאיר");
  expect(onMoment).toHaveBeenCalledExactlyOnceWith("switch");
  expect(onFinish).not.toHaveBeenCalled();
});
test("it may be opened again, and that isn't a mistake", () => {
  const { street, onMoment } = start();
  street.press();
  street.arrived();
  street.press();
  expect([street.closed, street.lit]).toEqual([false, false]);
  expect(street.told.more).toContain("נעצר בכל מקום");
  street.press();
  street.arrived();
  expect(onMoment).toHaveBeenCalledTimes(1);
});
test("the hint of the first circuit says where to look, and not what to press", () => {
  const { street } = start();
  expect(street.help).toBe("hint");
  street.ask();
  expect(street.help).toBe(null);
  expect(street.told.more).toMatch(/איפה/);
  expect(street.told.more).not.toMatch(/מפסק|לוחצים/);
});
test("every sign is shown on a circuit that works before the first question", () => {
  const { street } = start();
  close(street);
  const words: string[] = [];
  for (let i = 0; street.scene === "meet" && i < 12; i++) {
    words.push(street.told.title);
    expect(shines(street.shown)).toBe(true);
    street.on();
  }
  expect(words.slice(0, 3)).toEqual(["מטענים", "סוללה", "נורה"]);
  expect(street.scene).toBe("ask");
});
test("a mistake says what is so in this circuit, and every circuit that works brings one more moth to the same lamp", () => {
  const { street } = start();
  close(street);
  for (let moths = 0; moths < 3; moths++) {
    const e = asks(street);
    expect([street.kept(), street.lamp]).toEqual([moths, false]);
    const other = e.choices.find((c) => c.id !== e.answer);
    street.choose(other?.id ?? "");
    expect(street.scene).toBe("ask");
    expect(street.told.more).toBe(other?.tells);
    street.choose(e.answer);
    expect(street.scene).toBe("solved");
    // That it shines is said only once it does.
    expect([street.bright, street.told.title]).toEqual([false, e.ask]);
    street.shone();
    expect([street.bright, street.told]).toEqual([
      true,
      { title: "הפנס מאיר, ועוד פרפר לילה הגיע", more: e.because },
    ]);
    street.on();
  }
  expect(street.kept()).toBe(3);
});
test("help gives two hints, and then another circuit that one goes through and comes back from", () => {
  const { street } = start();
  close(street);
  const e = asks(street);
  const seen = ["hint", "more"].map((help) => {
    expect(street.help).toBe(help);
    street.ask();
    return street.told.more;
  });
  expect(new Set(seen).size).toBe(2);
  expect(street.help).toBe("example");
  street.ask();
  const scenes: Scene[] = [];
  for (let i = 0; street.scene === "example" && i < 9; i++) {
    expect(street.lesson.example?.exercise.id).not.toBe(e.id);
    scenes.push(street.scene);
    street.on();
  }
  expect(scenes.length).toBeGreaterThan(2);
  expect([street.scene, street.lesson.exercise.id]).toEqual(["ask", e.id]);
});
/** Answers one circuit after another until the light of this stage comes back, and says how many there were. */
const finishes = (street: Street) => {
  let made = 0;
  for (; street.scene !== "street" && made < 30; made++) {
    street.choose(asks(street).answer);
    street.shone();
    if (street.scene === "solved") street.on();
  }
  return made;
};
test("whoever can do all of a stage brings back its light, once, and another stage begins with what is made in it", () => {
  const { street, onFinish, onMoment, keep, wait } = start();
  close(street);
  wait(9000);
  const made = finishes(street);
  // Many circuits, and each was made while playing.
  expect(made).toBeGreaterThanOrEqual(5);
  expect(onFinish).toHaveBeenCalledExactlyOnceWith({ correct: made, total: made, durationMs: 9000 });
  expect(onMoment).toHaveBeenLastCalledWith("loop");
  expect(street.told.title).toBe("הפנס נשאר דולק, וכל פרפרי הלילה סביבו");
  expect(street.lamp).toBe(true);
  // All that belongs to the lamp is there, and none of the shops.
  expect([street.kept("loop"), street.kept("source"), street.whole]).toEqual([
    Number.POSITIVE_INFINITY,
    0,
    false,
  ]);
  street.on();
  expect([street.scene, street.stage]).toEqual(["opens", "source"]);
  expect(street.told.title).toBe("מסדרים את הסוללות של שלטי החנויות");
  // Whoever leaves now comes back to the same place, and the lamps are lit.
  const back = start(JSON.parse(JSON.stringify(keep.mock.lastCall?.[0]))).street;
  expect([back.scene, back.stage, back.kept("loop")]).toEqual(["opens", "source", Number.POSITIVE_INFINITY]);
  street.on();
  const more = finishes(street);
  expect(more).toBeGreaterThanOrEqual(4);
  expect(onFinish).toHaveBeenLastCalledWith({ correct: more, total: more, durationMs: 0 });
  expect(street.told.title).toBe("שלטי החנויות מאירים שוב");
  // The same for every stage that stands in the street, each with a light of its own.
  for (const stage of READY.slice(2)) {
    expect([street.kept(stage), street.whole]).toEqual([0, false]);
    street.on();
    expect([street.scene, street.stage]).toEqual(["opens", stage]);
    street.on();
    finishes(street);
    expect(onMoment).toHaveBeenLastCalledWith(stage);
  }
  // And one goes on with more of them, as long as one likes.
  street.on();
  expect([street.scene === "street", street.whole]).toEqual([false, true]);
  street.choose(asks(street).answer);
  street.shone();
  expect(onFinish).toHaveBeenCalledTimes(READY.length);
  const again = start(JSON.parse(JSON.stringify(keep.mock.lastCall?.[0])));
  expect(again.street.whole).toBe(true);
  expect(again.street.scene).not.toBe("first");
});
test("the points at the sides explain while a circuit waits, and never say the answer", () => {
  const { street } = start();
  expect(street.points).toEqual([]);
  close(street);
  expect(street.points).toEqual([]);
  const e = asks(street);
  expect(street.points.length).toBeGreaterThan(0);
  expect(street.points.length).toBeLessThanOrEqual(6);
  // None of them calls before something went wrong.
  expect(street.points.some((p) => p.next || p.open || p.seen)).toBe(false);
  const [first] = street.points;
  street.look(first?.id ?? "");
  expect(street.told).toEqual({ title: first?.asks, more: first?.says });
  expect(street.open?.seen).toBe(true);
  // Another press closes it, and then the question is there as it was.
  street.look(first?.id ?? "");
  expect([street.open, street.told.title]).toEqual([null, e.ask]);
  street.look("nothing");
  expect(street.open).toBeNull();
  // After a mistake the next one that wasn't read calls. Whoever chooses has closed what was open.
  street.look(first?.id ?? "");
  street.choose(e.choices.find((c) => c.id !== e.answer)?.id ?? "");
  expect(street.open).toBeNull();
  expect(street.points.filter((p) => p.next).map((p) => p.id)).toEqual([street.points[1]?.id]);
  street.choose(e.answer);
  expect(street.points).toEqual([]);
});
