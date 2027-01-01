import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { DataTexture, type Mesh, Texture } from "three";
import { beforeAll, describe, expect, test } from "vitest";
import { unpack } from "../../street/load";
import { ballUniforms } from "./ball";
import { type Country, countryAt, crowd, type Line, type LonLat, readEarth, sizeOf, wayTo } from "./earth";
import { type Land, lands } from "./lands";
import { picturesOf } from "./landscape";
import { Piece } from "./piece";

const path = (url: string) =>
  url.startsWith("file:") ? fileURLToPath(url) : `${process.cwd()}${new URL(url, "http://x").pathname}`;
let earth: Country[];
let lines: Line[];
const by = (id: string) => earth.find((c) => c.id === id) as Country;

beforeAll(() => {
  const packed = readFileSync(path(new URL("../../../assets/town/globe/lands.bin", import.meta.url).href));
  const raw = gunzipSync(packed);
  ({ countries: earth, lines } = readEarth(
    unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer),
  ));
});

describe("the map", () => {
  test("a point belongs to its country, on every side of the earth", () => {
    const points: [string, LonLat][] = [
      ["BR", [-47.9, -15.8]],
      ["JP", [139.7, 35.7]],
      ["EG", [31.2, 30]],
      ["TZ", [35.7, -6.2]],
      ["PE", [-77, -12.05]],
      ["IS", [-21.9, 64.1]],
      ["FR", [2.35, 48.85]],
      ["AU", [149.1, -35.3]],
      ["US", [-98, 39]],
      ["US", [-150, 65]],
      ["RU", [37.6, 55.75]],
      // It goes on over the end of the map.
      ["RU", [-175, 66.5]],
      ["RU", [177.5, 64.7]],
      ["NZ", [174.8, -41.3]],
      ["AQ", [0, -88]],
      // It lies inside another one.
      ["LS", [28.2, -29.5]],
    ];
    for (const [id, at] of points) expect(countryAt(earth, at)?.id, `${id} ${at}`).toBe(id);
  });
  test("a finger beside an island means the island, and in the ocean there is nothing", () => {
    expect(countryAt(earth, [14.4, 34.6])?.id).toBe("MT");
    expect(countryAt(earth, [-30, 0])).toBeNull();
    // What is asked for counts before its neighbour.
    expect(countryAt(earth, [6.4, 49.2], by("LU"))?.id).toBe("LU");
  });
  test("it says which way to go, the shorter way round", () => {
    expect(wayTo(by("ZA").at, by("BR").at)).toBe("מערבה");
    expect(wayTo(by("AR").at, by("BR").at)).toBe("צפון־מזרחה");
    expect(wayTo([170, 0], [-170, 0])).toBe("מזרחה");
    expect(wayTo([0, 10], [0, -30])).toBe("דרומה");
  });
  test("every country has a name in Hebrew and a shape, and can rise as a piece", () => {
    expect(earth.length).toBeGreaterThan(190);
    expect(new Set(earth.map((c) => c.id)).size).toBe(earth.length);
    const u = ballUniforms(new Texture(), new Texture());
    const blank = new DataTexture();
    for (const c of earth) {
      expect(c.name, c.id).toMatch(/^[א-ת][א-ת\s׳״'"-]+$/);
      const piece = new Piece(c, u, undefined, blank);
      expect(piece.size, c.id).toBeGreaterThan(0);
      for (const m of piece.group.children as Mesh[]) {
        const at = m.geometry.getAttribute("position").array as Float32Array;
        expect(at.length, c.id).toBeGreaterThan(8);
        expect(at.every(Number.isFinite), c.id).toBe(true);
      }
      piece.dispose();
    }
  }, 60_000);
});

describe.each(lands.map((l): [string, Land] => [l.id, l]))("the entry of %s", (id, land) => {
  test("it has a shape, and one sentence with its source", () => {
    expect(by(id)).toBeDefined();
    expect(land.fact).toMatch(/^[^.]+\.$/);
    expect(land.fact.length).toBeLessThan(90);
    expect(land.source).toMatch(/^https:\/\//);
  });
  test("its pictures are there, and what one choice brings stays light", () => {
    for (const up of [true, false]) {
      const all = [
        ...(land.face ? [land.face.picture] : []),
        ...(land.landscape ? picturesOf(land.landscape, up) : []),
      ].map(path);
      for (const f of all) expect(existsSync(f), f).toBe(true);
      expect(all.reduce((n, f) => n + statSync(f).size, 0)).toBeLessThan(900_000);
    }
  });
  test("its face covers all of it, and its landscape the whole picture", () => {
    const { box } = by(id);
    if (land.face) {
      const { west, south, side } = land.face;
      expect(west).toBeLessThanOrEqual(box[0]);
      expect(south).toBeLessThanOrEqual(box[2]);
      // Islands far away may stay outside: the picture goes on at its edge.
      expect(west + side).toBeGreaterThan((box[0] + box[1]) / 2);
    }
    for (const [which, wide, high] of [
      ["up", 180, 780],
      ["wide", 390, 360],
    ] as const) {
      const back = land.landscape?.boards[which][0];
      if (!back) continue;
      expect(back.fills, which).toBe(true);
      expect(back.at[0]).toBeLessThan(-wide);
      expect(back.at[0] + back.size[0]).toBeGreaterThan(wide);
      expect(back.at[1]).toBeLessThan(0);
      expect(back.at[1] + back.size[1]).toBeGreaterThan(high * 0.6);
      // What is near is cut at its outer side, and the picture sways: that side stays outside.
      for (const b of land.landscape?.boards[which] ?? [])
        if (b.part && b.part[0] > 0) expect(b.at[0] + b.size[0], which).toBeGreaterThan(wide + 20);
        else if (b.part) expect(b.at[0], which).toBeLessThan(-wide - 20);
    }
  });
});
