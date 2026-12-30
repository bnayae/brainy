// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import type { Bone, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { city } from "../street/looks/city";
import { sketch } from "../street/looks/sketch";
import { type Body, readBody } from "./body";
import { Player } from "./character";
import { characterById, characters } from "./list";
import { Motion } from "./motion";

vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));

const file = (id: string) => `packages/world/assets/characters/${id}.glb`;
async function body(id: string, paint = city.people): Promise<Body> {
  const b = readFileSync(file(id));
  return readBody(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, paint, "#8b2cff");
}
const shapes = ["blinkL", "blinkR", "focus", "wide", "smile"];
const dt = 1 / 60;
const first = characterById();

test("everyone who can run here has a small file, a face and the shared skeleton, in every look", async () => {
  expect(readdirSync("packages/world/assets/characters").sort()).toEqual(
    characters.map((c) => `${c.id}.glb`).sort(),
  );
  for (const { id, name } of characters) {
    expect(characterById(id).id).toBe(id);
    expect(name.he && name.en).toBeTruthy();
    expect(statSync(file(id)).size).toBeLessThan(1_000_000);
    for (const paint of [city.people, sketch.people]) {
      const b = await body(id, paint);
      expect(() => new Motion(b)).not.toThrow();
      const names = new Set<string>();
      let triangles = 0;
      b.group.traverse((o) => {
        triangles += ((o as Mesh).geometry?.index?.count ?? 0) / 3;
        for (const n of Object.keys((o as Mesh).morphTargetDictionary ?? {})) names.add(n);
      });
      for (const s of shapes) expect(names).toContain(s);
      // With its shadow. More than this, and a light phone draws her longer than the whole street.
      expect(triangles).toBeLessThan(55_000);
      b.dispose();
    }
  }
});

test("the shoes stay on the ground, and the body moves as fast as they push it", async () => {
  const b = await body(first.id);
  const m = new Motion(b);
  const sole = (name: string, ahead: number) => new Vector3(0, -b.at(name).y, ahead);
  const soles = ["Left", "Right"].flatMap((s): [Bone, Vector3][] => [
    [b.joint(`${s}Foot`), sole(`${s}Foot`, -0.055)],
    [b.joint(`${s}ToeBase`), sole(`${s}ToeBase`, 0.085)],
  ]);
  for (const speed of [3.4, 4.75, 5.5]) {
    let steps = 0;
    m.onStep = () => steps++;
    let z = 0;
    let past: Vector3[] = [];
    let slid = 0;
    let stood = 0;
    for (let i = 0; i < 480; i++) {
      z += speed / 120;
      b.group.position.z = z;
      b.group.updateMatrixWorld(true);
      m.update(1 / 120, speed, 0);
      const now = soles.map(([bone, at]) => bone.localToWorld(at.clone()));
      const heights = now.map((p) => p.y);
      const low = heights.indexOf(Math.min(...heights));
      expect(heights[low]).toBeGreaterThan(-0.03);
      if (i > 120 && (heights[low] as number) < 0.02) {
        slid += (now[low] as Vector3).z - (past[low] as Vector3).z;
        stood++;
      }
      past = now;
    }
    expect(Math.abs((slid / stood) * 120) / speed).toBeLessThan(0.15);
    expect(steps / 4).toBeGreaterThan(2.5);
    expect(steps / 4).toBeLessThan(5);
  }
});

test("the energy has the very shape of the roof it is sent to, and lands on its lines", async () => {
  const points: [number, number][] = [
    [-3.2, 0],
    [3.2, 0],
    [3.2, 2.7],
  ];
  const at = new Vector3(6, 3.4, -5.6);
  for (const calm of [false, true])
    for (const kind of ["send", "touch"] as const) {
      const who = new Player(await body(first.id), first.power, city.people, () => calm);
      const heard: string[] = [];
      who.onSound = (name) => heard.push(name);
      let landed = false;
      const energy = who.group.children[1] as Group;
      const shape = energy.children[0] as Mesh<PlaneGeometry, ShaderMaterial>;
      const corners = shape.material.uniforms.corners as { value: Vector2[] };
      const move = () =>
        who.move(
          dt,
          { x: 1, y: 0, z: 1.4, facing: Math.PI, speed: 0, turn: 0 },
          { pixels: 900, upright: false },
        );
      move();
      void who[kind]({ points, at }).then(() => {
        landed = true;
      });
      let seconds = 0;
      for (; !landed && seconds < 4; seconds += dt) {
        move();
        await Promise.resolve();
        if (!shape.visible) continue;
        const [a, b, c] = corners.value as [Vector2, Vector2, Vector2];
        // A right angle stays a right angle, and the sides keep their share, at every size on the way.
        expect(b.clone().sub(a).dot(c.clone().sub(b))).toBeCloseTo(0, 6);
        expect(c.distanceTo(b) / b.distanceTo(a)).toBeCloseTo(2.7 / 6.4, 6);
      }
      expect(seconds).toBeLessThan(2);
      expect(shape.position.toArray()).toEqual(at.toArray());
      expect(corners.value[2]?.toArray()).toEqual([3.2, 2.7]);
      expect(heard).toEqual(kind === "send" ? ["draw", "throw", "hit"] : ["draw", "hit"]);
      // Less motion: not one spark.
      if (calm) expect(energy.children.at(-1)?.visible).toBe(false);
      who.dispose();
    }
});
