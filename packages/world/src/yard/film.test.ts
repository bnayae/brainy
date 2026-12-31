import { expect, test } from "vitest";
import { MEMBERS, type Spots } from "../band";
import type { Clip } from "../music";
import { ARC, Film, still } from "./film";

const spots: Spots = {
  decoder: { x: 0, y: 1, z: -9.3, facing: 0 },
  runner: { x: -2.7, y: 1, z: -10.1, facing: 0.22 },
  surfer: { x: 2.7, y: 1, z: -10.1, facing: -0.22 },
  android: { x: -5.1, y: 1, z: -12.4, facing: 0.42 },
  builder: { x: 0, y: 1.44, z: -13.5, facing: 0 },
};
const clip = (seconds: number): Clip => ({
  id: "test",
  credit: { title: "Test", by: "Us", license: "CC0 1.0", source: "https://example.com" },
  seconds,
  loud: "",
  low: "",
  beats: Array.from({ length: Math.floor(seconds * 2.4) }, (_, i) => i / 2.4),
  hits: Array.from({ length: Math.floor(seconds / 2.5) }, (_, i) => [(i + 1) * 2.5, 1]),
});
const angle = (a: number[], b: number[]) =>
  (Math.acos(
    Math.min(
      1,
      a.reduce((s, v, i) => s + v * (b[i] as number), 0),
    ),
  ) *
    180) /
  Math.PI;

test("the camera stays where the place was built, and moves slowly, on every screen", () => {
  for (let k = 0; k < 40; k++) {
    const seconds = 18 + (k % 13);
    const film = new Film(clip(seconds), spots, MEMBERS);
    const cuts = film.shots.map((s) => s.from);
    for (const aspect of [360 / 780, 780 / 360]) {
      let was: { eye: readonly number[]; way: number[] } | null = null;
      for (let t = 0; t <= seconds; t += 0.05) {
        const { eye, look, fov } = film.at(t, aspect);
        const [x, y, z] = eye;
        // Inside the square, above the floor and below the lamps, and never behind the band.
        expect(Math.abs(x)).toBeLessThan(11);
        expect(y).toBeGreaterThan(1.7);
        expect(y).toBeLessThan(7);
        expect(z).toBeGreaterThan(-11.5);
        // Not into the towers of the stage and the speakers beside it.
        expect(Math.hypot(Math.abs(x) - 8, z - 0.7)).toBeGreaterThan(1);
        expect(Math.abs((Math.atan2(x, z + 10.9) * 180) / Math.PI)).toBeLessThan(ARC + 1);
        expect(fov).toBeGreaterThanOrEqual(24);
        expect(fov).toBeLessThanOrEqual(62);
        const long = Math.hypot(...eye.map((v, i) => v - (look[i] as number)));
        const way = look.map((v, i) => (v - (eye[i] as number)) / long);
        if (was && !cuts.some((c) => c > t - 0.05 && c <= t)) {
          expect(angle(was.way, way) / 0.05).toBeLessThan(24);
          expect(Math.hypot(...eye.map((v, i) => v - (was?.eye[i] as number))) / 0.05).toBeLessThan(5.5);
        }
        was = { eye, way };
      }
    }
  }
});

test("each shot begins on a beat, has time to be seen, and all of them end together with everybody", () => {
  for (let k = 0; k < 40; k++) {
    const c = clip(16 + (k % 15));
    const { shots } = new Film(c, spots, MEMBERS);
    expect(shots[0]?.name).toMatch(/^first/);
    expect(shots.length).toBeGreaterThan(1);
    shots.forEach(({ from }, i) => {
      if (i)
        expect(c.beats.some((b) => Math.abs(b - from) < 1e-6) || c.hits.some(([h]) => h === from)).toBe(true);
      expect((shots[i + 1]?.from ?? c.seconds) - from).toBeGreaterThan(1.4);
    });
    expect(shots.at(-1)?.name).toBe("last");
  }
});

test("in a close shot nobody else stands between the camera and the one who plays", () => {
  for (const who of MEMBERS)
    for (let k = 0; k < 6; k++) {
      const film = new Film(clip(28), spots, [who]);
      const i = film.shots.findIndex((s) => s.name.startsWith(who));
      const [from, to] = [film.shots[i]?.from ?? 0, film.shots[i + 1]?.from ?? 0];
      expect(to).toBeGreaterThan(from);
      for (let t = from; t < to; t += 0.1) {
        const { eye, look } = film.at(t, 2);
        const flat = ([x, , z]: readonly [number, number, number]) => [x - eye[0], z - eye[2]] as const;
        const me = flat(look);
        for (const other of MEMBERS.filter((m) => m !== who)) {
          const { x, z } = spots[other];
          const it = flat([x, 0, z]);
          if (Math.hypot(...it) > Math.hypot(...me)) continue;
          const turn = Math.atan2(me[0] * it[1] - me[1] * it[0], me[0] * it[0] + me[1] * it[1]);
          expect(Math.abs((turn * 180) / Math.PI), `${other} before ${who}`).toBeGreaterThan(40);
        }
      }
    }
});

test("the order is never the one before, and nobody in the band is needed", () => {
  let before = "";
  for (let k = 0; k < 200; k++) {
    const { order } = new Film(clip(28), spots, MEMBERS, before);
    expect(order).not.toBe(before);
    before = order;
  }
  expect(new Film(clip(28), spots, []).shots.length).toBeGreaterThan(1);
});

test("less motion: one picture that stands still", () => {
  expect(still(0.46)).toEqual(still(0.46));
  expect(still(2).fov).toBeLessThan(still(0.46).fov);
});
