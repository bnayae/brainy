import { beforeEach, expect, test, vi } from "vitest";
import { Fine, type FineOptions, noChip } from "./fine";

/** A phone, as simple as can be: so long for a picture whatever its size, and so long for each million dots. */
const play = ({
  fixed = 3,
  million = 8,
  screen = 1000 / 60,
  seconds = 60,
  device = 3,
  page = [360, 780] as const,
  ...o
}: Partial<
  FineOptions & { fixed: number; million: number | ((t: number) => number); screen: number; seconds: number }
> = {}) => {
  const fine = new Fine({ level: 1, adapt: true, device, page, ...o });
  const all: number[] = [fine.pixels];
  let now = 1000;
  let slow = 0;
  let many = 0;
  while (now < 1000 + seconds * 1000) {
    const dots = (page[0] * page[1] * fine.pixels ** 2) / 1e6;
    const each = typeof million === "number" ? million : million(now / 1000);
    const took = Math.max(1, Math.ceil((fixed + dots * each) / screen)) * screen;
    now += took;
    many++;
    if (took > 34.5) slow++;
    if (fine.frame(now)) all.push(fine.pixels);
  }
  return { last: fine.pixels, all, slow: slow / many };
};

beforeEach(() => localStorage.clear());

test("a phone that isn't known yet opens with a picture that isn't smeared", () => {
  expect(play({ seconds: 1 }).last).toBe(2.25);
});
test("a quick phone climbs to all of its own pixels, and never stutters on the way", () => {
  const { last, slow } = play({ million: 4 });
  expect(last).toBe(3);
  expect(slow).toBe(0);
  // The next place opens there.
  expect(play({ seconds: 1 }).last).toBe(3);
});
test("more pixels never cost a picture that moves smoothly", () => {
  // At 1.6 it has time enough, and at 2.25 it would show 30 pictures in a second instead of 60.
  const { last, slow } = play({ million: 13, seconds: 120 });
  expect(last).toBeGreaterThanOrEqual(1.6);
  expect(3 + 0.2808 * last ** 2 * 13).toBeLessThan(25);
  expect(slow).toBeLessThan(0.02);
});
test("a slow phone never gets fewer than five dots for every four of the page", () => {
  expect(play({ million: 90 }).last).toBe(1.25);
});
test("after a hard minute it climbs back", () => {
  const { all, last } = play({ million: (t) => (t > 20 && t < 50 ? 60 : 4), seconds: 240 });
  expect(Math.min(...all)).toBeLessThan(1.7);
  expect(last).toBe(3);
});
test("what isn't quicker with fewer pixels keeps them", () => {
  // The phone is busy with something else: 45 ms for every picture, whatever its size.
  const { last, all } = play({ fixed: 45, million: 0.5, seconds: 30 });
  expect(all.length).toBeGreaterThan(1);
  expect(last).toBe(2.25);
});
test("whoever once had a slow day gets all of it back", () => {
  const onEasy = vi.fn();
  const { all, last } = play({ level: 0, million: 4, onEasy });
  expect(all[0]).toBe(1.25);
  expect(last).toBe(3);
  expect(onEasy).toHaveBeenCalledTimes(1);
});
test("something else is left out before the picture gets coarser than it used to be", () => {
  const spare = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
  const onSpent = vi.fn();
  play({ million: 90, seconds: 90, spare, onSpent });
  expect(spare).toHaveBeenCalled();
  expect(onSpent).toHaveBeenCalledTimes(1);
});
test("a large screen doesn't open with more dots than a phone could draw", () => {
  expect(play({ seconds: 1, device: 2, page: [1920, 1080] }).last).toBe(1.6);
  expect(play({ seconds: 1, device: 1, page: [1280, 800] }).last).toBe(1);
});
test("without a graphics chip it stays as light as it was, and never climbs", () => {
  expect(play({ noChip: true, million: 1 }).last).toBe(1.6);
  expect(play({ noChip: true, million: 900, seconds: 120 }).last).toBe(0.7);
});
test("a picture of the game is taken with as many pixels as were asked for", () => {
  localStorage.setItem("brainy.street.hold", "3");
  expect(play({ million: 900 }).all).toEqual([3]);
});
test("the computer of the tests is known by the name of its chip", () => {
  const gl = (name: string) =>
    ({
      getExtension: () => null,
      getParameter: () => name,
      RENDERER: 1,
    }) as unknown as WebGL2RenderingContext;
  expect(noChip(gl("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)"))).toBe(
    true,
  );
  expect(noChip(gl("ANGLE (ARM, Mali-G57 MC2, OpenGL ES 3.2)"))).toBe(false);
});
