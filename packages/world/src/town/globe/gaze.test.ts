import { describe, expect, test } from "vitest";
import type { LonLat } from "./earth";
import { Fingers, type Hands } from "./fingers";
import { Gaze, REST } from "./gaze";

/** Upright and sideways as on a Galaxy A16, and a computer. */
const sizes: [name: string, w: number, h: number][] = [
  ["upright", 360, 780],
  ["sideways", 780, 360],
  ["desktop", 1280, 800],
];
const israel: LonLat = [35, 31.4];
const look = (w: number, h: number, lon = 30, lat = 20, zoom = 1) => {
  const gaze = new Gaze();
  gaze.fit(w, h);
  gaze.set(lon, lat, zoom);
  return gaze;
};
const pass = (gaze: Gaze, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) gaze.step(1 / 60);
};
const middle = (gaze: Gaze) => gaze.page(gaze.at);
const apart = (a: { x: number; y: number }, x: number, y: number) => Math.hypot(a.x - x, a.y - y);

describe.each(sizes)("how one looks at the globe, %s", (_, w, h) => {
  test("the land stays under the finger, whichever way it goes, near and far", () => {
    for (const zoom of [1, 3, 9])
      for (const [dx, dy] of [
        [60, 0],
        [-50, 0],
        [0, 55],
        [0, -50],
        [35, -40],
      ] as const) {
        const gaze = look(w, h, 30, 20, zoom);
        const { x, y } = middle(gaze);
        const land = gaze.land(x + 8, y - 6) as LonLat;
        gaze.grab(x + 8, y - 6);
        for (let i = 1; i <= 20; i++) {
          const to = [x + 8 + (dx * i) / 20, y - 6 + (dy * i) / 20] as const;
          gaze.drag(...to, i / 60);
          // It stands up straight meanwhile, and the land stays all the same.
          gaze.step(1 / 60);
          expect(apart(gaze.page(land), ...to), `${zoom}: ${dx},${dy}`).toBeLessThan(0.6);
        }
      }
  });
  test("two fingers come nearer, and the land between them stays there", () => {
    const gaze = look(w, h);
    const { x, y } = gaze.page(israel);
    gaze.grab(x, y);
    for (let i = 1; i <= 30; i++) {
      gaze.pinch(x + i, y - i * 0.5, 1.09, i / 60);
      gaze.step(1 / 60);
      expect(apart(gaze.page(israel), x + i, y - i * 0.5)).toBeLessThan(0.6);
    }
    expect(gaze.zoom).toBeGreaterThan(5);
    // It never goes further than the whole globe, or nearer than the closest look.
    gaze.pinch(x, y, 0.001, 1);
    expect(gaze.zoom).toBe(1);
    gaze.pinch(x, y, 1e3, 1);
    expect(gaze.zoom).toBe(gaze.most);
  });
  test("at the closest look a finger finds Israel: it is as high as two touch targets", () => {
    const gaze = look(w, h, ...israel, 99);
    gaze.fit(w, h + 1);
    const [north, south] = [gaze.page([35.6, 33.2]), gaze.page([34.95, 29.55])];
    expect(south.y - north.y).toBeGreaterThan(96);
  });
  test("the wheel comes nearer to where it points", () => {
    const gaze = look(w, h);
    const { x, y } = gaze.page(israel);
    for (let i = 0; i < 5; i++) gaze.come(1.4, x, y);
    pass(gaze, 3);
    expect(gaze.zoom).toBeCloseTo(Math.min(gaze.most, 1.4 ** 5), 1);
    expect(apart(gaze.page(israel), x, y)).toBeLessThan(1);
  });
});

describe("the globe by itself", () => {
  test("after a finger it goes on for a little, slower and slower", () => {
    const gaze = look(360, 780);
    gaze.grab(150, 320);
    for (let i = 1; i <= 8; i++) gaze.drag(150 + i * 9, 320, i / 60);
    gaze.let(8 / 60);
    expect(gaze.moves).toBe(true);
    const lons = [gaze.lon];
    for (let i = 0; i < 4; i++) {
      pass(gaze, 0.4);
      lons.push(gaze.lon);
    }
    const steps = lons.slice(1).map((l, i) => (lons[i] ?? 0) - l);
    expect(steps[0]).toBeGreaterThan(5);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeLessThan(steps[i - 1] ?? 0);
    pass(gaze, 3);
    expect(gaze.moves).toBe(false);
  });
  test("a finger that had stopped before it left throws nothing", () => {
    const gaze = look(360, 780);
    gaze.grab(150, 320);
    for (let i = 1; i <= 8; i++) gaze.drag(150 + i * 9, 320, i / 60);
    gaze.let(0.5);
    expect(gaze.moves).toBe(false);
  });
  test("whoever turns it to the side again and again goes round the earth, and not to a pole", () => {
    const gaze = look(360, 780, 0, REST);
    const from = gaze.lon;
    let t = 0;
    for (let n = 0; n < 12; n++) {
      gaze.grab(110, 330);
      for (let i = 1; i <= 15; i++) {
        t += 1 / 60;
        gaze.drag(110 + i * 9, 330, t);
        gaze.step(1 / 60);
      }
      gaze.let(t);
      pass(gaze, 0.5);
    }
    expect(from - gaze.lon).toBeGreaterThan(360);
    expect(Math.abs(gaze.lat - REST)).toBeLessThan(14);
  });
  test("it ends before the poles, and nothing breaks there", () => {
    const gaze = look(360, 780, 10, 60);
    gaze.grab(180, 300);
    for (let i = 1; i <= 200; i++) gaze.drag(180 + Math.sin(i) * 4, 300 + i * 3, i / 60);
    expect(gaze.lat).toBe(84);
    expect(Number.isFinite(gaze.lon)).toBe(true);
    for (let i = 1; i <= 60; i++) gaze.drag(180, 900 - i * 3, 4 + i / 60);
    expect(gaze.lat).toBeLessThan(70);
  });
  test("it goes the shorter way round to where it is told to, also over the end of the map", () => {
    const gaze = look(360, 780, 170, 0);
    gaze.go({ lon: -170, lat: 10, zoom: 4 });
    pass(gaze, 4);
    expect(gaze.lon).toBeCloseTo(190, 3);
    expect(gaze.at[0]).toBeCloseTo(-170, 3);
    expect(gaze.zoom).toBe(4);
  });
  test("with less motion it is there at once, and is never thrown", () => {
    const gaze = new Gaze(true);
    gaze.go({ lon: 50, lat: 30, zoom: 3 });
    gaze.step(1 / 60);
    expect([gaze.lon, gaze.lat, gaze.zoom]).toEqual([50, 30, 3]);
    gaze.grab(150, 320);
    for (let i = 1; i <= 8; i++) gaze.drag(150 + i * 9, 320, i / 60);
    gaze.let(8 / 60);
    expect(gaze.moves).toBe(false);
  });
  test("only near by the globe is the whole picture", () => {
    for (const [, w, h] of sizes) {
      expect(look(w, h).fills).toBe(false);
      const near = look(w, h);
      near.set(30, 20, near.most);
      expect(near.fills).toBe(true);
    }
  });
});

describe("fingers", () => {
  const hands = () => {
    const did: string[] = [];
    const all: Hands & { moves: boolean } = {
      moves: false,
      grab: (x, y) => did.push(`grab ${x},${y}`),
      drag: (x, y) => did.push(`drag ${x},${y}`),
      pinch: (x, y, by) => did.push(`pinch ${x},${y} ${by.toFixed(2)}`),
      let: () => did.push("let"),
    };
    return { did, all, fingers: new Fingers(all) };
  };
  test("a short touch chooses, and a finger that moved or stayed doesn't", () => {
    const { fingers } = hands();
    fingers.press(1, 100, 100, 0, 0);
    fingers.move(1, 103, 101, 0.05);
    expect(fingers.lift(1, 0.1, 6)).toBe(true);
    fingers.press(1, 100, 100, 1, 60);
    fingers.move(1, 120, 100, 1.05);
    // Back where it began, it still was a drag.
    fingers.move(1, 100, 100, 1.1);
    expect(fingers.lift(1, 1.15, 69)).toBe(false);
    fingers.press(1, 100, 100, 2, 120);
    expect(fingers.lift(1, 2.9, 170)).toBe(false);
    // On a slow device hardly a picture went by.
    fingers.press(1, 100, 100, 3, 180);
    expect(fingers.lift(1, 3.9, 182)).toBe(true);
    fingers.press(1, 100, 100, 5, 200);
    expect(fingers.lift(1, 5.1, 206, true)).toBe(false);
  });
  test("a touch that stops a turning globe chooses nothing", () => {
    const { fingers, all } = hands();
    all.moves = true;
    fingers.press(1, 100, 100, 0, 0);
    all.moves = false;
    expect(fingers.lift(1, 0.1, 6)).toBe(false);
  });
  test("two fingers zoom around the point between them, and the one that stays goes on turning", () => {
    const { fingers, did } = hands();
    fingers.press(1, 100, 100, 0, 0);
    fingers.press(2, 200, 100, 0.01, 0);
    // A third one, such as the edge of a hand, does nothing.
    fingers.press(3, 10, 10, 0.02, 0);
    fingers.move(3, 50, 50, 0.03);
    fingers.move(2, 300, 100, 0.04);
    expect(fingers.lift(1, 0.05, 3)).toBe(false);
    fingers.move(2, 310, 100, 0.06);
    expect(fingers.lift(2, 0.07, 4)).toBe(false);
    expect(did).toEqual([
      "grab 100,100",
      "grab 150,100",
      "pinch 200,100 2.00",
      "grab 300,100",
      "drag 310,100",
      "let",
    ]);
    expect(fingers.many).toBe(0);
  });
});
