import { expect, test } from "vitest";
import { lands } from "..";
import {
  AIR,
  enough,
  fits,
  homesOf,
  LANDS_TOP,
  LATS,
  Lands,
  type LandsTask,
  landsNothing,
  mildAt,
  PLANTS,
  SPREAD,
  zeroAt,
} from "./index";

const tasks = lands.packs[0]?.items ?? [];
/** One has looked around before it is asked. */
const looked = (game: Lands) => {
  const { ask } = game.state;
  if (ask.is === "look" || ask.is === "beam") for (let i = 0; i < 3; i++) game.visit(i);
  game.ask();
  return game;
};
const only = (task: LandsTask, random = () => 0.4) =>
  looked(new Lands({ tasks: [task], kept: { ...landsNothing, at: task.level }, keep() {}, random }));
const right = (game: Lands) => game.state.ask.of.findIndex((_, i) => fits(game.state.ask, i));

test("each plant has its home, and no tree grows on the ice", () => {
  expect(homesOf("banana")).toEqual([0]);
  expect(homesOf("palm")).toEqual([30]);
  expect(homesOf("oak")).toEqual([45]);
  expect(homesOf("fir")).toEqual([45, 60]);
  for (const plant of PLANTS) for (const lat of homesOf(plant)) expect(AIR[lat]).not.toBe("ice");
});

test("the numbers of the sun and of the mountain are true", () => {
  expect(SPREAD).toBe(2);
  expect(zeroAt(27)).toBe(4.5);
  expect(mildAt(27)).toBe(3);
  for (const task of tasks)
    if (task.ask === "peak") {
      expect(task.warm - 6 * zeroAt(task.warm)).toBe(0);
      expect(task.warm - 6 * mildAt(task.warm)).toBe(9);
      expect(zeroAt(task.warm)).toBeLessThanOrEqual(5);
    }
});

test("every level has enough tasks, and each comes to its end whatever is right", () => {
  for (let level = 0; level <= LANDS_TOP; level++)
    expect(tasks.filter((t) => t.level === level).length, `${level}`).toBeGreaterThan(3);
  for (const task of tasks)
    for (const chance of [0, 0.3, 0.6, 0.99]) {
      // Each of the places that are right leads on.
      const ways = only(task, () => chance).state.ask;
      ways.of.forEach((_, i) => {
        if (!fits(ways, i)) return;
        const game = only(task, () => chance);
        game.choose(i);
        for (let k = 0; k < 2 && game.state.phase !== "done"; k++) {
          const { ask } = game.state;
          expect(new Set<unknown>(ask.of).size, task.id).toBe(ask.of.length);
          expect(
            ask.of.filter((_, j) => fits(ask, j)),
            `${task.id} ${ask.is}`,
          ).toHaveLength(1);
          game.choose(right(game));
        }
        expect(game.state.phase, task.id).toBe("done");
      });
    }
});

test("what was wrong stays closed, and the same is asked until it is right", () => {
  const game = only(tasks.find((t) => t.id === "plant-fir") as LandsTask);
  game.choose(0);
  expect(game.state).toMatchObject({ phase: "unsure", chosen: 0, tried: [0], missed: 1 });
  game.choose(0);
  expect(game.state.missed).toBe(1);
  game.choose(LATS.indexOf(60));
  expect(game.state.ask).toMatchObject({ is: "air", lat: 60, plant: "fir" });
  expect(game.state.phase).toBe("ask");
});

test("who leaves in the middle finds it as it was, and what is over begins anew", () => {
  const game = only(tasks.find((t) => t.ask === "sun") as LandsTask);
  const was = game.state;
  game.leave();
  expect(game.state).toBe(was);
  game.choose(right(game));
  expect(game.state.phase).toBe("done");
  game.leave();
  expect(game.state).toMatchObject({ phase: "ask", solved: 1, tried: [] });
});

test("whoever comes for the first time looks around, and nothing is asked before three places", () => {
  const game = new Lands({
    tasks: tasks.filter((t) => t.ask === "plant"),
    kept: landsNothing,
    keep() {},
    random: () => 0.4,
  });
  expect(game.state.ask.is).toBe("look");
  game.choose(0);
  game.visit(0);
  game.visit(0);
  game.visit(3);
  game.ask();
  expect(game.state).toMatchObject({ open: [0, 45], missed: 0, ask: { is: "look" } });
  game.visit(6);
  expect(enough(game.state)).toBe(true);
  game.ask();
  expect(game.state.ask.is).toBe("plant");
  // It is asked at once for whoever has been here before.
  game.choose(right(game));
  game.choose(right(game));
  game.next();
  expect(game.state.ask.is).toBe("plant");
});

test("the beam is seen on the equator and far from it before it is asked why", () => {
  const game = new Lands({
    tasks: tasks.filter((t) => t.id === "sun-cold"),
    kept: { ...landsNothing, at: 1 },
    keep() {},
  });
  expect(game.state.ask.is).toBe("beam");
  for (const i of [0, 1]) game.visit(i);
  expect(enough(game.state)).toBe(false);
  game.visit(2);
  game.ask();
  expect(game.state.ask.is).toBe("cold");
});

test("for who made a mistake before, two in a row lead up, and it is kept", () => {
  let kept: typeof landsNothing = { at: 0, run: 0, lately: [] };
  const game = new Lands({
    tasks,
    kept,
    keep: (k) => {
      kept = k;
    },
    random: () => 0.2,
  });
  for (let n = 0; n < 2; n++) {
    looked(game);
    while (game.state.phase !== "done") game.choose(right(game));
    game.next();
  }
  expect(kept.at).toBe(1);
  expect(kept.lately).toHaveLength(2);
});
