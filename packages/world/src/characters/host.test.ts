// @vitest-environment node

import { readFileSync, statSync } from "node:fs";
import { Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { forge, spots } from "../forge/place";
import { CASTS, POSTS } from "../forge/site";
import { readPlace } from "../town/data";
import { stand } from "../town/walk";
import { wayTo } from "../town/way";
import { type Body, readBody } from "./body";
import { Host, type Lives } from "./host";

vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));
const folder = "packages/world/assets/town/forge";
vi.stubGlobal("fetch", async () => new Response(new Uint8Array(readFileSync(`${folder}/place.bin`))));

const lives = forge.lives as Lives;
const paint = { inked: false, sun: "#ffffff", shade: "#aaaaaa", edge: "#ffffff", shadow: 0 };
async function smith(calm = false): Promise<[Host, Body]> {
  const b = readFileSync(`${folder}/smith.glb`);
  const file = b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
  const body = await readBody(file, paint, "#ffb066");
  return [new Host(body, lives, calm), body];
}
const run = (host: Host, who: Vector3, long: number) => {
  for (let t = 0; t < long; t += 1 / 30) host.step(1 / 30, who);
};
const away = new Vector3(0, 0, 40);

test("the smith is as light as everyone else", () => {
  expect(statSync(`${folder}/smith.glb`).size).toBeLessThan(450_000);
});

test("he walks to each of his spots, and nothing stands in his way", async () => {
  const { place } = await readPlace(forge.file, () => {}, new AbortController().signal);
  const [host, body] = await smith();
  // As in the place itself (town.ts).
  host.find = (from, to) => wayTo(place.walk, from, to);
  for (const name of ["leads", "bench", "anvil", "bench", "leads", "bench", "home", "leads"] as const) {
    const post = POSTS[name];
    host.go(post);
    for (let t = 0; t < 9; t += 1 / 30) {
      host.step(1 / 30, away);
      const [x, z] = stand(place.walk, host.at.x, host.at.z, 0.25);
      expect(Math.hypot(x - host.at.x, z - host.at.z)).toBeLessThan(0.03);
    }
    expect(Math.hypot(host.at.x - post[0], host.at.z - post[1])).toBeLessThan(0.05);
    expect(Math.cos(body.group.rotation.y - post[2])).toBeGreaterThan(0.999);
  }
});

test("one circle leads, he waits beside it, and every circle has a name and a drawing", () => {
  expect(spots.filter((s) => s.leads).map((s) => s.id)).toEqual(["bench"]);
  for (const s of spots) {
    expect(s.drawing).toBeTruthy();
    expect(s.name?.split(" ").length).toBeLessThan(4);
  }
  const bench = spots.find((s) => s.leads);
  const [x, z] = POSTS.leads;
  const far = Math.hypot(x - (bench?.x ?? 0), z - (bench?.z ?? 0));
  expect(far).toBeGreaterThan(1.3);
  expect(far).toBeLessThan(2);
});

test("he looks at whoever comes, and shows the plate with an open hand without touching it", async () => {
  const [host, body] = await smith(true);
  host.go(POSTS.anvil);
  run(host, away, 1);
  const hand = () => body.joint("RightHand").getWorldPosition(new Vector3());
  const plate = new Vector3(...CASTS);
  const rest = hand().distanceTo(plate);
  host.show(CASTS);
  run(host, new Vector3(2.6, 0, 6.5), 1.3);
  const shown = hand().distanceTo(plate);
  expect(shown).toBeLessThan(rest - 0.15);
  // The work is for whoever plays: his hand never comes to the anvil.
  expect(shown).toBeGreaterThan(0.5);
  run(host, away, 4);
  expect(hand().distanceTo(plate)).toBeCloseTo(rest, 1);
});

test("his arms hang at his sides, and the fingers of a loose hand lie together", async () => {
  const [host, body] = await smith();
  run(host, away, 8);
  const at = (joint: string) => body.group.worldToLocal(body.joint(joint).getWorldPosition(new Vector3()));
  for (const [side, out] of [
    ["Left", 1],
    ["Right", -1],
  ] as const) {
    const [arm, hand] = [at(`${side}Arm`), at(`${side}Hand`)];
    expect(hand.y).toBeLessThan(arm.y - 0.35);
    expect(Math.abs(hand.z - arm.z)).toBeLessThan(0.14);
    expect(hand.x * out).toBeGreaterThan(arm.x * out - 0.06);
    const way = (finger: string) =>
      at(`${side}Hand${finger}2`)
        .sub(at(`${side}Hand${finger}1`))
        .normalize();
    for (const finger of ["Index", "Ring", "Pinky"])
      expect(way(finger).dot(way("Middle"))).toBeGreaterThan(0.96);
  }
});

test("with less motion he is at once where he is needed", async () => {
  const [host] = await smith(true);
  host.go(POSTS.bench);
  host.step(1 / 30, away);
  expect([host.at.x, host.at.z]).toEqual([POSTS.bench[0], POSTS.bench[1]]);
});
