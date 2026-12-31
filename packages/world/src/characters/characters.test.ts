// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import type { Bone, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { SMITH } from "../forge/site";
import { city } from "../street/looks/city";
import { sketch } from "../street/looks/sketch";
import { type Body, readBody } from "./body";
import { Player, skillOf } from "./character";
import type { Charge } from "./charge";
import { type Character, characterById, characters } from "./list";
import { Motion } from "./motion";
import { type Blow, HEAD, Strike } from "./strike";

vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));

const file = (id: string) => `packages/world/assets/characters/${id}.glb`;
async function body(id: string, paint = city.people): Promise<Body> {
  const b = readFileSync(file(id));
  return readBody(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, paint, "#8b2cff");
}
const shapes = ["blinkL", "blinkR", "focus", "wide"];
const dt = 1 / 60;

test("everyone who can run here has a small file, a face and the shared skeleton, in every look", async () => {
  expect(readdirSync("packages/world/assets/characters").sort()).toEqual(
    characters.map((c) => `${c.id}.glb`).sort(),
  );
  for (const { id, name } of characters) {
    expect(characterById(id).id).toBe(id);
    expect(name.he && name.en).toBeTruthy();
    // A small face, for where one chooses.
    expect(statSync(`packages/world/assets/faces/${id}.webp`).size).toBeLessThan(8_000);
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
      // A closed mouth that smiles, or an open one that closes.
      expect(names.has("smile") || names.has("shut")).toBe(true);
      // With its shadow. More than this, and a light phone draws her longer than the whole street.
      expect(triangles).toBeLessThan(55_000);
      b.dispose();
    }
  }
});

test.each(characters.map((c) => c.id))(
  "the shoes of the %s stay on the ground, and the body moves as fast as they push it",
  async (id) => {
    const b = await body(id);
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
  },
);

const helperOf = async (c: Character) => {
  if (!c.power.helper) return undefined;
  const b = readFileSync("packages/world/assets/helpers/bot.glb");
  const file = b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
  return readBody(file, city.people, c.power.color, true);
};
const playerOf = async (c: Character, calm = false) =>
  new Player(
    await body(c.id),
    c.power,
    await skillOf(c.power.kind),
    city.people,
    () => calm,
    await helperOf(c),
  );

test("whoever answers, the energy lands as the very shape of the roof, and the body is back where it stood", async () => {
  const points: [number, number][] = [
    [-3.2, 0],
    [3.2, 0],
    [3.2, 2.7],
  ];
  const at = new Vector3(6, 3.4, -5.6);
  for (const c of characters)
    for (const calm of [false, true])
      for (const kind of ["send", "touch"] as const) {
        const who = await playerOf(c, calm);
        const heard: string[] = [];
        who.onSound = (name) => heard.push(name);
        let landed = false;
        const energy = who.group.children[1]?.children[0] as Group;
        const shape = energy.children[0] as Mesh<PlaneGeometry, ShaderMaterial>;
        const corners = shape.material.uniforms.corners as { value: Vector2[] };
        const move = () =>
          who.move(dt, { x: 1, y: 0, z: 1.4, facing: Math.PI, speed: 0, turn: 0 }, { upright: false });
        move();
        void who[kind]({ points, at }).then(() => {
          landed = true;
        });
        let seconds = 0;
        let sparked = false;
        for (; !landed && seconds < 4; seconds += dt) {
          move();
          await Promise.resolve();
          sparked ||= !!energy.children.at(-1)?.visible;
          if (!shape.visible) continue;
          const [a, b, c] = corners.value as [Vector2, Vector2, Vector2];
          // A right angle stays a right angle, and the sides keep their share, at every size on the way.
          expect(b.clone().sub(a).dot(c.clone().sub(b))).toBeCloseTo(0, 6);
          expect(c.distanceTo(b) / b.distanceTo(a)).toBeCloseTo(2.7 / 6.4, 6);
        }
        expect(seconds).toBeLessThan(2.6);
        expect(shape.position.toArray()).toEqual(at.toArray());
        expect(corners.value[2]?.toArray()).toEqual([3.2, 2.7]);
        expect(heard).toEqual(kind === "send" ? ["draw", "throw", "hit"] : ["draw", "hit"]);
        // Less motion: not one spark.
        expect(sparked).toBe(!calm);
        // It ends by itself: whoever rode is back, and whoever helped is gone.
        for (let i = 0; i < 150; i++) move();
        expect((who.group.children[0] as Group).position.toArray()).toEqual([1, 0, 1.4]);
        if (c.power.helper) expect(who.group.children[1]?.children.at(-1)?.visible).toBe(false);
        who.dispose();
      }
});

test("everyone sets the same number and pours on the same place, and then stands as before", async () => {
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
  for (const c of characters)
    for (const calm of [false, true]) {
      const who = await playerOf(c, calm);
      const charge: Charge = who.charge();
      const move = () => who.move(dt, { x: 2, y: 0, z: 0, facing: 0, speed: 0, turn: 0 }, { upright: true });
      charge.set(true);
      charge.amount(24, 0.24, "24");
      for (let i = 0; i < 60; i++) move();
      expect(charge.busy).toBe(true);
      expect(charge.dial.open).toBe(1);
      const share = charge.dial.mesh.material.uniforms.share as { value: number };
      expect(share.value).toBeCloseTo(0.24, 6);
      const to = new Vector3(-1.5, 0.05, -4);
      charge.beam(to);
      let seconds = 0;
      for (; !charge.there && seconds < 2; seconds += dt) move();
      // Within the time that the stage waits for it.
      expect(seconds).toBeLessThan(1.2);
      for (let i = 0; i < 90; i++) {
        to.x += 0.03;
        move();
      }
      expect(charge.ray.to.distanceTo(to)).toBeLessThan(0.25);
      charge.beam(null);
      for (let i = 0; i < 150; i++) move();
      expect(charge.busy).toBe(false);
      expect(charge.ray.much).toBeLessThan(0.01);
      expect((who.group.children[0] as Group).position.toArray()).toEqual([2, 0, 0]);
      who.dispose();
    }
});

test.each(characters.map((c) => c.id))(
  "the %s holds the hammer in both hands, and it lands where it should",
  async (id) => {
    const b = await body(id);
    const m = new Motion(b, 1.18);
    b.group.scale.setScalar(1.18);
    b.group.position.set(2, 0, -3);
    const blow: Blow = { at: new Vector3(2, 1.06, -3 + SMITH.far), there: 1, swing: 1, up: 0 };
    const s = new Strike({ body: b, motion: m, tall: 1.18 }, blow, 0.82);
    // The handle never leaves the hands, on the whole way down.
    for (const up of [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1]) {
      blow.up = up;
      for (let i = 0; i < 30; i++) m.update(dt, 0, 0);
      // Along the handle, from the middle of the head.
      const on = (x: number) =>
        new Vector3(x - HEAD[0], 0, 0).multiplyScalar(0.82).applyQuaternion(s.turn).add(s.head);
      for (const [hand, x] of [
        ["RightHandMiddle1", -0.1],
        ["LeftHandMiddle1", -0.32],
      ] as const)
        expect(m.at(hand, new Vector3()).distanceTo(on(x)), `${hand} ${up}`).toBeLessThan(0.1);
      // It comes down from over the head.
      if (up === 1) expect(s.head.y).toBeGreaterThan(1.9);
      else if (!up) {
        const face = new Vector3(0, 0, -0.21 * 0.82).applyQuaternion(s.turn);
        const low = Math.min(s.head.y + face.y, s.head.y - face.y);
        expect(Math.abs(low - blow.at.y)).toBeLessThan(0.02);
        expect(Math.hypot(s.head.x - blow.at.x, s.head.z - blow.at.z)).toBeLessThan(0.02);
      }
    }
    s.dispose();
    expect(m.over).toBeNull();
    b.dispose();
  },
);
