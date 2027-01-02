// @vitest-environment node

import { readFileSync } from "node:fs";
import { Mesh, type Object3D, type ShaderMaterial, type SkinnedMesh, Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { city } from "../street/looks/city";
import { type Body, readBody } from "./body";
import { characters } from "./list";
import { Motion } from "./motion";

vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));

const shown = (body: Body) => {
  const all: SkinnedMesh[] = [];
  body.group.traverse((o: Object3D) => {
    if (o instanceof Mesh && o.visible) all.push(o as SkinnedMesh);
  });
  return all;
};
/** Where every point of the body is, each of its parts by itself, in the order of their height. */
function points(body: Body, lines: boolean) {
  const all: Vector3[] = [];
  for (const m of shown(body)) {
    if (!!(m.material as ShaderMaterial).uniforms.wide !== lines) continue;
    const n = m.geometry.getAttribute("position").count;
    for (let i = 0; i < n; i++) all.push(m.getVertexPosition(i, new Vector3()).applyMatrix4(m.matrixWorld));
  }
  return all.sort((a, b) => a.y - b.y || a.x - b.x || a.z - b.z);
}

test("a body whose parts were put together is drawn in far fewer goes, and every point of it is where it was", async () => {
  for (const { id, power } of characters) {
    const made: Body[] = [];
    for (let i = 0; i < 2; i++) {
      const b = readFileSync(`packages/world/assets/characters/${id}.glb`);
      const file = b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
      const body = await readBody(file, city.people, power.color);
      for (const m of shown(body)) m.visible = !(m.material as ShaderMaterial).stencilWrite;
      made.push(body);
    }
    const [as, now] = made as [Body, Body];
    now.gather();
    expect(shown(now).length, id).toBeLessThanOrEqual(12);
    expect(shown(now).length, id).toBeLessThan(shown(as).length * 0.7);
    // From afar the eyes and what is drawn on the skin aren't there, and they come back.
    const whole = shown(now).length;
    now.faint(true);
    expect(shown(now).length, id).toBeLessThanOrEqual(6);
    now.faint(false);
    expect(shown(now).length, id).toBe(whole);
    for (const body of made) {
      const motion = new Motion(body);
      for (let i = 0; i < 20; i++) motion.update(1 / 30, 4, 0);
      body.group.updateMatrixWorld(true);
      for (const m of shown(body)) m.skeleton.update();
    }
    for (const lines of [true, false]) {
      const [a, b] = [points(as, lines), points(now, lines)];
      expect(b.length, id).toBe(a.length);
      const far = a.map((p, i) => Math.abs(p.y - (b[i] as Vector3).y));
      expect(Math.max(...far), id).toBeLessThan(0.001);
    }
    for (const body of made) body.dispose();
  }
});

test("parts that were put together keep the width of their line and the light that the file gave them", async () => {
  const load = async () => {
    const b = readFileSync("packages/world/assets/characters/decoder.glb");
    const file = b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
    return readBody(file, city.people, "#8b2cff");
  };
  const [as, now] = [await load(), await load()];
  now.gather();
  const of = (body: Body, lines: boolean) =>
    shown(body).filter(({ material }) => {
      const { uniforms, stencilWrite } = material as ShaderMaterial;
      return !stencilWrite && !!uniforms.wide === lines;
    });
  const sum = (meshes: SkinnedMesh[], of: (m: SkinnedMesh, i: number) => number) => {
    let all = 0;
    for (const m of meshes)
      for (let i = 0; i < m.geometry.getAttribute("position").count; i++) all += of(m, i);
    return all;
  };
  const width = (m: SkinnedMesh, i: number) => m.geometry.getAttribute("paint").getW(i);
  expect(sum(of(now, true), width)).toBeCloseTo(sum(of(as, true), width), 1);
  const facing = (m: SkinnedMesh, i: number) =>
    (m.geometry.getAttribute("lit") ?? m.geometry.getAttribute("normal")).getZ(i);
  const points = sum(of(as, false), () => 1);
  expect(sum(of(now, false), facing) / points).toBeCloseTo(sum(of(as, false), facing) / points, 2);
  as.dispose();
  now.dispose();
});
