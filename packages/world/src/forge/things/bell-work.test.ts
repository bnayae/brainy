import type { Vector3 } from "three";
import { expect, test } from "vitest";
import { ANVIL } from "../site";
import { BellWork } from "./bell-work";
import { hand, seen } from "./hand.fake";

const look = (w: BellWork) => {
  w.group.updateMatrixWorld(true);
  return seen(w).map((m) => m.matrixWorld.elements.map((v) => v.toFixed(3)).join());
};

test("one knocks on its side, over the anvil, and a hard blow cracks it", async () => {
  const work = new BellWork();
  work.fresh("good", 0);
  work.comes([0, 1, 0], 1);
  const strikes: Vector3[][] = [work.blows()];
  const hits: string[] = [];
  await work.tries("hard", hand(strikes), (says) => hits.push(says));
  expect(hits).toEqual(["bell", "thud", "thud"]);
  for (const p of strikes.flat()) {
    expect(Math.hypot(p.x - ANVIL.x, p.z - ANVIL.z)).toBeLessThan(0.4);
    expect(p.y).toBeGreaterThan(ANVIL.y);
    expect(p.y).toBeLessThan(ANVIL.y + 0.6);
  }
});
test("two bells are compared, each with its parts, and the long sound is ours", async () => {
  const work = new BellWork();
  await work.stands();
  expect(work.letters().map((l) => l.name)).toEqual(["Cu + Sn"]);
  const hits: string[] = [];
  await work.tries("long", hand(), (says) => hits.push(says));
  expect(hits).toEqual(["bell", "clang"]);
  expect(work.letters().map((l) => l.name)).toEqual(["4 Cu : 1 Sn", "9 Cu : 1 Sn"]);
});
test("whoever comes back to what was tried sees the same as whoever stayed", async () => {
  for (const id of ["hard", "long"]) {
    const [stayed, back] = [new BellWork(), new BellWork()];
    await stayed.stands();
    await stayed.tries(id, hand(), () => {});
    back.tried(id);
    expect(look(back)).toEqual(look(stayed));
    expect(back.letters()).toEqual(stayed.letters());
  }
});
test("what was made stays in its place, and nothing else is left when one walks away", async () => {
  const work = new BellWork();
  expect(seen(work)).toHaveLength(0);
  await work.stands();
  await work.fits(hand());
  const kept = seen(work).length;
  expect(kept).toBeGreaterThan(0);
  await work.tries("long", hand(), () => {});
  work.clear();
  expect(seen(work)).toHaveLength(kept);
  work.kept(false);
  expect(seen(work)).toHaveLength(0);
});
