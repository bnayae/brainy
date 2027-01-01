import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test, vi } from "vitest";
import { tight } from "../../../model/body/pack.mjs";
import { unpack } from "../../street/load";
import { readPlace } from "../data";
import { placeById } from "../places";
import { height, stand } from "../walk";
import { wayTo } from "../way";
import { SUBJECTS } from "./index";
import { type BodyData, loose, shapesOf } from "./shapes";

const path = (url: string) =>
  new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
const body = placeById("body");
if (!body?.body) throw new Error("no street of the body");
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

test("one walks to each of the four subjects, in between the ribs, up to the hall, and back out", () => {
  const start: [number, number] = [place.start[0], place.start[1]];
  const gate = place.gates[0] as (typeof place.gates)[number];
  const out: [number, number] = [gate.x + 2.15 * Math.sin(gate.turn), gate.z + 2.15 * Math.cos(gate.turn)];
  const all: [string, [number, number]][] = [
    ...SUBJECTS.map(({ name, to }): [string, [number, number]] => [name, [to[0], to[1]]]),
    ["between the ribs, on one side", [-4.6, -20]],
    ["between the ribs, on the other", [4.6, -20]],
  ];
  for (const [name, to] of all) {
    expect(stand(place.walk, ...to), name).toEqual(to);
    expect(wayTo(place.walk, start, to), name).not.toBeNull();
    expect(wayTo(place.walk, to, out), `${name}, back`).not.toBeNull();
  }
  // The hall is on the hill, and the bridges lead over the canal.
  expect(height(place.walk, 0, -34.6)).toBeGreaterThan(5);
  for (const [x, z] of [
    [0, 12.6],
    [-8.6, 4],
    [8.6, 4],
  ] as const)
    expect(height(place.walk, x, z)).toBeGreaterThan(0.4);
});
