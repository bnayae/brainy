import { SaysContext } from "@brainy/ui";
import { renderHook } from "@testing-library/react";
import { createElement } from "react";
import { beforeEach, expect, test } from "vitest";
import { soFar as falls } from "../../../../games/physics-street/src/logic";
import { soFar as sails } from "../../../../games/wind-sailing/src/logic";
import { useSoFar } from "../../../../packages/ui/src/went";
import { gateTo } from "../games";
import { lit, type Moment, Path } from "./path";

/** What the two games have in common in their state, as far as it is told. */
interface At {
  round: { id: string };
  misses: number;
  hits: number;
  done: boolean;
}

beforeEach(() => localStorage.clear());
const at = (place: string, day = 100) => {
  const path = new Path(() => day);
  const glad: Moment[] = [];
  path.glad = (m) => glad.push(m);
  path.hear("in", place);
  return { path, glad };
};
const names = () => lit().map((l) => l.skill);

test("two different tasks that one solved alone light a skill, with its day", () => {
  const { path, glad } = at("times");
  path.hear("right", "apples-take-8-3");
  path.hear("right", "apples-take-8-3");
  expect(lit()).toEqual([]);
  path.hear("right", "apples-take-9-4");
  expect(lit()).toEqual([{ skill: "apples-take", day: 100, hinted: false }]);
  expect(glad.map((g) => g.lit)).toEqual([[], [], ["apples-take"]]);
});

test("what came after a mistake or a hint doesn't count yet, and the hint is remembered", () => {
  const { path } = at("fractions");
  path.hear("hint", "towers-add-1-2-1-4");
  path.hear("right", "towers-add-1-2-1-4");
  path.hear("wrong", "towers-add-1-3-1-6");
  path.hear("right", "towers-add-1-3-1-6");
  expect(lit()).toEqual([]);
  path.hear("right", "towers-add-1-4-3-8");
  path.hear("right", "towers-add-1-2-3-8");
  expect(lit()).toEqual([{ skill: "fraction-common", day: 100, hinted: true }]);
});

test("whoever goes up fast has also what the harder one stands on", () => {
  const { path } = at("times");
  path.hear("right", "apples-take-8-3");
  path.hear("right", "apples-ten-14-6");
  expect(names()).toEqual(["apples-take"]);
  path.hear("right", "apples-rows-47-30");
  expect(names()).toEqual(["apples-take", "apples-ten"]);
});

test("one whole discovery is enough, also after some tries, and never when the last word was a mistake", () => {
  const { path } = at("rain");
  path.hear("wrong", "bring");
  path.hear("right", "bring");
  path.hear("over", "bring");
  expect(names()).toEqual(["water-vapour", "clouds"]);
  const two = at("mirrors");
  two.path.hear("wrong", "three-tree");
  two.path.hear("over", "three-tree");
  expect(names()).toHaveLength(2);
});

test("a round with several questions counts once", () => {
  const { path } = at("forge");
  for (const plate of ["foot", "shin"]) {
    for (let i = 0; i < 3; i++) path.hear("right", plate);
    expect(names()).toEqual([]);
    path.hear("over", plate);
  }
  expect(names()).toEqual(["ratio-parts"]);
});

test("whoever played before there were lanterns has theirs, at the beginning and without a day", () => {
  localStorage.setItem(
    "brainy.keep.times-house",
    JSON.stringify({ at: 1, run: 0, beside: { apples: { at: 2, run: 1, lately: [] } } }),
  );
  localStorage.setItem("brainy.keep.lands-grow", "broken");
  expect(lit()).toEqual(
    ["times-table", "apples-take", "apples-ten"].map((skill) => ({ skill, day: null, hinted: false })),
  );
  // From here on it is the lanterns that count, and not how far one is in a street.
  localStorage.setItem("brainy.keep.times-house", JSON.stringify({ at: 4, run: 0 }));
  expect(lit()).toHaveLength(3);
});

test("what is understood is never taken away, and its day stays", () => {
  const { path } = at("physics", 5);
  path.hear("over", "first");
  const later = at("physics", 9).path;
  later.hear("hint", "first");
  later.hear("wrong", "first");
  later.hear("over", "twins");
  expect(lit()).toEqual([{ skill: "fall-together", day: 5, hinted: false }]);
});

test("something broken in the memory is as if it wasn't there", () => {
  localStorage.setItem(
    "brainy.keep.path",
    JSON.stringify({ "apples-take": 3, "apples-ten": { n: 2, d: 7 }, clouds: null }),
  );
  expect(names()).toEqual(["apples-ten"]);
});

test("the sailing and the cart with the balloon light their lanterns through what the games themselves say", () => {
  for (const [game, soFar, names] of [
    [
      "wind-sailing",
      (s: At) => sails(s as unknown as Parameters<typeof sails>[0]),
      [
        ["behind", ["wind-pushes"]],
        ["beside", ["trims-a-sail"]],
        ["close", ["angle-to-the-wind", "balance-of-forces"]],
        ["strait", ["plans-a-zigzag"]],
      ],
    ],
    [
      "physics-street",
      (s: At) => falls(s as unknown as Parameters<typeof falls>[0]),
      [["puff", ["push-back"]]],
    ],
  ] as const) {
    const { path, glad } = at(gateTo(game) as string);
    const { rerender, unmount } = renderHook(({ s }) => useSoFar(soFar(s)), {
      initialProps: { s: { round: { id: "" }, misses: 0, hits: 0, done: false } },
      wrapper: ({ children }) =>
        createElement(SaysContext.Provider, { value: (w, a) => path.hear(w, a) }, children),
    });
    for (const [id, skills] of names) {
      const round = { id };
      rerender({ s: { round, misses: 0, hits: 0, done: false } });
      // It may go wrong on the way, and it counts when one came through it.
      rerender({ s: { round, misses: 1, hits: 0, done: false } });
      rerender({ s: { round, misses: 1, hits: 1, done: true } });
      expect(glad.at(-1), id).toMatchObject({ at: id, lit: skills });
    }
    unmount();
  }
});
