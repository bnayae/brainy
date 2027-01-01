import { expect, test } from "vitest";
import json from "../packs/lay.json";
import pairs from "../packs/pairs.json";
import { ends, gaps, Lay, layPack, long, meant, type Word } from "./index";

const pack = layPack.parse(json);
const words = [...pack.words, ...pairs.items.flatMap((p) => [p.want, p.got] as unknown as Word[])];
const begin = (saved?: unknown) => new Lay(pack.items, words, saved);
const wide = { at: [0, 1, 3, 1], widest: 2, same: false };

test("one hears two words, lays one over the other, finds what moved, and goes on", () => {
  const lay = begin();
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
  expect([lay.state.step, lay.state.missed]).toEqual(["where", true]);
  lay.found(2, wide);
  expect(lay.state.step).toBe("told");
  expect(lay.what).toContain("bag");
  // Now all of them may be tried, and what was told isn't said of two others.
  lay.touch("bug");
  expect([lay.state.word.id, lay.state.over?.id, lay.what]).toEqual(["bug", "bag", null]);
  lay.go();
  expect([lay.state.lay.over, lay.next]).toEqual(["bug", "bug"]);
});

test("one goes through all of it, and begins again", () => {
  const lay = begin();
  const seen: string[] = [];
  for (let i = 0; i < 40 && lay.state.step !== "end"; i++) {
    if (lay.next) lay.touch(lay.next);
    else if (lay.state.step === "lay") lay.lay();
    else if (lay.state.step === "where") {
      seen.push(`${lay.state.word.id}-${lay.state.over?.id}`);
      lay.go();
    } else lay.go();
  }
  expect(seen).toEqual(["beg-bag", "bag-bug", "sheep-ship", "pen-pan", "pan-cat", "three-tree"]);
  expect(lay.begun).toBeNull();
  lay.go();
  expect(lay.next).toBe("beg");
});

test("whoever comes back is at the same two words", () => {
  const lay = begin({ set: "pen-pan-cat", lay: 1 });
  expect([lay.state.lay.over, lay.next]).toEqual(["cat", "cat"]);
  expect(lay.begun).toEqual({ set: "pen-pan-cat", lay: 1 });
  for (const old of [null, 3, { set: "nothing" }, { set: "sheep-ship", lay: 7 }])
    expect(begin(old).state).toBeTruthy();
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
