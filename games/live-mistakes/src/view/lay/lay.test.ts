import { more, words } from "@brainy/world/mirrors";
import { blend, poseNames } from "@brainy/world/mouth";
import { expect, test } from "vitest";
import game from "../../index";
import { at, gaps, keyTime, type Point } from "../../logic";
import { begin } from "./index";
import { pointsOf, Soft } from "./soft";

const pairs = game.packs[0]?.items ?? [];
/** The tongue of a word where it differs, from the side. */
const tongue = (w: Parameters<typeof at>[0]) =>
  blend(at(w, keyTime(w)).mix as Parameters<typeof blend>[0]).tongue as readonly Point[];

test("every word has its voice, and a mouth that can say it", () => {
  const lay = begin(pairs);
  for (const set of lay.sets) {
    lay.begin(set.id);
    for (const w of lay.words) {
      expect({ ...words, ...more }[w.id], w.id).toBeTruthy();
      for (const [, form] of w.keys) expect(poseNames).toContain(form);
    }
  }
});

test("the tongues lie on each other exactly where it says so, and elsewhere one sees what moved", () => {
  const lay = begin(pairs);
  for (const set of lay.sets) {
    lay.begin(set.id);
    for (const { on, over, what, same = false } of set.lays) {
      const [a, b] = [on, over].map((id) => tongue(lay.words.find((w) => w.id === id) as never)) as [
        Point[],
        Point[],
      ];
      const g = gaps(a, b);
      expect(g.same, `${on} ${over}`).toBe(same);
      expect(what.includes("אותה תנועה")).toBe(g.same);
    }
  }
});

test("a line is taken apart into its points", () => {
  expect(pointsOf("M1.0,2.0C0,0,0,0,3.5,-4C1,1,1,1,5,6")).toEqual([
    [1, 2],
    [3.5, -4],
    [5, 6],
  ]);
});

test("the mouth goes over softly from one word to another", () => {
  const lay = begin(pairs);
  const [beg, bag] = lay.words as [never, never];
  const soft = new Soft();
  const first = soft.of(beg).at(0.2);
  soft.over();
  const next = soft.of(bag).at(0.2);
  // At the first moment it is still where it was.
  const much = Object.fromEntries(next.mix);
  for (const [form, k] of first.mix) expect(much[form]).toBeCloseTo(k, 2);
});
