import { describe, expect, it } from "vitest";
import { Thumb, wayOf } from "./swipe";

type At = readonly [x: number, y: number, t: number];
/** Every swipe on the way through these points, a picture of the phone at a time, and what it was when it was lifted. */
function plays(points: readonly At[], every = 16, lift = true) {
  const [first, ...rest] = points as [At, ...At[]];
  const thumb = new Thumb(...first);
  const did: string[] = [];
  let was = first;
  for (const to of rest) {
    for (let t = was[2] + every; t < to[2]; t += every) {
      const k = (t - was[2]) / (to[2] - was[2]);
      const way = thumb.move(was[0] + (to[0] - was[0]) * k, was[1] + (to[1] - was[1]) * k, t);
      if (way) did.push(way);
    }
    const way = thumb.move(...to);
    if (way) did.push(way);
    was = to;
  }
  if (lift) {
    const way = thumb.lift(was[0], was[1], was[2] + 8);
    if (way) did.push(way);
  }
  return did;
}

describe("a thumb on the button", () => {
  it("is a tap when it is short, and nothing when it held on", () => {
    expect(
      plays([
        [0, 0, 0],
        [2, 3, 120],
      ]),
    ).toEqual(["tap"]);
    expect(
      plays([
        [0, 0, 0],
        [2, 3, 900],
      ]),
    ).toEqual([]);
  });
  it("swipes up, down and to both sides, from wherever on the button", () => {
    for (const [x, y] of [
      [0, 0],
      [20, 15],
      [-18, 20],
      [10, -24],
    ] as const) {
      expect(
        plays([
          [x, y, 0],
          [x + 6, y - 50, 120],
        ]),
      ).toEqual(["up"]);
      expect(
        plays([
          [x, y, 0],
          [x - 6, y + 50, 120],
        ]),
      ).toEqual(["down"]);
      expect(
        plays([
          [x, y, 0],
          [x - 50, y + 4, 120],
        ]),
      ).toEqual(["aside"]);
      expect(
        plays([
          [x, y, 0],
          [x + 50, y + 4, 120],
        ]),
      ).toEqual(["aside"]);
    }
  });
  it("counts a long swipe once, on a quick phone and on a slow one", () => {
    for (const every of [8, 16, 33, 50])
      expect(
        plays(
          [
            [0, 0, 0],
            [4, -130, 210],
          ],
          every,
        ),
      ).toEqual(["up"]);
  });
  it("counts a swipe that is over before the phone told of it", () => {
    const thumb = new Thumb(0, 0, 0);
    expect(thumb.lift(3, -44, 90)).toBe("up");
  });
  it("counts a swipe out of a long hold, also when a slow phone tells of it only once", () => {
    const thumb = new Thumb(0, 0, 0);
    expect(thumb.move(2, 1, 400)).toBe(null);
    expect(thumb.move(4, -58, 2600)).toBe("up");
  });
  it("lets a thumb slide slowly while it runs", () => {
    expect(
      plays([
        [0, 0, 0],
        [14, -40, 900],
        [-20, 10, 1900],
        [-45, 30, 2700],
      ]),
    ).toEqual([]);
    // It trembles as one runs.
    const shakes = Array.from(
      { length: 60 },
      (_, i): At => [Math.sin(i * 1.7) * 7, Math.cos(i * 2.3) * 7, i * 30],
    );
    expect(plays(shakes)).toEqual([]);
  });
  it("swipes in the middle of a run, and the way back to the button is nothing", () => {
    const run: At[] = [
      [0, 0, 0],
      [2, 2, 1000],
      [6, -60, 1120],
      [6, -60, 1300],
      [0, 0, 1400],
      [0, 0, 1900],
    ];
    expect(plays(run)).toEqual(["up"]);
    // Also a little past it, and then the next one counts.
    const again: At[] = [...run.slice(0, 4), [0, 12, 1400], [0, 12, 1700], [0, 62, 1800], [0, 62, 2100]];
    expect(plays(again)).toEqual(["up", "down"]);
  });
  it("jumps twice with two swipes one after the other", () => {
    expect(
      plays([
        [0, 0, 0],
        [0, -50, 100],
        [0, 0, 260],
        [0, 0, 380],
        [0, -50, 480],
      ]),
    ).toEqual(["up", "up"]);
  });
  it("takes a slanting swipe of a thumb as up", () => {
    expect(wayOf(-30, -30)).toBe("up");
    expect(wayOf(30, -26)).toBe("up");
    expect(wayOf(-30, 12)).toBe("aside");
    expect(wayOf(12, 30)).toBe("down");
  });
});
