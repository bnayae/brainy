import { Vector3 } from "three";
import { expect, test } from "vitest";
import { ANVIL } from "../site";
import { FlowerWork } from "./flower-work";
import { hand, seen } from "./hand.fake";

const look = (w: FlowerWork) => {
  w.group.updateMatrixWorld(true);
  return seen(w).map((m) => m.matrixWorld.elements.map((v) => v.toFixed(3)).join());
};
test("the hammer lands on its leaves, over the anvil", () => {
  const work = new FlowerWork();
  work.fresh("good", 0);
  work.comes([0, 1, 0], 1);
  expect(work.blows()).toHaveLength(3);
  for (const p of work.blows()) {
    expect(Math.hypot(p.x - ANVIL.x, p.z - ANVIL.z)).toBeLessThan(0.4);
    expect(p.y).toBeGreaterThan(ANVIL.y + 0.2);
    expect(p.y).toBeLessThan(ANVIL.y + 0.9);
  }
});
test("gold is heavier: its side of the balance goes down, and both hang where the threads end", async () => {
  const work = new FlowerWork();
  await work.tries("weigh", hand(), () => {});
  const [brass, gold] = work.letters().map((l) => new Vector3(...l.at));
  expect(work.letters().map((l) => l.name)).toEqual(["Cu + Zn", "Au"]);
  expect((brass?.y ?? 0) - (gold?.y ?? 9)).toBeGreaterThan(0.15);
  for (const p of [brass, gold]) expect(p?.y).toBeGreaterThan(ANVIL.y + 0.3);
});
test("whoever comes back to what was tried sees the same as whoever stayed", async () => {
  for (const id of ["weigh", "years"]) {
    const [stayed, back] = [new FlowerWork(), new FlowerWork()];
    await stayed.stands();
    await stayed.tries(id, hand(), () => {});
    back.tried(id);
    expect(look(back)).toEqual(look(stayed));
    expect(back.letters()).toEqual(stayed.letters());
  }
});
test("after a try it stands alone again, and is one flower", async () => {
  const work = new FlowerWork();
  await work.stands();
  const alone = look(work);
  for (const id of ["weigh", "years"]) {
    await work.tries(id, hand(), () => {});
    await work.stands();
    expect(look(work)).toEqual(alone);
  }
});
test("what was made stays in its place, and nothing else is left when one walks away", async () => {
  const work = new FlowerWork();
  expect(seen(work)).toHaveLength(0);
  await work.stands();
  await work.fits(hand());
  const kept = seen(work).length;
  expect(kept).toBeGreaterThan(0);
  await work.tries("weigh", hand(), () => {});
  work.clear();
  expect(seen(work)).toHaveLength(kept);
  work.kept(false);
  expect(seen(work)).toHaveLength(0);
});
