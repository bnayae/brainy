import { expect, test } from "vitest";
import { doorway, POST } from "../../../../packages/world/src/town/plays/doorway";
import { stand, type Walk } from "../../../../packages/world/src/town/walk";
import { DOORS, type Door } from "../logic/doors-item";

const all = Object.keys(DOORS) as Door[];
/** Somebody runs straight ahead from the side of the circles. Gives where they are behind the door, or null. */
function runs(door: Door, x: number): number | null {
  const posts = doorway(DOORS[door].corners).posts.map((p): [number, number, number] => [p, 0, POST]);
  const walk: Walk = { room: [-9, 9, -9, 9], posts, boxes: [], solids: [] };
  let at: [number, number] = [x, 1.05];
  for (let i = 0; i < 40; i++) at = stand(walk, at[0], at[1] - 5.4 / 30);
  return at[1] < -0.5 ? at[0] : null;
}
test.each(all)("from its circle one goes straight through the %s, without touching anything", (door) => {
  const { circle } = doorway(DOORS[door].corners);
  expect(runs(door, circle)).toBeCloseTo(circle, 5);
});
test.each(all)("also whoever doesn't aim well gets through the %s", (door) => {
  const { circle, posts } = doorway(DOORS[door].corners);
  for (const aside of [-0.45, -0.3, 0.3, 0.45]) {
    const x = runs(door, circle + aside);
    expect(x, `${aside}`).not.toBeNull();
    // Through the opening, and not past the door.
    expect(x, `${aside}`).toBeGreaterThan(posts[0]);
    expect(x, `${aside}`).toBeLessThan(posts[1]);
  }
});
test("the circles never lie on each other, whatever doors stand there", () => {
  const out = all.map((d) => doorway(DOORS[d].corners).circle);
  expect(2.72 + Math.min(...out) - Math.max(...out)).toBeGreaterThan(1.94);
});
