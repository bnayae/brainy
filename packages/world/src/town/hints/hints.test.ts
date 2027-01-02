import { readFile } from "node:fs/promises";
import { Texture, Vector3 } from "three";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Kit } from "../../ways/kit";
import { readPlace } from "../data";
import { places } from "../places";
import { ROUNDS } from "../plays/harbour";
import type { PlaceScene } from "../scene";
import { stand } from "../walk";
import { Hinted } from ".";
import { make as makeDrop } from "./drop";
import { spotOf } from "./elements";
import type { HintOptions } from "./hint";

const own = places.filter((p) => p.hint);
const painted = () => ({
  fragmentShader: "varying vec3 vP;void main(){",
  uniforms: { low: { value: 0 } },
  vertexShader: "",
  dispose() {},
});

async function street(id: string, calm = false) {
  const place = places.find((p) => p.id === id);
  if (!place?.hint) throw new Error(`Nothing grows in ${id}`);
  const { place: data, parts } = await readPlace(place.file, () => {}, new AbortController().signal);
  const scene = { painted, wet: {}, flat: [], scene: { add() {} }, glows: [] } as unknown as PlaceScene;
  const o = { scene, data, parts, tex: {}, calm, picture: async () => new Texture() };
  const hinted = await Hinted.load(place.hint.grows, o, async () => {});
  return { place, hint: place.hint, data, parts, o, hinted, scene };
}
const wait = (hinted: Hinted, x: number, z: number, seconds: number, quiet = false) => {
  for (let i = 0; i < seconds * 30; i++) hinted.step(1 / 30, new Vector3(x, 0, z), 780, quiet);
  return hinted.awake;
};
beforeEach(() => {
  vi.stubGlobal("fetch", async (url: string) => new Response(await readFile(new URL(url).pathname.slice(1))));
});
afterEach(() => vi.unstubAllGlobals());

describe.each(own.map((p) => p.id))("what grows in %s", (id) => {
  test("sleeps from afar, wakes for whoever comes near, and sleeps again behind them", async () => {
    const { hinted } = await street(id);
    const { at } = hinted.hint;
    const near = [at.x + 3, at.z + 2] as const;
    expect(wait(hinted, at.x + 30, at.z, 2)).toBe(false);
    expect(wait(hinted, ...near, 3)).toBe(true);
    expect(wait(hinted, ...near, 3, true)).toBe(false);
    expect(wait(hinted, ...near, 3)).toBe(true);
    expect(wait(hinted, at.x + 30, at.z, 4)).toBe(false);
    hinted.dispose();
  });
  test("is there at once for whoever asked for less motion", async () => {
    const { hinted } = await street(id, true);
    const { at } = hinted.hint;
    hinted.step(1 / 30, new Vector3(at.x + 3, 0, at.z + 2), 780, false);
    expect(hinted.awake).toBe(true);
  });
  test("one comes back to a free place from where it is awake, or out of the gate that leads there", async () => {
    const { hinted, hint, data, scene } = await street(id);
    hinted.show(scene, data.walk);
    if (!hint.stands) return expect(data.gates.some((g) => g.to === hint.to)).toBe(true);
    expect(data.gates.some((g) => g.to === hint.to)).toBe(false);
    const [x, z] = hint.stands;
    const [a, b] = stand(data.walk, x, z);
    expect(Math.hypot(a - x, b - z)).toBeLessThan(0.4);
    expect(wait(hinted, a, b, 3)).toBe(true);
    // And nobody is stuck where the gates are, or where the street begins.
    const all = [
      data.start,
      ...data.gates.map((g) => [g.x + Math.sin(g.turn) * 2, g.z + Math.cos(g.turn) * 2]),
    ];
    for (const [p = 0, q = 0] of all) expect(stand(data.walk, p, q)).toEqual([p, q]);
  });
});

test("the drop hangs from the tip of a leaf that stands there", async () => {
  const { o, parts } = await street("biology");
  const { at } = await makeDrop({ ...o, kit: new Kit(o.scene, {}) } as HintOptions);
  const leaf = parts.find((p) => p.name === "leaf-roof");
  const spot = leaf?.spots.find(([x = 0, , z = 0]) => Math.hypot(at.x - x, at.z - z) < 7);
  const [x = 0, , z = 0, turn = 0] = spot ?? [];
  let near = 9;
  const xyz = leaf?.xyz ?? [];
  for (let i = 0; i < xyz.length; i += 3) {
    const [a = 0, h = 0, b = 0] = [xyz[i], xyz[i + 1], xyz[i + 2]];
    const [p, q] = [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)];
    near = Math.min(near, Math.hypot(p - at.x, h - at.y - 0.95, q - at.z));
  }
  expect(near).toBeLessThan(0.3);
});
test("the crates in rows stand far from those that one loads", async () => {
  const { hinted } = await street("harbour");
  const { at, wide } = hinted.hint;
  for (const [x, z] of ROUNDS) expect(Math.hypot(at.x - x, at.z - z) - wide).toBeGreaterThan(8);
});

test("over the furnace each element has its own place, and the two of bronze aren't neighbours", () => {
  const all = Array.from({ length: 118 }, (_, i) => spotOf(i + 1));
  for (const [i, a] of all.entries())
    for (const b of all.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.28);
  const [cu, sn] = [spotOf(29), spotOf(50)];
  // Three columns to the right, and a row down.
  expect(Math.round((sn[0] - cu[0]) / 0.29)).toBe(3);
  expect(sn[1]).toBeLessThan(cu[1]);
});
