import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test, vi } from "vitest";
import { tight } from "../../../model/body/pack.mjs";
import { unpack } from "../../street/load";
import { readPlace } from "../data";
import { placeById } from "../places";
import { stand } from "../walk";
import { wayTo } from "../way";
import { SAME } from "./bones";
import { SUBJECTS } from "./index";
import { type BodyData, loose, shapesOf } from "./shapes";

const path = (url: string) =>
  new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
const body = placeById("body");
if (!body?.body) throw new Error("no hall of skeletons");
const blob = unpack(Uint8Array.from(gunzipSync(readFileSync(path(body.body)))).buffer);
const data = blob as unknown as BodyData;
vi.stubGlobal("fetch", async () => new Response(readFileSync(path(body.file))));
const { place } = await readPlace(body.file, () => {}, new AbortController().signal);
vi.unstubAllGlobals();

test("numbers come back as they were before they were made small", () => {
  for (const [Kind, top] of [
    [Uint8Array, 255],
    [Uint16Array, 65535],
    [Uint32Array, 9_000_000],
  ] as const) {
    const v = new Kind(120);
    for (let i = 0; i < v.length; i++) v[i] = (i * i * 7919) % (top + 1);
    for (const each of [1, 3, 4]) expect([...loose(tight(v, each), new Kind(120), each)]).toEqual([...v]);
  }
});

test("every shape is whole, and its ink is a part of it", () => {
  expect(existsSync(path(body.body ?? ""))).toBe(true);
  for (const [name, g] of shapesOf(blob)) {
    const many = g.getAttribute("spot").count;
    const index = Array.from(g.index?.array ?? []);
    expect(index.length % 3, name).toBe(0);
    expect(
      index.reduce((a, b) => Math.max(a, b), 0),
      name,
    ).toBeLessThan(many);
    expect(g.userData.inked % 3, name).toBe(0);
    expect(g.userData.inked, name).toBeLessThanOrEqual(index.length);
  }
});

test("every bone in the stone has a name, and every name has a bone", () => {
  const { side, names } = data.plate;
  const bones = blob.bones as Uint8Array;
  expect(bones.length).toBe(side * side);
  expect(new Set(bones).size).toBe(names.length + 1);
  for (const name of names) expect(name).toMatch(/^[֐-׿ ׳״'-]+$/);
});

test("each of the bones that are looked for is there in everybody", () => {
  const shapes = shapesOf(blob);
  for (const who of ["walk", "still", "leap", "fox"]) {
    const ink = shapes.get(who)?.getAttribute("ink").array as Int8Array;
    const many = new Array(SAME.length + 1).fill(0);
    for (let i = 3; i < ink.length; i += 4) many[ink[i] as number]++;
    for (const [i, bone] of SAME.entries()) expect(many[i + 1], `${who}, ${bone}`).toBeGreaterThan(50);
  }
});

test("the light on the floor covers all of it", () => {
  const { wide, deep, area } = data.floor;
  expect((blob.light as Uint8Array).length).toBe(wide * deep * 3);
  const [x0, x1, z0, z1] = place.walk.room;
  expect(area[0]).toBeLessThan(x0);
  expect(area[1]).toBeGreaterThan(x1);
  expect(area[2]).toBeLessThanOrEqual(z0);
  expect(area[3]).toBeGreaterThanOrEqual(z1);
});

test("one walks to every subject, to what stands in the niches, and back out", () => {
  const start: [number, number] = [place.start[0], place.start[1]];
  const gate = place.gates[0] as (typeof place.gates)[number];
  const out: [number, number] = [gate.x + 2.15 * Math.sin(gate.turn), gate.z + 2.15 * Math.cos(gate.turn)];
  const all: [string, [number, number]][] = [
    ...SUBJECTS.map(({ name, to }): [string, [number, number]] => [name, [to[0], to[1]]]),
    ["the plate", [0, -9.6]],
    ["a niche on the left", [-9.4, 2.1]],
    ["a niche on the right", [9.4, -11.1]],
  ];
  for (const [name, to] of all) {
    expect(stand(place.walk, ...to), name).toEqual(to);
    expect(wayTo(place.walk, start, to), name).not.toBeNull();
    expect(wayTo(place.walk, to, out), `${name}, back`).not.toBeNull();
  }
});
