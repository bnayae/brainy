import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Mesh } from "three";
import { expect, test } from "vitest";
import { actionOf, characters } from "../characters";
import { skins } from "../index";
import { type CourtShapes, painted } from "./court";
import { unpack } from "./load";
import { looks } from "./looks";
import { DAY } from "./looks/city";
import type { StreetLook } from "./looks/look";
import { grow } from "./looks/parts";
import { cornerMark } from "./marks";
import { Meter, read, struggles } from "./meter";
import { type Area, towards } from "./place/area";
import { rooftops } from "./rooftops";
import court from "./rooftops/court.json";
import { places } from "./rooftops/places";
import type { Point } from "./scenery";

test("the meter counts smooth and slow frames, and a pause isn't a slow frame", () => {
  const m = new Meter();
  let now = 1000;
  const wait = (ms: number) => {
    now += ms;
    m.frame(now);
  };
  wait(0);
  for (let i = 0; i < 95; i++) wait(33.3);
  for (let i = 0; i < 5; i++) wait(60);
  m.rest();
  wait(9000);
  const r = read(m.times);
  expect(r).toMatchObject({ frames: 100, smooth: 95, slow: 5, worst: 60 });
  expect(r.fps).toBeCloseTo(28.9, 1);
  expect(read([]).fps).toBe(0);
});

test("the detail goes down only when the phone really can't keep up", () => {
  expect(struggles(Array(60).fill(80))).toBe(false);
  expect(struggles(Array(90).fill(16))).toBe(false);
  expect(struggles([...Array(80).fill(16), ...Array(10).fill(90)])).toBe(false);
  expect(struggles([...Array(60).fill(16), ...Array(30).fill(40)])).toBe(true);
});

test("a frame around a triangle keeps its shape", () => {
  const big = grow(
    [
      [0, 0],
      [4, 0],
      [0, 3],
    ],
    1,
  );
  const side = (a = big[0], b = big[1]) =>
    Math.hypot((a?.[0] ?? 0) - (b?.[0] ?? 0), (a?.[1] ?? 0) - (b?.[1] ?? 0));
  expect(side() / side(big[0], big[2])).toBeCloseTo(4 / 3, 6);
  expect(side(big[1], big[2]) / side()).toBeCloseTo(5 / 4, 6);
  expect(big[0]).toEqual([-1, -1]);
});

test("there is a place for every triangle that stands in the street", () => {
  for (const [stand, part] of Object.entries(rooftops.parts)) {
    // The gate has its place, and nothing is asked there.
    if (stand === rooftops.gate?.part) expect(part.resting).toEqual([]);
    else expect(part.places).toHaveLength(part.resting.length);
    for (const t of part.resting) expect(t.stand).toBe(stand);
  }
});

test("every skin has a street of its own, and every look can build all that stands there", () => {
  expect(Object.keys(looks).sort()).toEqual(skins.map((s) => s.id).sort());
  for (const look of Object.values(looks))
    for (const [stand, part] of Object.entries(rooftops.parts))
      part.resting.forEach((t, i) => {
        for (const mark of [null, "right", "wrong"] as const)
          expect(look.models[stand]?.(t.points, i, mark).children.length).toBeGreaterThan(0);
        expect(look.front[stand]).toBeGreaterThan(0);
      });
});

test("the marked corner is the same size on every thing, whatever its angle is", () => {
  const paint = (looks.city as StreetLook).marks;
  const size = (sweep: number) => {
    const g = cornerMark({ at: [1, 2], from: 0.3, sweep, side: 2 }, 0.1, paint);
    const fill = g.children.at(-1) as Mesh;
    const p = fill.geometry.getAttribute("position");
    return Math.max(...Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i) - 1, p.getY(i) - 2)));
  };
  expect(size(1.1)).toBeCloseTo(size(Math.PI / 2), 5);
  expect(size(-2)).toBeCloseTo(size(1.1), 5);
});

test("a packed file gives back its numbers", () => {
  const head = new TextEncoder().encode(
    `${JSON.stringify({ a: { at: 0, type: "int16", size: [2, 1] }, b: 5 })}  `,
  );
  const pad = (4 - (head.length % 4)) % 4;
  const file = new Uint8Array(4 + head.length + pad + 4).fill(32);
  new DataView(file.buffer).setUint32(0, head.length + pad, true);
  file.set(head, 4);
  new Int16Array(file.buffer, 4 + head.length + pad).set([7, -8]);
  const out = unpack(file.buffer);
  expect([...(out.a as Int16Array)]).toEqual([7, -8]);
  expect(out.b).toBe(5);
});

test("the houses that were drawn stand where the game puts its roofs", () => {
  const drawn = readFileSync("packages/world/model/street.py", "utf8").match(/^HOUSES = \((.+?)\)\s+#/m)?.[1];
  const houses = [...(drawn ?? "").matchAll(/\((-?[\d.]+), ([\d.]+),/g)].map((m) => [
    Number(m[1]),
    Number(m[2]),
  ]);
  expect(houses).toEqual(places.roof.map((p) => [p.x, p.width]));
});

const area = unpack(
  new Uint8Array(gunzipSync(readFileSync("packages/world/assets/geometry/area.bin"))).buffer,
);

test("the painted area: every painting it wears is there, and its shapes only use points that they have", () => {
  const { sheets } = area.area as Area;
  for (const name of [...sheets, "props", "sky", "tower", "ground"])
    expect(
      ["webp", "avif"].some((kind) => existsSync(`packages/world/assets/geometry/${name}.${kind}`)),
      name,
    ).toBe(true);
  for (const name of sheets) {
    const points = (area[`${name}S`] as Uint8Array).length;
    expect(Math.max(...(area[`${name}I`] as Uint16Array))).toBeLessThan(points);
    expect((area[`${name}P`] as Int16Array).length).toBe(points * 4);
    expect((area[`${name}U`] as Uint16Array).length).toBe(points * 2);
  }
});

test("in the painted area the explorer and the statues get their light from the same sun as the houses", () => {
  const { mood } = area.area as Area;
  towards(mood.sun.dir).forEach((v, i) => {
    expect(DAY.getComponent(i)).toBeCloseTo(v, 6);
  });
});

test("a painted frame is equally wide on every side, so no corner looks bent", () => {
  const points: Point[] = [
    [-3, 0],
    [3, 0],
    [2.2, 1.4],
  ];
  const outline = (p: Point[]) =>
    p.map(([x, y], i) => {
      const [u, v] = p[(i + 1) % 3] as Point;
      return Math.atan2(v - y, u - x);
    });
  // Everything that is drawn around the shape, from the ink to the light of the right answer, runs along its sides.
  for (const by of [0.2, 0.06, -0.1]) {
    const [a, b] = [outline(points), outline(grow(points, by))];
    a.forEach((angle, i) => {
      expect(b[i]).toBeCloseTo(angle, 9);
    });
  }
});

test("every power has its own drawing and a name for the action button", () => {
  for (const { id } of characters) {
    const { name, drawing } = actionOf(id);
    expect(name.he && name.en && drawing).toBeTruthy();
  }
});

test("the paint on the ground: every shape is turned over towards us, and two halves become one", () => {
  const { shapes } = court as Pick<CourtShapes, "shapes">;
  const all = painted({ shapes });
  const area = (p: Point[]) =>
    Math.abs(
      p.reduce((sum, [x, y], i) => {
        const [u, v] = p[(i + 1) % p.length] as Point;
        return sum + x * v - u * y;
      }, 0),
    ) / 2;
  const once = shapes.reduce((sum, s) => sum + area(s.points.map(([x, y]) => [x, y] as Point)), 0);
  expect(all.reduce((sum, p) => sum + area(p), 0)).toBeCloseTo(once * 2, 5);
  expect(all.length).toBeLessThan(shapes.length * 2);
  for (const p of all) expect(p.length).toBeLessThanOrEqual(5);
});
