import { expect, test } from "vitest";
import type { Clip } from "../music";
import type { Member, Spots } from ".";
import { Dance, LONG } from "./dance";

const spots: Spots = {
  decoder: { x: 0, y: 1, z: -9.3, facing: 0 },
  runner: { x: -2.7, y: 1, z: -10.1, facing: 0.22 },
  surfer: { x: 2.7, y: 1, z: -10.1, facing: -0.22 },
  android: { x: -5.1, y: 1, z: -12.4, facing: 0.42 },
  builder: { x: 0, y: 1.44, z: -13.5, facing: 0 },
};
const FREE: Member[] = ["decoder", "runner", "surfer"];
const clip = (beats: number): Clip => ({
  id: "test",
  credit: { title: "Test", by: "Us", license: "CC0 1.0", source: "https://example.com" },
  seconds: beats / 2,
  loud: "",
  low: "",
  beats: Array.from({ length: beats }, (_, i) => i / 2),
  hits: [],
});

test("nobody walks into another one, off the squares or against the drums, and nobody jumps from place to place", () => {
  const wrong = new Set<string>();
  for (let k = 0; k < 40; k++) {
    const beats = 40 + k;
    const dance = new Dance(clip(beats), spots);
    let was: Record<string, [number, number]> = {};
    for (let b = 0; b < beats; b += 0.05) {
      const part = dance.order[Math.floor(b / LONG)];
      const now: typeof was = {};
      for (const who of FREE) {
        const s = dance.at(who, b);
        const [x, z] = [spots[who].x + s.x, spots[who].z + s.z];
        if (Math.abs(x) > 3.3 || z < -10.6 || z > -7) wrong.add(`${who} is off in ${part}`);
        for (const [other, [x2, z2]] of Object.entries(now))
          if (Math.hypot(x - x2, z - z2) < 0.75) wrong.add(`${who} is in ${other} in ${part}`);
        const [ox, oz] = was[who] ?? [x, z];
        if (Math.hypot(x - ox, z - oz) / 0.05 > 1.6) wrong.add(`${who} flies in ${part}`);
        now[who] = [x, z];
      }
      was = now;
    }
  }
  expect([...wrong]).toEqual([]);
});

test("another dance each time, with many parts, and at the end everybody is home", () => {
  let before = "";
  const seen = new Set<string>();
  for (let k = 0; k < 60; k++) {
    const beats = 60 + (k % 9);
    const dance = new Dance(clip(beats), spots, before);
    expect(dance.order[0]).toBe("line");
    expect(dance.mark).not.toBe(before);
    dance.order.forEach((n, i) => {
      seen.add(n);
      if (i) expect(n).not.toBe(dance.order[i - 1]);
    });
    before = dance.mark;
    for (const who of FREE) {
      const { x, z } = dance.at(who, beats - 1);
      expect(Math.hypot(x, z)).toBeLessThan(0.4);
    }
  }
  expect(seen.size).toBeGreaterThan(8);
});

test("a quiet part is danced small, and before the music nobody dances", () => {
  const dance = new Dance(clip(64), spots);
  expect(dance.at("decoder", -0.1).side).toBe(0);
  expect(Math.abs(dance.at("decoder", 3, 0).side)).toBeLessThan(Math.abs(dance.at("decoder", 3, 1).side));
});
