import { expect, test } from "vitest";
import pack from "../packs/garden-kin.json";
import { KIN_HINTS, KIN_POINTS, KIN_TOP, Kin, threesOfKin } from "./kin";
import { kinTask } from "./kin-item";

const task = kinTask.parse(pack.items[0]);
const threes = threesOfKin(task);
const kin = new Kin(task);
/** A chance that is the same each time. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

test("the numbers are those that a second source gives", () => {
  for (const [a, b, n] of [
    ["whale", "cow", 2],
    ["whale", "dog", 3],
    ["whale", "chicken", 9],
    ["duck", "rabbit", 6],
    ["duck", "kangaroo", 10],
  ] as const)
    expect(kin.between(a, b), `${a} ${b}`).toBe(n);
});

test("there are many of them, each is clear, and the protein says what the tree of life says", () => {
  expect(threes.length).toBeGreaterThan(300);
  for (let level = 0; level <= KIN_TOP; level++)
    expect(threes.filter((t) => t.level === level).length, `level ${level}`).toBeGreaterThan(12);
  const branch = (id: string) => kin.being(id)?.branch.join(" ") ?? "";
  for (const { who, near, far } of threes) {
    expect(kin.between(who, far) - kin.between(who, near)).toBeGreaterThanOrEqual(6);
    const shared = (o: string) => {
      const [a, b] = [branch(who).split(" "), branch(o).split(" ")];
      let n = 0;
      while (a[n] && a[n] === b[n]) n++;
      return n;
    };
    expect(shared(near), `${who} ${near} ${far}`).toBeGreaterThan(shared(far));
  }
  // Here the protein can't tell, so it isn't asked.
  expect(threes.some((t) => t.who === "whale" && [t.near, t.far].sort().join() === "cow,rabbit")).toBe(false);
  // The one that the drawing shows is there, and it is one where the eye is wrong.
  expect(threes.find((t) => t.id.startsWith("whale-cow-tuna"))).toMatchObject({ level: 0, trap: true });
});

test("over many visits nothing comes twice in a row, and the answer lies on both sides", () => {
  const sides = [0, 0];
  const first = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const game = new Kin(task, seeded(seed * 7919));
    first.add(game.state.three.id);
    const before: string[] = [];
    for (let i = 0; i < 12; i++) {
      const { three, two } = game.state;
      expect(before).not.toContain(three.id);
      before.push(three.id);
      const at = two.indexOf(three.near);
      sides[at] = (sides[at] ?? 0) + 1;
      expect([...two].sort()).toEqual([three.near, three.far].sort());
      game.guess(i % 2);
      game.look(0);
      game.look(1);
      game.on();
      game.on();
    }
  }
  expect(Math.min(...sides)).toBeGreaterThan(250);
  expect(first.size).toBeGreaterThan(10);
});

test("one guesses, compares both in any order, and only then sees why", () => {
  const game = new Kin(task);
  const { two, three } = game.state;
  game.look(0);
  game.on();
  expect(game.state).toMatchObject({ part: "ask", seen: [] });
  expect(game.thought).toBeNull();
  game.guess(1);
  expect(game.thought).toBe(two[1] === three.near);
  game.on();
  expect(game.state).toMatchObject({ part: "look", shown: null });
  game.look(1);
  game.on();
  expect(game.state.part).toBe("look");
  game.look(1);
  expect(game.done).toBe(false);
  game.look(0);
  expect(game.done).toBe(true);
  game.on();
  expect(game.state).toMatchObject({ part: "tree", found: 1, three });
  game.on();
  expect(game.state).toMatchObject({ part: "ask", guess: null, seen: [], found: 1 });
  expect(game.state.three.id).not.toBe(three.id);
});

test("the points open and close at every step, and the help goes round", () => {
  const game = new Kin(task);
  const all = () => {
    for (const p of KIN_POINTS) {
      game.press(p);
      expect(game.state.point).toBe(p);
      // What the ring shows is told to whoever has seen a ring.
      if (p === "protein" && game.state.shown !== null) {
        game.press(p);
        expect(game.state).toMatchObject({ point: p, page: 1 });
      }
      game.press(p);
      expect(game.state.point).toBeNull();
    }
    for (let i = 0; i < KIN_HINTS; i++) game.hint();
    expect(game.state.hints).toBe(KIN_HINTS);
    game.press("time");
    game.leave();
    expect(game.state).toMatchObject({ hints: 0, point: null });
  };
  all();
  game.guess(0);
  all();
  game.look(0);
  all();
  game.look(1);
  game.on();
  all();
  expect(game.state.opened).toHaveLength(KIN_POINTS.length);
});

test("somebody else is asked about each time", () => {
  const game = new Kin(task);
  for (let i = 0; i < 60; i++) {
    const { who } = game.state.three;
    game.guess(i % 2);
    game.look(0);
    game.look(1);
    game.on();
    game.on();
    expect(game.state.three.who).not.toBe(who);
  }
});
