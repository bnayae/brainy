import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Texture } from "three";
import { describe, expect, it } from "vitest";
import { type Blob3D, unpack } from "../street/load";
import { LOOK as BOSS, Boss } from "./boss";
import { evening, Folk, Things } from "./folk";
import { blink, LOOK as PATROL, Patrol } from "./patrol";

const open = (name: string): Blob3D => {
  const raw = gunzipSync(readFileSync(`packages/world/assets/cells/${name}.bin`));
  return unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
};
const turnOf = (f: Folk, bone: string) => f.bones.get(bone)?.rotation;

describe("the folk of the city of cells", () => {
  it("blinks now and then, and looks where it was asked to in between", () => {
    const all = Array.from({ length: 730 }, (_, i) => blink(i / 100, 0, 1));
    const shut = all.filter((g) => g === 4).length;
    expect(shut).toBeGreaterThan(5);
    expect(shut).toBeLessThan(40);
    expect(all.filter((g) => g === 1).length).toBeGreaterThan(650);
  });
  it("stands on its wheels, also while it glides", () => {
    const f = new Folk(open("patrol"), new Texture(), evening(), PATROL);
    const patrol = new Patrol(f);
    for (let i = 0; i < 180; i++) {
      patrol.step(1 / 60, { speed: 4 });
      f.group.updateMatrixWorld(true);
      const low = Math.min(
        ...["frontL", "backL", "frontR", "backR"].map((n) => f.bones.get(n)?.matrixWorld.elements[13] ?? 9),
      );
      // The middle of a wheel is as high as the wheel is wide, and none goes into the ground.
      expect(low).toBeCloseTo(0.031 * f.tall, 3);
    }
    f.dispose();
  });
  it("moves as a bacterium does: its motor turns and a wave runs along its whip, also when it stands", () => {
    const f = new Folk(open("boss"), new Texture(), evening(), BOSS);
    const boss = new Boss(f);
    const seen: number[][] = [];
    for (let i = 0; i < 120; i++) {
      boss.step(1 / 60, {});
      seen.push([turnOf(f, "motor")?.x ?? 0, ...[0, 2, 4].map((k) => turnOf(f, `tail${k}`)?.x ?? 0)]);
    }
    const reach = (k: number) =>
      Math.max(...seen.map((s) => s[k] ?? 0)) - Math.min(...seen.map((s) => s[k] ?? 0));
    expect(reach(0)).toBeGreaterThan(5);
    // The wave grows towards the end.
    expect(reach(2)).toBeGreaterThan(reach(1));
    expect(reach(3)).toBeGreaterThan(reach(2));
    f.dispose();
  });
  it("has every thing that the street is built of, and less of it for afar", () => {
    const blob = open("street");
    const [all, far] = [blob.things, blob.far] as Record<string, [number, number]>[];
    for (const name of [
      "lit",
      "dark",
      "slit",
      "round",
      "plain",
      "hairs",
      "stone0",
      "cap",
      "rubble2",
      "portal",
      "artery",
    ]) {
      expect(all?.[name]?.[1], name).toBeGreaterThan(0);
      expect(far?.[name]?.[1], name).toBeGreaterThan(0);
      expect(far?.[name]?.[1], name).toBeLessThanOrEqual(all?.[name]?.[1] ?? 0);
    }
    const things = new Things(blob, new Texture(), evening(), {});
    const [body] = things.put("lit", [{ at: [0, 0, 0] }, { at: [10, 0, 0] }]);
    expect(body?.boundingSphere?.radius).toBeGreaterThan(5);
    expect(body?.boundingSphere?.radius).toBeLessThan(9);
    things.dispose();
  });
});
