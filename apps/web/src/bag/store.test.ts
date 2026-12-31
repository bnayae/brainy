import { expect, test } from "vitest";
import { addedIn, after, type Bag, empty, needs, readBag, sundayOf, swap, take } from "./store";
import { type Area, areas, efforts, things } from "./things";

const name = "geometry-fields";
const area = areas[name] as Area;
const day = (d: number) => new Date(2027, 0, d);
/** So many efforts, each shown right after it brought something. Answers with which effort brought what. */
function play(times: number, from: Bag = empty) {
  let bag = from;
  const got: string[] = [];
  for (let i = 1; i <= times; i++) {
    bag = after(bag, name, area, "other-way");
    const thing = bag.areas[name]?.waits?.thing;
    if (thing) got.push(`${i} ${thing}`);
    bag = take(bag, name, day(5));
  }
  return { bag, got };
}

test("the same efforts always bring the same things, and nothing is drawn by luck", () => {
  const random = Math.random;
  Math.random = () => {
    throw new Error("a draw");
  };
  try {
    const { got, bag } = play(14);
    expect(got).toEqual(["1 clover", "4 clover", "6 apple", "10 clover", "13 clover"]);
    expect(play(14).got).toEqual(got);
    expect(bag.held).toEqual({ clover: 4, apple: 1 });
  } finally {
    Math.random = random;
  }
  expect([0, 1, 2, 3, 4, 5].map(needs)).toEqual([1, 3, 2, 4, 3, 2]);
});

test("one thing at most waits for the end of a round, and it isn't lost", () => {
  let bag = after(empty, name, area, "knows-why");
  const waits = { thing: "clover", effort: "knows-why" };
  expect(bag.areas[name]?.waits).toEqual(waits);
  for (let i = 0; i < 9; i++) bag = after(bag, name, area, "other-way");
  expect(bag.areas[name]).toEqual({ finds: 1, efforts: 0, waits });
  // Also after the app was closed.
  bag = readBag(JSON.parse(JSON.stringify(bag)), things, areas);
  expect(take(bag, name).held).toEqual({ clover: 1 });
  expect(take(take(bag, name), name).held).toEqual({ clover: 1 });
  expect(after(bag, name, area, "finished")).toBe(bag);
});

test("the number of the week begins again on Sunday, and what is in the bag stays", () => {
  expect([3, 5, 9, 10].map((d) => sundayOf(day(d)))).toEqual([
    "2027-01-03",
    "2027-01-03",
    "2027-01-03",
    "2027-01-10",
  ]);
  const { bag } = play(6);
  expect(addedIn(bag, day(9))).toBe(3);
  expect(addedIn(bag, day(10))).toBe(0);
  expect(bag.held).toEqual({ clover: 2, apple: 1 });
  let next = after(
    after(after(after(bag, name, area, "other-way"), name, area, "other-way"), name, area, "other-way"),
    name,
    area,
    "other-way",
  );
  next = take(next, name, day(11));
  expect(addedIn(next, day(11))).toBe(1);
});

test("one is given for one, always the same, and as many are seen as the week says", () => {
  const { bag } = play(6);
  const fed = swap(bag, "clover", "milk");
  expect(fed.held).toEqual({ clover: 1, apple: 1, milk: 1 });
  expect(Object.values(fed.held).reduce((a, b) => a + b, 0)).toBe(addedIn(fed, day(5)));
  expect(swap(empty, "clover", "milk")).toBe(empty);
});

test("what was kept long ago is read as far as it makes sense", () => {
  expect(readBag(undefined, things, areas)).toEqual(empty);
  expect(readBag("[]", things, areas)).toEqual(empty);
  expect(
    readBag(
      {
        held: { clover: 2, gold: 5, apple: -1 },
        areas: { [name]: { finds: 2, efforts: 1, waits: { thing: "gold", effort: "other-way" } }, moon: {} },
        week: 7,
      },
      things,
      areas,
    ),
  ).toEqual({ held: { clover: 2 }, areas: { [name]: { finds: 2, efforts: 1 } } });
});

test("everything that is found has a picture and a name, and what is given becomes something that is there", () => {
  for (const { order, all } of Object.values(areas))
    for (const id of [...order, ...all]) expect(things[id]).toBeTruthy();
  for (const { becomes, picture, about, inside } of Object.values(things)) {
    expect(picture).toBeTruthy();
    if (becomes) expect(things[becomes]).toBeTruthy();
    expect(!!about || !!inside).toBe(true);
  }
  // What was found was found by an effort, and never won.
  expect(Object.values(efforts).join(" ")).not.toMatch(/זכי|מזל|מהר/);
});
