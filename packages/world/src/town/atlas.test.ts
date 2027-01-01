import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { around, joined, type Plot, type Point, plots, roofs, seats } from "./atlas";
import corners from "./atlas.json";
import above from "./maps.json";
import { aside, lies, nearTo, places } from "./places";

const all = Object.keys(plots);
const bytes = (url: string) =>
  readFileSync(new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, ""));

describe("what comes next gets onto the map by itself", () => {
  const maps = above as unknown as Parameters<typeof joined>[0];
  const shares = (p: Plot, q: Plot) => [
    Math.min(p.left + p.wide, q.left + q.wide) - Math.max(p.left, q.left),
    Math.min(p.top + p.high, q.top + q.high) - Math.max(p.top, q.top),
  ];

  test("a place that nobody put into the city finds room beside the others, on the side of its gate", () => {
    for (const gate of [
      [0.95, 0.5],
      [0.05, 0.9],
      [0.5, 0.05],
    ] as Point[])
      for (const like of ["languages", "geometry"]) {
        const square = maps.square as (typeof maps)[string];
        const made = joined(
          {
            ...maps,
            square: { ...square, gates: { ...square.gates, next: gate } },
            next: maps[like] as typeof square,
          },
          corners,
        );
        const next = made.next as Plot;
        for (const id of all) expect(made[id]).toEqual(plots[id]);
        const touch = all.map((id) => shares(next, plots[id] as Plot)).filter((s) => s.every((v) => v > 0));
        expect(touch.length).toBeGreaterThan(0);
        for (const s of touch) expect(Math.min(...s)).toBeLessThan(3.8);
        expect(next.wide).toBeGreaterThan(10);
        // It has a spot of its own on the map of the whole world as well.
        for (const [where, columns] of [
          [lies, 3],
          [aside, 4],
        ] as const) {
          const spots = seats(where, columns, made);
          expect(spots.next?.[0]).toBeLessThan(columns);
          expect(new Set(Object.values(spots).map(String)).size).toBe(Object.keys(where).length + 1);
        }
      }
  });

  test("two new ones don't lie on each other", () => {
    const one = maps.times as (typeof maps)[string];
    const made = joined({ ...maps, one, two: one }, corners);
    expect(Math.min(...shares(made.one as Plot, made.two as Plot))).toBeLessThan(3.8);
  });

  test("every place is on the map, and has places close to it", () => {
    for (const { id } of places) {
      expect(plots[id], `${id}: run model/maps.mjs`).toBeDefined();
      expect(nearTo(id).length, id).toBeGreaterThan(0);
    }
  });

  test("the soft picture was made for the places as they lie now", () => {
    const size = (url: string) => {
      const b = bytes(url);
      return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] as const;
    };
    const [w, h] = size(around.url);
    expect(w / h, "run model/atlas.py").toBeCloseTo(around.wide / around.high, 2);
    expect(Math.abs(w - around.wide * 2)).toBeLessThan(2);
    expect(bytes(roofs.url).length + bytes(around.url).length).toBeLessThan(40_000);
  });
});
