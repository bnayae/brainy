import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { ASIDE, type Face, faces, writing, written } from "../../model/writing.mjs";
import { readPlace } from "./data";
import { places } from "./places";

/**
 * Parts whose back wears the picture of the front, turned over. Somebody looked at each of them from all four sides, and
 * nothing on that back can be read, or it reads the same both ways. A new part with such a back isn't here, so this test
 * stops it: look at it from behind, and then either it has no writing there and its name goes here, or it has, and it goes
 * into `writing` (packages/world/model/writing.mjs), which turns it the right way.
 */
const LOOKED: Record<string, string> = {
  square:
    "count-house-24 count-house-12 count-house-16 count-house-18 count-house-20 count-house-28 city-white city-corner fountain-ring signpost tram bridge-stone boat boat-blue quay lamp bench bin gate",
  times: "planter bollard",
  fractions:
    "canal-house-1 canal-house-2 canal-house-3 canal-house-4 half-house loose-bricks three-quarters last-quarter crane-yellow tower-slices bridge-quarters bridge-thirds deck-quarters deck-thirds pie-square fraction-wall sign-broken",
  harbour:
    "warehouse-1 warehouse-2 warehouse-3 falls-wall bridge-iron deck-iron barge barrel hand-cart crate",
  geometry:
    "roof-house-1 roof-house-2 roof-house-3 roof-1 roof-2 roof-3 statue-1 statue-stand-1 statue-2 statue-stand-2 statue-3 statue-stand-3 hive pyramid loop cube tent-1 tent-2 sign-shapes compass kite-1 kite-2 kite-stall",
  biology:
    "garden-house-1 garden-house-2 mushroom-1 mushroom-2 mushroom-3 dna-tower round-cell leaf-cell microscope whale-ribs leaf-roof life-circle",
  languages:
    "word-house-1 word-house-2 book-hall book-stall comma-bench brackets wow-post word-every-en word-word-en word-opens-en word-new-en word-door-en word-every-he word-word-he word-opens-he word-door-he word-new-he",
  countries: "stilt-house mud-house beam-house log-house ice-station globe-ball globe-foot departures sledge",
  chemistry:
    "lab-gallery lab-flask lab-beaker lab-cone lab-gate element-house sign-neon iron-gate gold-stall round-pool candle-post iron-lamp mol-stand",
};

const path = (url: string) =>
  new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
const parts = new Map<string, { of: string; single?: boolean; faces: Face[] }>();
for (const place of places) {
  vi.stubGlobal("fetch", async () => new Response(readFileSync(path(place.file))));
  const read = await readPlace(place.file, () => {}, new AbortController().signal);
  vi.unstubAllGlobals();
  for (const p of read.parts)
    parts.set(p.name, { of: place.id, single: p.single, faces: faces({ P: p.xyz, U: p.uv, I: p.index }) });
}

test("no writing is the wrong way round, from in front or from behind", () => {
  for (const [name, { at }] of Object.entries(writing)) {
    const part = parts.get(name);
    expect(part, `${name} is not in any place`).toBeDefined();
    if (!part || !at) continue;
    for (const f of part.faces) {
      if (f.area < 0.001 || !written(f.on, at)) continue;
      if (f.way[2] < -ASIDE) expect(f.turned, `${name} reads backwards from behind`).toBe(false);
      if (f.way[2] > 0.9) expect(f.turned, `${name} reads backwards from in front`).toBe(false);
    }
  }
});
test("letters without a board are seen from their own side only, and read right from both", () => {
  for (const [name, { alone }] of Object.entries(writing)) {
    if (alone === undefined) continue;
    const words = parts.get(`${name}-words`);
    expect(words?.single).toBe(true);
    expect(words?.faces.some((f) => f.way[2] > 0.95)).toBe(true);
    expect(words?.faces.some((f) => f.way[2] < -0.95)).toBe(true);
  }
});
test("whatever is new and wears its picture on its back too was looked at from behind", () => {
  const looked = new Set(Object.values(LOOKED).flatMap((names) => names.split(" ")));
  const fresh = [...parts].filter(([name, part]) => {
    if (part.single || looked.has(name) || writing[name]) return false;
    const back = part.faces.filter((f) => f.turned && f.way[2] < -ASIDE);
    return back.reduce((n, f) => n + f.area, 0) > 0.05;
  });
  expect(fresh.map(([name, { of }]) => `${of}: ${name}`)).toEqual([]);
});
