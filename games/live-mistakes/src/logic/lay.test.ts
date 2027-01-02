import { expect, test } from "vitest";
import json from "../packs/lay.json";
import pairs from "../packs/pairs.json";
import { ends, gaps, keyStage, Lay, layPack, long, meant, ROUND, type Word } from "./index";

const pack = layPack.parse(json);
const words = [...pack.words, ...pairs.items.flatMap((p) => [p.want, p.got] as unknown as Word[])];
/** By chance, but the same every time. */
const chance = (seed = 7) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const begin = (saved?: unknown, seed?: number) => new Lay(pack.items, words, saved, chance(seed));
const wholes = (id: string) => ({ set: id, lay: 0 });
const wide = { at: [0, 1, 3, 1], widest: 2, same: false };

test("one hears two words, lays one over the other, finds what moved, and goes on", () => {
  const lay = begin(wholes("beg-bag-bug"));
  expect(lay.next).toBe("beg");
  lay.touch("beg");
  expect([lay.state.step, lay.next]).toEqual(["hear", "bag"]);
  // Nothing is laid before both were heard.
  lay.lay();
  expect(lay.state.over).toBeNull();
  lay.touch("bag");
  expect([lay.state.step, lay.next]).toEqual(["lay", null]);
  lay.lay();
  expect([lay.state.word.id, lay.state.over?.id]).toEqual(["beg", "bag"]);
  // A touch on the other word turns them round.
  lay.touch("bag");
  expect([lay.state.word.id, lay.state.over?.id]).toEqual(["bag", "beg"]);
  lay.touch("bug");
  expect(lay.state.word.id).toBe("bag");
  lay.found(0, wide);
  expect([lay.state.step, lay.state.missed]).toEqual(["where", "little"]);
  lay.found(2, wide);
  expect(lay.state.step).toBe("told");
  expect(lay.what).toContain("bag");
  // Now all of them may be tried, and what was told isn't said of two others.
  lay.touch("bug");
  expect([lay.state.word.id, lay.state.over?.id, lay.what]).toEqual(["bug", "bag", null]);
  lay.go();
  expect([lay.state.lay.over, lay.next]).toEqual(["bug", "bug"]);
});

/** Goes through one round, and tells which sets were in it. */
function through(lay: Lay) {
  const seen: string[] = [];
  for (let i = 0; i < 60 && lay.state.step !== "end"; i++) {
    if (!seen.includes(lay.state.set.id)) seen.push(lay.state.set.id);
    if (lay.next) lay.touch(lay.next);
    else if (lay.state.step === "lay") lay.lay();
    else lay.go();
  }
  return seen;
}
test("a round is a few sets by chance, and the next ones bring what nobody saw yet", () => {
  const lay = begin();
  const rounds: string[][] = [];
  while (rounds.flat().length < pack.items.length) {
    rounds.push(through(lay));
    expect(lay.state.step).toBe("end");
    expect(lay.begun).toBeNull();
    lay.go();
  }
  const [first = [], second = []] = rounds;
  expect(first).toHaveLength(ROUND);
  expect(second.some((id) => first.includes(id))).toBe(false);
  expect(new Set(rounds.flat()).size).toBe(pack.items.length);
  // Another time it is another order.
  const others = [1, 2, 3, 4, 5].map((seed) => through(begin(null, seed)).join());
  expect(new Set(others).size).toBeGreaterThan(3);
});

test("whoever comes back is at the same two words of the same round", () => {
  const lay = begin({ set: "pen-pan-cat", lay: 1 });
  expect([lay.state.lay.over, lay.next]).toEqual(["cat", "cat"]);
  expect(lay.begun).toMatchObject({ set: "pen-pan-cat", lay: 1 });
  lay.touch("cat");
  lay.lay();
  lay.go();
  lay.go();
  const again = begin(lay.begun, 99);
  expect(again.begun).toEqual(lay.begun);
  expect(again.sets.map((s) => s.id)).toEqual(lay.sets.map((s) => s.id));
  for (const old of [
    null,
    3,
    { set: "nothing" },
    { set: "sheep-ship", lay: 7 },
    { set: "at-hat", round: [5] },
  ])
    expect(begin(old).state).toBeTruthy();
});

test("where only the throat tells them apart one finds it there, and nothing says so before", () => {
  const lay = begin(wholes("think-this"));
  for (const id of ["think", "this"]) lay.touch(id);
  lay.lay();
  lay.found(2, { ...wide, same: true });
  expect([lay.state.step, lay.state.missed]).toEqual(["where", "same"]);
  lay.feel("lips");
  expect([lay.state.step, lay.state.missed]).toEqual(["where", "less"]);
  // Whoever turns the two round looks again, and nothing of the miss stays.
  lay.touch("this");
  expect([lay.state.word.id, lay.state.missed]).toEqual(["this", null]);
  lay.feel("throat");
  expect(lay.state.step).toBe("told");
});

test("where the lips tell them apart the tongue isn't enough", () => {
  const lay = begin(wholes("vet-wet"));
  for (const id of ["vet", "wet"]) lay.touch(id);
  lay.lay();
  lay.found(2, wide);
  expect([lay.state.step, lay.state.missed]).toEqual(["where", "less"]);
  lay.feel("lips");
  expect(lay.state.step).toBe("told");
});

test("ship is looked at where it begins beside chip, and at its vowel beside sheep", () => {
  const at = (set: string) => {
    const w = begin(wholes(set)).words.find((w) => w.id === "ship") as Word;
    return [keyStage(w), w.hot[0]];
  };
  expect(at("ship-chip")).toEqual([0, 0]);
  expect(at("sheep-ship")).toEqual([1, 2]);
});

test("a place is as far as the other line is from it, also between its points", () => {
  const flat = [0, 1, 2, 3].map((x) => [x, 0] as const);
  const bent = [
    [0, 0],
    [1, 0],
    [2, 2],
    [3, 0],
  ] as const;
  const g = gaps(bent, flat);
  expect(g.widest).toBe(2);
  expect(g.at[2]).toBeCloseTo(2);
  expect(g.same).toBe(false);
  expect(
    gaps(flat, [
      [-1, 0],
      [5, 0],
    ]).same,
  ).toBe(true);
  expect(meant([2.1, 1.6], bent, flat)).toBe(2);
});

test("every new word has a slow look that is long enough, and ends in quiet", () => {
  for (const w of pack.words) {
    expect(long(w)).toBeGreaterThan(4);
    expect(ends(w)).toBeLessThan(long(w));
  }
});
