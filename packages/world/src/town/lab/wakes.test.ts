import { readFile } from "node:fs/promises";
import * as T from "three";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { readPlace } from "../data";
import { placeById } from "../places";
import { stand } from "../walk";
import type { LabData } from "./data";
import { wakes } from "./wakes";

const file = async () => {
  vi.stubGlobal("fetch", async (url: string) => new Response(await readFile(new URL(url).pathname.slice(1))));
  const { place } = await readPlace(
    placeById("chemistry")?.file ?? "",
    () => {},
    new AbortController().signal,
  );
  return place;
};
beforeEach(() => {
  // Names are written in a picture, which jsdom doesn't have.
  const pen = new Proxy({}, { get: () => () => ({ width: 10, addColorStop() {} }), set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
});

describe("the cloud over the pool", () => {
  const play = (lab: LabData, calm = false) => {
    const any = { value: null } as never;
    const it = wakes({
      spots: lab.wakes,
      mirror: any,
      mirrored: any,
      low: { value: 0 },
      time: { value: 0 },
      behind: new T.Texture(),
      rust: { value: new T.Vector4() },
    });
    const cam = new T.PerspectiveCamera(66, 0.46, 0.25, 900);
    const none = { list: [], dots: [], tags: [] };
    const wait = (at: T.Vector3, seconds: number, quiet = false) => {
      cam.position.set(at.x, 2.6, at.z + 5);
      cam.lookAt(at.x, 2, at.z);
      for (let i = 0; i < seconds * 30; i++) it.step(1 / 30, at, cam, [360, 780, 1], calm, none, quiet, null);
      return it.cloud();
    };
    return { it, cam, wait };
  };

  test("gathers from what rises, whole in the picture, and goes when one walks away", async () => {
    const { lab, walk } = await file();
    if (!lab) throw new Error("there is no laboratory");
    const [x, , z] = lab.wakes.pool.at;
    const at = new T.Vector3(x, 0, z + (lab.wakes.pool.r ?? 1) + 1.6);
    // Whoever comes back out of the cloud stands there, and nothing is in the way.
    expect(stand(walk, at.x, at.z)).toEqual([at.x, at.z]);
    const { cam, wait } = play(lab);
    expect(wait(at, 4)).toBeNull();
    const cloud = wait(at, 12);
    expect(cloud).not.toBeNull();
    const p = (cloud?.at ?? new T.Vector3()).clone().project(cam);
    expect(Math.abs(p.x)).toBeLessThan(0.75);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(0.95);
    expect(wait(new T.Vector3(x, 0, z + 30), 3)).toBeNull();
  });
  test("is there at once for whoever asked for less motion, and never while one builds", async () => {
    const { lab } = await file();
    if (!lab) throw new Error("there is no laboratory");
    const [x, , z] = lab.wakes.pool.at;
    const at = new T.Vector3(x, 0, z + 3);
    const { wait } = play(lab, true);
    expect(wait(at, 2)).not.toBeNull();
    expect(wait(at, 3, true)).toBeNull();
  });
});
