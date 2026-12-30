// Makes src/packs/triangles.json: node games/geometry-triangles/make-pack.mjs && npm run format
// The same numbers every time. The rules that a task has to follow are checked again by src/logic/item.ts and src/view/sizes.ts.
import { writeFileSync } from "node:fs";
import { places } from "../../packages/world/src/street/rooftops/places.ts";

let seed = 20261229;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const whole = (from, to) => from + Math.floor(random() * (to - from + 1));
const mix = (a) =>
  a
    .map((v) => [random(), v])
    .sort((x, y) => x[0] - y[0])
    .map((x) => x[1]);
const kinds = ["right", "obtuse", "acute"];
const houses = places.roof.map((h) => h.width);
const rad = (d) => (d * Math.PI) / 180;
const height = ([a, b], w) => w / (1 / Math.tan(rad(a)) + 1 / Math.tan(rad(b)));

/** Practice gets the odd numbers and the test the even ones, so that no triangle is in both. */
function angles(kind, odd) {
  for (;;) {
    const a = whole(22, 75);
    if (a % 2 !== odd) continue;
    if (kind === "right") {
      if (a >= 23 && a <= 44) return [90, a, 90 - a];
      continue;
    }
    const b = whole(22, 75);
    const c = 180 - a - b;
    if (b % 2 !== odd) continue;
    if (kind === "obtuse" && c >= 108 && c <= 134) return [c, a, b];
    if (kind === "acute" && Math.max(a, b, c) <= 74 && Math.min(a, b, c) >= 34) return mix([a, b, c]);
  }
}
function roof(kind, house, odd) {
  for (;;) {
    let t = angles(kind, odd);
    if (kind === "obtuse") t = [t[1], t[2], t[0]];
    if (kind === "right")
      t = mix([
        [90, t[1], t[2]],
        [t[1], 90, t[2]],
        [t[1], t[2], 90],
      ])[0];
    const h = height(t, houses[house]);
    if (h >= 1 && h <= 3) return { angles: t };
  }
}

const items = [];
const seen = new Set();
function add(stage, stand, count) {
  for (let i = 0; i < count; ) {
    const ask = kinds[i % 3];
    const order = mix(kinds);
    // The wide house can't carry a roof with three sharp angles: it would be as high as a tower.
    if (stand === "roof" && order[2] === "acute") continue;
    const odd = stage === "practice" ? 1 : 0;
    const things = order.map((k, n) =>
      stand === "roof" ? roof(k, n, odd) : { angles: angles(k, odd), turn: whole(0, 359) },
    );
    const names = things.map((t) => [...t.angles].sort((a, b) => a - b).join("-"));
    if (names.some((n) => n.split("-")[2] !== "90" && seen.has(n))) continue;
    for (const n of names) seen.add(n);
    items.push({ stage, stand, ask, things });
    i++;
  }
}
add("practice", "roof", 12);
add("practice", "statue", 9);
add("test", "roof", 9);
add("test", "statue", 15);

writeFileSync(
  new URL("src/packs/triangles.json", import.meta.url),
  JSON.stringify({
    id: "triangles",
    gameId: "geometry-triangles",
    title: "סוגי משולשים",
    locale: "he",
    credit: "Byebored",
    items,
  }),
);
