import { expect, test } from "vitest";
import { type Answer, animals, breathes, FOLLOWS, Sea, seaTask } from "./sea";

/** The same numbers for the same seed. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const mammal = (s: Sea) => s.state.task.pair.find(breathes) as Answer;
const fish = (s: Sea) => s.state.task.pair.find((a) => !breathes(a)) as Answer;
const far = (s: Sea, right: boolean): Answer => (breathes(s.far as never) === right ? "up" : "stays");

test("there is always one that breathes air and one fish, and the other two come by later", () => {
  const met = new Set<string>();
  for (let i = 1; i < 200; i++) {
    const { pair, far, answers } = seaTask(dice(i * 7919));
    expect(pair.filter(breathes)).toHaveLength(1);
    expect([...pair, ...far].sort()).toEqual(Object.keys(animals).sort());
    expect([...answers].sort()).toEqual([...pair, "both"].sort());
    met.add(answers.join());
  }
  expect(met.size).toBeGreaterThan(10);
  expect([...seaTask(dice(5), true).pair].sort()).toEqual(["blue-shark", "dolphin"]);
});

test("a wrong guess shows what happens, and one guesses again", () => {
  const s = new Sea(dice(3), true);
  s.choose("both");
  expect(s.follows).toEqual(s.state.task.pair);
  expect(s.answers).toEqual([]);
  s.saw();
  expect(s.state.phase).toBe("saw");
  s.next();
  expect(s.state).toMatchObject({ phase: "guess", tried: ["both"], round: 0 });
  s.choose("both");
  expect(s.state.phase).toBe("guess");
  s.tick(FOLLOWS);
  s.choose(fish(s));
  expect(s.follows).toEqual([fish(s)]);
  s.tick(FOLLOWS - 1);
  expect(s.state.phase).toBe("follows");
  s.tick(1);
  s.next();
  s.choose(mammal(s));
  s.saw();
  expect(s.state).toMatchObject({ phase: "right", wrong: 2, right: 1 });
});

test("then one is known only by its tail. Whoever misses it gets another one, and nobody stays there for ever", () => {
  for (const hits of [[true], [false, true], [false, false]]) {
    const s = new Sea(dice(11));
    s.choose(mammal(s));
    s.saw();
    s.next();
    for (const hit of hits) {
      expect(s.state.phase).toBe("guess");
      expect(s.points).toEqual(["tail", "jelly"]);
      s.choose(far(s, hit));
      expect(s.follows).toEqual([s.far]);
      s.saw();
      expect(s.state.phase).toBe(hit ? "right" : "saw");
      s.next();
    }
    expect(s.state.phase).toBe("over");
  }
});

test("what lies at the sides opens and closes, and the example changes nothing of one's own", () => {
  const s = new Sea(dice(2));
  s.point("tail");
  s.point("head");
  expect(s.state).toMatchObject({ point: "head", seen: ["tail", "head"] });
  s.point("head");
  expect(s.state.point).toBe(null);
  const was = s.state.task;
  s.hint();
  s.hint();
  expect(s.hints).toBe(false);
  s.shows("open");
  expect(s.answers).toEqual([]);
  s.shows("on");
  s.shows("on");
  s.shows("on");
  expect(s.example.on).toBe(false);
  expect(s.state.task).toBe(was);
});

test("whoever comes back finds the same animals, and what isn't whole begins anew", () => {
  const s = new Sea(dice(8));
  s.choose(mammal(s));
  s.saw();
  s.next();
  const back = new Sea(dice(99), false, JSON.parse(JSON.stringify(s.keeps)));
  expect(back.keeps).toEqual(s.keeps);
  expect(back.far).toBe(s.far);
  for (const bad of [
    1,
    {},
    { pair: ["dolphin", "grey-whale"], far: ["blue-shark", "whale-shark"], round: 0 },
    { ...s.keeps, round: 9 },
  ])
    expect(new Sea(dice(4), true, bad).state.round).toBe(0);
});
