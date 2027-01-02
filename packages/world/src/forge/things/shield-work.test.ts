import { readFileSync } from "node:fs";
import { Texture, Vector3 } from "three";
import { expect, test } from "vitest";
import { ANVIL } from "../site";
import { YEARS } from "./cost";
import { hand, seen } from "./hand.fake";
import { ShieldWork } from "./shield-work";

test("the hammer lands on the metal that lies on the anvil, and nowhere beside it", async () => {
  const work = new ShieldWork(new Texture());
  work.fresh("good", 0);
  work.comes([0, 1, 0], 1);
  const strikes = [work.blows()];
  const hits: string[] = [];
  await work.tries("battle", hand(strikes), (says) => hits.push(says));
  // First the soft one, and then the hard one, with the same blows.
  expect(hits).toEqual(["thud", "thud", "thud", "clang", "clang", "clang"]);
  expect(strikes).toHaveLength(3);
  for (const p of strikes.flat()) {
    expect(Math.hypot(p.x - ANVIL.x, p.z - ANVIL.z)).toBeLessThan(0.4);
    expect(p.y).toBeGreaterThan(ANVIL.y);
    expect(p.y).toBeLessThan(ANVIL.y + 0.45);
  }
  expect(strikes[1]).toEqual(strikes[2]);
});
test("whoever comes back to what was tried sees the same as whoever stayed", async () => {
  for (const id of ["battle", "cost"]) {
    const [stayed, back] = [new ShieldWork(new Texture()), new ShieldWork(new Texture())];
    await stayed.stands(hand());
    await stayed.tries(id, hand(), () => {});
    back.tried(id);
    const look = (w: ShieldWork) => {
      w.group.updateMatrixWorld(true);
      return seen(w).map((m) => m.matrixWorld.elements.map((v) => v.toFixed(3)).join());
    };
    expect(look(back)).toEqual(look(stayed));
    expect(back.letters()).toEqual(stayed.letters());
  }
});
test("what was made stays in its place, and nothing else is left when one walks away", async () => {
  const work = new ShieldWork(new Texture());
  expect(seen(work)).toHaveLength(0);
  await work.stands(hand());
  await work.fits(hand());
  const kept = seen(work).length;
  expect(kept).toBeGreaterThan(0);
  await work.tries("cost", hand(), () => {});
  expect(seen(work).length).toBeGreaterThan(kept);
  work.clear();
  expect(seen(work)).toHaveLength(kept);
  work.kept(false);
  expect(seen(work)).toHaveLength(0);
});
test("it knows where the years of work are counted", async () => {
  const work = new ShieldWork(new Texture());
  await work.tries("cost", hand(), () => {});
  const years = work.letters().find((l) => l.key === "years");
  expect(years?.name).toBe("בערך 40 שנות עבודה");
  // The same as the words of the game say.
  const words = readFileSync("games/bronze-forge/src/packs/shield.json", "utf8");
  expect(words).toContain(`בערך ${YEARS} שנות עבודה`);
  expect(new Vector3(...(years?.at ?? [0, 0, 0])).y).toBeGreaterThan(0.9);
});
