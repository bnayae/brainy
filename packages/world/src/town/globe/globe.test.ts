import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { DataTexture, type Mesh, Texture } from "three";
import { beforeAll, describe, expect, test } from "vitest";
import { unpack } from "../../street/load";
import { ASIDE, another } from "./another";
import { ballUniforms } from "./ball";
import {
  type Country,
  countryAt,
  crowd,
  isIn,
  type Line,
  type LonLat,
  readEarth,
  sizeOf,
  wayTo,
} from "./earth";
import { REST } from "./gaze";
import { type Land, lands } from "./lands";
import { picturesOf } from "./landscape";
import { arrange, type Wish } from "./names";
import { Piece, partsOf } from "./piece";
import { farOf } from "./size";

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
  test("near by a finger means what is under it, and only its own width around", () => {
    // Twenty pixels at the closest look.
    const near = { sea: 0.65, land: 0.35 };
    const il = by("IL");
    for (const [id, at] of [
      ["IL", [34.9, 30.6]],
      ["JO", [36.3, 31.2]],
      ["EG", [33.6, 29.6]],
      ["LB", [35.8, 33.9]],
    ] as [string, LonLat][]) {
      expect(countryAt(earth, at, undefined, near)?.id).toBe(id);
      // Also while Israel is asked for: its neighbour isn't taken for it, or there would be nothing to find.
      expect(countryAt(earth, at, il, near)?.id).toBe(id);
    }
    expect(countryAt(earth, [34.3, 32.2], undefined, near)?.id).toBe("IL");
    expect(countryAt(earth, [33, 32.5], undefined, near)).toBeNull();
  });
  test("where small countries stand close together a touch could mean any of them", () => {
    expect(crowd(earth, [35.2, 31.5], 3.5)).toBeGreaterThanOrEqual(3);
    expect(crowd(earth, [16, 47], 3.5)).toBeGreaterThanOrEqual(3);
    for (const id of ["BR", "JP", "EG", "TZ", "PE", "IS"])
      expect(crowd(earth, by(id).at, 3.5), id).toBeLessThan(3);
    // The mark points at one place. So the button chooses from the first moment, as it always did.
    expect(crowd(earth, [22, REST], 5 / 2.2)).toBeLessThan(3);
    expect(sizeOf(by("IL"))).toBeLessThan(5);
    expect(sizeOf(by("BR"))).toBeGreaterThan(35);
  });
  test("every name stands inside its country, and every border is there once", () => {
    for (const c of earth) {
      const wide = (k: 0 | 1) => {
        const all = (c.rings[0] ?? []).map((p) => p[k]);
        return Math.max(...all) - Math.min(...all);
      };
      // The Vatican, Bermuda, and countries of small atolls are smaller than what the map can tell.
      if (Math.min(wide(0), wide(1)) > 0.3) expect(isIn(c, c.says), c.id).toBe(true);
    }
    const seen = new Set<string>();
    for (const { kind, points } of lines) {
      if (kind !== "border") continue;
      const ends = [points[0], points[1], points[points.length - 1]].map(String).sort().join();
      expect(seen.has(ends), ends).toBe(false);
      seen.add(ends);
    }
  });
  test("a disputed border is dashed, and a settled one isn't", () => {
    const close = (kind: Line["kind"], [lon, lat]: LonLat) =>
      lines.some((l) => l.kind === kind && l.points.some(([a, b]) => Math.hypot(a - lon, b - lat) < 0.25));
    // Western Sahara with Morocco, the West Bank, and Kosovo.
    for (const at of [
      [-9, 27.67],
      [35.1, 31.35],
      [20.8, 43.2],
    ] as LonLat[]) {
      expect(close("dashed", at), `${at}`).toBe(true);
      expect(close("border", at), `${at}`).toBe(false);
    }
    // Brazil with Uruguay, and Egypt with Libya.
    for (const at of [
      [-55.5, -30.9],
      [25, 28.9],
    ] as LonLat[])
      expect(close("dashed", at), `${at}`).toBe(false);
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

describe("the names on the map", () => {
  const wish = (id: string, x: number, y: number, long: number, more: Partial<Wish> = {}): Wish => ({
    id,
    x,
    y,
    long,
    room: long,
    wide: 50,
    sides: [0, 1, -1],
    ...more,
  });
  const seen = (wishes: Wish[], scale = 20) =>
    [...arrange(wishes, [360, 780], scale, [180, 333]).keys()].sort();
  test("from afar there are none: whoever looks for a country has to come near", () => {
    expect(seen([wish("BR", 180, 400, 300)], 6)).toEqual([]);
    expect(seen([wish("BR", 180, 400, 300)], 9)).toEqual(["BR"]);
  });
  test("none stands on another, and the larger country goes first", () => {
    const two = [wish("LB", 185, 405, 45, { sides: [0] }), wish("SY", 180, 400, 120)];
    expect(seen(two)).toEqual(["SY"]);
    expect(seen([wish("LB", 185, 440, 45, { sides: [0] }), wish("SY", 180, 400, 120)])).toEqual(["LB", "SY"]);
  });
  test("one that is wider than its country waits until one is close", () => {
    const il = wish("IL", 180, 400, 60, { room: 25 });
    expect(seen([il], 12)).toEqual([]);
    expect(seen([il], 30)).toEqual(["IL"]);
  });
  test("none stands under the mark, the stick, the buttons or the words, or runs off the screen", () => {
    expect(arrange([wish("IL", 180, 333, 130)], [360, 780], 30, [180, 333]).get("IL")).toBe(1);
    for (const [x, y] of [
      [80, 700],
      [300, 560],
      [300, 700],
      [180, 90],
      [8, 400],
      [352, 400],
    ] as const)
      expect(seen([wish("X", x, y, 130, { sides: [0] })]), `${x},${y}`).toEqual([]);
  });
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
    if (land.face) {
      const { west, south, side } = land.face;
      // Small islands far away stay on the globe.
      const rises = partsOf(by(id).rings).flatMap((p) => p.as);
      const [lons, lats] = [rises.map((a) => a[0]), rises.map((a) => a[1])];
      expect(west).toBeLessThanOrEqual(Math.min(...lons));
      expect(south).toBeLessThanOrEqual(Math.min(...lats));
      // Others may stay outside: the picture goes on at its edge.
      expect(west + side).toBeGreaterThan((Math.min(...lons) + Math.max(...lons)) / 2);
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

describe("the help", () => {
  test("says where one looks, with names that the globe shows, and never the country's own", () => {
    const named = new Set(earth.map((c) => c.name));
    for (const land of lands) {
      const own = by(land.id).name;
      for (const line of land.find) {
        expect(line).not.toContain(own);
        expect(line.length, line).toBeLessThan(60);
      }
      const told = ["ארגנטינה", "ונצואלה", "לוב", "קניה", "אקוודור", "גרינלנד", "טורקיה", "שוודיה", "לבנון"];
      for (const name of told) expect([...named], name).toContain(name);
    }
  });
  test("shows how one finds another country, far from the one that is asked for", () => {
    const asked = lands.filter((l) => !l.waits);
    for (const land of asked)
      for (let turn = 0; turn < 4; turn++) {
        const other = another(asked, land.id, by, turn);
        expect(other, land.id).not.toBeNull();
        if (!other) continue;
        expect(other.id).not.toBe(land.id);
        expect(farOf(by(other.id).at, by(land.id).at), `${land.id} ${other.id}`).toBeGreaterThan(ASIDE);
        for (const line of other.find) expect(line).not.toContain(by(land.id).name);
      }
  });
});
