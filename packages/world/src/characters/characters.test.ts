// @vitest-environment node

import { readdirSync, readFileSync, statSync } from "node:fs";
import type {
  Bone,
  BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  SkinnedMesh,
  Vector2,
} from "three";
import { Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { SMITH } from "../forge/site";
import { city } from "../street/looks/city";
import { sketch } from "../street/looks/sketch";
import { type Body, readBody } from "./body";
import { Player, type PowerName, skillOf } from "./character";
import type { Charge } from "./charge";
import { Choice } from "./choice";
import { FINGERS } from "./hands";
import { type Character, characterById, characters } from "./list";
import { Motion } from "./motion";
import { type Aim, Point } from "./point";
import { type Blow, FACE, GRIPS, HEAD, Strike } from "./strike";
import { tricks } from "./tricks";
import { Turns } from "./tricks/turns";

vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));

const file = (id: string) => `packages/world/assets/characters/${id}.glb`;
async function body(id: string, paint = city.people): Promise<Body> {
  const b = readFileSync(file(id));
  return readBody(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, paint, "#8b2cff");
}
const shapes = ["blinkL", "blinkR", "focus", "wide"];
const dt = 1 / 60;
const placed = (b: Body, name: string) => b.joint(name).getWorldPosition(new Vector3());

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

test("the decoder is drawn with a thin line, and her face, hair and clothes are lit by their big forms", async () => {
  const meshes = new Map<string, SkinnedMesh>();
  (await body("decoder")).group.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) meshes.set(o.name, o as SkinnedMesh);
  });
  const cloth = (meshes.get("cloth") as SkinnedMesh).geometry.getAttribute("paint");
  const wide = Array.from({ length: cloth.count }, (_, i) => cloth.getW(i));
  // The drawing has a line of two dots. At its full width hers was three times that, and jagged.
  expect(Math.max(...wide)).toBeLessThan(0.45);
  for (const part of ["skin", "hair", "cloth"]) {
    const { geometry, material } = meshes.get(part) as SkinnedMesh;
    expect((material as ShaderMaterial).defines).toHaveProperty("LIT");
    const [lit, shaped] = [geometry.getAttribute("lit"), geometry.getAttribute("normal")];
    expect(lit.count).toBe(shaped.count);
    expect(lit).not.toBe(shaped);
    // Between round and flat: its shade comes softly, and no hard edge crosses the locks and the folds.
    const soft = (material as ShaderMaterial).uniforms.flat_?.value;
    expect(soft).toBeGreaterThan(0);
    expect(soft).toBeLessThan(0.5);
  }
});

test("no file carries moves that nobody reads: the app makes them (tools/characters/bare.mjs)", () => {
  const world = "packages/world/assets";
  const files = [
    ...characters.map((c) => `characters/${c.id}.glb`),
    "helpers/bot.glb",
    "town/forge/smith.glb",
  ];
  for (const f of files) {
    const b = readFileSync(`${world}/${f}`);
    expect(Object.keys(JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))))).not.toContain(
      "animations",
    );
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
    new Turns<PowerName>(c.power.kind, c.more),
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
    const blow: Blow = { at: new Vector3(2, 0.86, -3 + SMITH.far), there: 1, swing: 1, up: 0, flash: 0 };
    const s = new Strike({ body: b, motion: m, tall: 1.18 }, blow, 0.82);
    // The handle never leaves the hands, on the whole way down.
    for (const up of [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1]) {
      blow.up = up;
      for (let i = 0; i < 30; i++) m.update(dt, 0, 0);
      // Along the handle, from the middle of the head.
      const on = (x: number) =>
        new Vector3(x - HEAD[0], 0, 0).multiplyScalar(0.82).applyQuaternion(s.turn).add(s.head);
      for (const [hand, x] of [
        ["RightHandMiddle1", GRIPS.Right],
        ["LeftHandMiddle1", GRIPS.Left],
      ] as const)
        expect(m.at(hand, new Vector3()).distanceTo(on(x)), `${hand} ${up}`).toBeLessThan(0.1);
      // All the fingers are closed around it.
      for (const side of ["Right", "Left"] as const)
        for (const f of FINGERS) {
          const tip = m.at(`${side}Hand${f}3`, new Vector3());
          const off = tip.sub(s.head).applyQuaternion(s.turn.clone().invert());
          expect(Math.hypot(off.y, off.z), `${side} ${f} ${up}`).toBeLessThan(0.045);
        }
      // It comes down from over the head.
      if (up === 1) expect(s.head.y).toBeGreaterThan(1.8);
      else if (!up) {
        const face = new Vector3(0, 0, -FACE * 0.82).applyQuaternion(s.turn);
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

test.each(characters.map((c) => c.id))(
  "the %s points with one finger at what is high and at a side, standing and running",
  async (id) => {
    const b = await body(id);
    const m = new Motion(b, 1.18);
    b.group.scale.setScalar(1.18);
    b.group.position.set(2, 0, -3);
    const aim: Aim = { at: new Vector3(), much: 1, tip: new Vector3() };
    const p = new Point({ body: b, motion: m, tall: 1.18 }, aim);
    for (const speed of [0, 3])
      for (const [x, y] of [
        [0, 6],
        [0, 15],
        [-7, 12],
        [7, 12],
      ] as const) {
        aim.at.set(2 + x, y, -3 + 13);
        for (let i = 0; i < 40; i++) m.update(dt, speed, 0);
        const shoulder = placed(b, "RightArm");
        const way = aim.at.clone().sub(shoulder).normalize();
        const arm = aim.tip.clone().sub(shoulder).normalize();
        expect((arm.angleTo(way) * 180) / Math.PI, `${x} ${y} ${speed}`).toBeLessThan(14);
        // The finger is straight, and the others are closed.
        const wrist = placed(b, "RightHand");
        expect(aim.tip.distanceTo(wrist)).toBeGreaterThan(0.13);
        expect(placed(b, "RightHandMiddle3").distanceTo(wrist)).toBeLessThan(
          aim.tip.distanceTo(wrist) * 0.85,
        );
        // The arm isn't in the face.
        expect(placed(b, "Head").distanceTo(placed(b, "RightForeArm"))).toBeGreaterThan(0.17);
      }
    p.dispose();
    expect(m.over).toBeNull();
    b.dispose();
  },
);

/** Whatever is seen now in a group, its lines of light included. */
const seen = (g: Object3D) => {
  let n = 0;
  g.traverseVisible((o) => {
    const { count, material, geometry } = o as InstancedMesh;
    if (material && geometry && count !== 0 && o.parent?.visible) n++;
  });
  return n;
};
test("nobody waits for the other powers: they come later, and until then it uses its own", async () => {
  for (const c of characters) {
    expect(c.more?.length).toBeGreaterThan(1);
    const who = await playerOf(c);
    const mine = seen(who.group);
    expect(who.next).toBe(c.power.kind);
    const asked: number[] = [];
    await who.learn({ quiet: async () => void asked.push(1), compile: async () => {} });
    // They are got ready in quiet moments, and nothing of them is seen.
    expect(asked.length).toBeGreaterThan(0);
    expect(seen(who.group)).toBe(mine);
    who.dispose();
    // One who has gone doesn't learn.
    const gone = await playerOf(c);
    const late = gone.learn();
    gone.dispose();
    await late;
    expect(gone.next).toBe(c.power.kind);
  }
}, 30_000);

test("every power has someone, and they take turns: each once in a round, and never twice in a row", () => {
  const all = characters.flatMap((c) => c.more ?? []);
  expect([...all].sort()).toEqual(Object.keys(tricks).sort());
  const more = ["a", "b", "c"];
  for (let round = 0; round < 40; round++) {
    const turns = new Turns<string>("own", more);
    // Until the others have come it uses its own, as often as it takes.
    for (let i = 0; i < round % 3; i++) expect(turns.take(new Set())).toBe("own");
    const here = new Set(turns.coming());
    expect([...here].sort()).toEqual(more);
    const used: string[] = [];
    for (let i = 0; i < 24; i++) {
      const next = turns.next(here);
      used.push(turns.take(here));
      expect(used.at(-1)).toBe(next);
    }
    expect(used.some((x, i) => x === used[i + 1])).toBe(false);
    const first = round % 3 ? 3 : 4;
    expect(new Set(used.slice(0, first)).size).toBe(first);
    expect(new Set(used.slice(first, first + 4)).size).toBe(4);
  }
});

test("the chosen power stays for each one, also next time, and until it has come its own stands in", () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
  const more = ["a", "b", "c"];
  const choice = (id = "one") => new Choice<string>(id, "own", more);
  const one = choice();
  const all = new Set(one.coming());
  expect([...all]).toEqual(more);
  expect(one.next(all)).toBe("own");
  // Where only one can come, nothing does as long as it isn't needed.
  expect(one.coming(1)).toEqual([]);
  one.choose("c");
  expect(one.next(new Set())).toBe("own");
  for (let i = 0; i < 5; i++) expect(one.take(all)).toBe("c");
  expect(one.coming(1)).toEqual(["c"]);
  one.choose("of someone else");
  expect(choice().next(all)).toBe("c");
  expect(choice("two").next(all)).toBe("own");
  // What was kept may be gone in a new version.
  expect(new Choice<string>("one", "own", ["a"]).next(all)).toBe("own");
  vi.stubGlobal("localStorage", undefined);
});
test("nobody has more powers than the arc has room for", () => {
  // OTHERS in packages/ui.
  for (const c of characters) expect(c.more?.length ?? 0).toBeLessThanOrEqual(4);
});

test("whoever goes from place to place sees them all too, although only one more power comes to each place", () => {
  for (let round = 0; round < 40; round++) {
    const turns = new Turns<string>("own", ["a", "b", "c"]);
    const used: string[] = [];
    for (let place = 0; place < 24; place++) used.push(turns.take(new Set(turns.coming(1))));
    expect(used[0]).toBe("own");
    expect(new Set(used.slice(0, 4)).size).toBe(4);
    for (const power of ["own", "a", "b", "c"])
      expect(used.filter((x) => x === power).length).toBeGreaterThanOrEqual(5);
    expect(used.some((x, i) => x === used[i + 1])).toBe(false);
  }
});

test("every power lands in time, as the shape of the thing, and leaves nothing behind", async () => {
  const points: [number, number][] = [
    [-3.2, 0],
    [3.2, 0],
    [3.2, 2.7],
  ];
  const at = new Vector3(6, 3.4, -5.6);
  for (const c of characters)
    for (const calm of [false, true]) {
      const who = await playerOf(c, calm);
      await who.learn();
      const heard: string[] = [];
      who.onSound = (name) => heard.push(name);
      const move = () =>
        who.move(dt, { x: 1, y: 0, z: 1.4, facing: Math.PI, speed: 0, turn: 0 }, { upright: true });
      for (let i = 0; i < 40; i++) move();
      const before = seen(who.group);
      const used = new Set<string>();
      for (let n = 0; n <= (c.more?.length ?? 0); n++) {
        used.add(who.next);
        heard.length = 0;
        let landed = false;
        void who.send({ points, at }).then(() => {
          landed = true;
        });
        let seconds = 0;
        for (; !landed && seconds < 4; seconds += dt) {
          move();
          await Promise.resolve();
        }
        expect(seconds, who.next).toBeLessThan(2.6);
        expect(heard.at(-1)).toBe("hit");
        for (let i = 0; i < 240; i++) move();
        expect((who.group.children[0] as Group).position.toArray()).toEqual([1, 0, 1.4]);
        expect(seen(who.group)).toBe(before);
      }
      expect(used.size).toBe((c.more?.length ?? 0) + 1);
      // Another answer in the middle of one: the first counts as landed, and only the new one goes on.
      let first = false;
      void who.send({ points, at }).then(() => {
        first = true;
      });
      for (let i = 0; i < 20; i++) move();
      void who.touch({ points, at });
      await Promise.resolve();
      expect(first).toBe(true);
      for (let i = 0; i < 300; i++) move();
      expect(seen(who.group)).toBe(before);
      who.dispose();
    }
}, 30_000);

test("every power also finds a sign that faces another way, from any side of it, wherever the camera looks from", async () => {
  const points: [number, number][] = [
    [-0.8, 0],
    [0.8, 0],
    [0.8, 0.5],
    [-0.8, 0.5],
  ];
  const where = new Vector3();
  for (const c of characters) {
    const who = await playerOf(c, false);
    await who.learn();
    const move = () => who.move(dt, { x: 8, y: 0.4, z: -3, facing: 1, speed: 0, turn: 0 }, { upright: true });
    for (let n = 0; n <= 2 * (c.more?.length ?? 0) + 1; n++) {
      const turn = n * 1.3;
      const at = new Vector3(8 + Math.sin(turn) * 9, 3, -3 + Math.cos(turn) * 9);
      const { next } = who;
      let landed = false;
      void who.send({ points, at, turn: turn + (n % 2 ? 0.5 : Math.PI), floor: 0 }, turn + 2.8).then(() => {
        landed = true;
      });
      let seconds = 0;
      for (; !landed && seconds < 4; seconds += dt) {
        move();
        await Promise.resolve();
      }
      expect(seconds, next).toBeLessThan(2.6);
      // It faces the sign, and once the power is over it stands where it stood.
      for (let i = 0; i < 240; i++) move();
      expect(who.sending, next).toBe(false);
      (who.group.children[0] as Group).getWorldPosition(where);
      expect(where.distanceTo(new Vector3(8, 0.4, -3)), next).toBeLessThan(1e-6);
    }
    who.dispose();
  }
}, 30_000);

test("every power also gets to a place on the ground in time, stays while the light pours, and goes", async () => {
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
  for (const c of characters)
    for (const calm of [false, true]) {
      const who = await playerOf(c, calm);
      const charge = who.charge();
      await who.learn();
      const move = () => who.move(dt, { x: 2, y: 0, z: 0, facing: 3, speed: 0, turn: 0 }, { upright: true });
      for (let i = 0; i < 40; i++) move();
      const before = seen(who.group);
      for (let n = 0; n <= (c.more?.length ?? 0); n++) {
        const to = new Vector3(-1.5, 0.05, -4);
        charge.set(true);
        for (let i = 0; i < 30; i++) move();
        charge.beam(to, n % 2 === 1);
        let seconds = 0;
        for (; !charge.there && seconds < 2; seconds += dt) move();
        expect(seconds).toBeLessThan(1.2);
        for (let i = 0; i < 90; i++) {
          to.x += 0.03;
          move();
          expect(charge.there).toBe(true);
        }
        charge.beam(null);
        for (let i = 0; i < 200; i++) move();
        expect(charge.busy).toBe(false);
        expect(seen(who.group)).toBe(before);
      }
      // What has to be exact is the ray, and that isn't a turn.
      const { next } = who;
      charge.beam(new Vector3(0, 0, -4), false, true);
      for (let i = 0; i < 60; i++) move();
      expect(charge.ray.there).toBe(true);
      expect(who.next).toBe(next);
      who.dispose();
    }
}, 30_000);

test("whoever stands or walks lets the shoulders and the arms hang, and is ready again for a power", async () => {
  for (const { id } of characters) {
    const b = await body(id);
    const m = new Motion(b);
    const look = (speed: number) => {
      let [slope, bend, n] = [0, 0, 0];
      for (let i = 0; i < 240; i++) {
        m.update(dt, speed, 0);
        if (i < 60) continue;
        b.group.updateMatrixWorld(true);
        for (const s of ["Left", "Right"]) {
          const [neck, arm, elbow, hand] = ["Shoulder", "Arm", "ForeArm", "Hand"].map((j) =>
            placed(b, s + j),
          ) as [Vector3, Vector3, Vector3, Vector3];
          slope += (neck.y - arm.y) / neck.distanceTo(arm);
          bend += elbow.clone().sub(arm).angleTo(hand.clone().sub(elbow));
          n++;
        }
      }
      return { slope: slope / n, bend: bend / n };
    };
    const [stands, walks] = [look(0), look(1.6)];
    m.over = { pose() {}, hold() {} };
    const ready = look(0);
    expect(stands.slope, id).toBeGreaterThan(ready.slope + 0.1);
    expect(stands.bend, id).toBeLessThan(ready.bend - 0.1);
    expect(walks.slope, id).toBeGreaterThan(ready.slope + 0.05);
    // In a hand that hangs the fingers are side by side, and not spread like a claw.
    m.over = null;
    look(0);
    for (const s of ["Left", "Right"]) {
      const way = (f: string) => placed(b, `${s}Hand${f}2`).sub(placed(b, `${s}Hand${f}1`));
      expect(way("Index").angleTo(way("Pinky")), id).toBeLessThan(0.3);
    }
    b.dispose();
  }
});

test("glasses are clear, so the eyes behind them are seen", async () => {
  const b = await body("decoder");
  const lenses: ShaderMaterial[] = [];
  b.group.traverse((o) => {
    if (o.name.startsWith("lens")) lenses.push((o as Mesh).material as ShaderMaterial);
  });
  expect(lenses.length).toBeGreaterThan(0);
  for (const m of lenses) expect(m.transparent && !m.depthWrite).toBe(true);
  b.dispose();
});

test("the decoder stands the way she was drawn, and only while she stands", async () => {
  const b = await body("decoder");
  const plain = await body("decoder");
  const stance = characterById("decoder").stance;
  const m = new Motion(b, 1, stance);
  const other = new Motion(plain, 1, { ...stance, stand: {} });
  const go = (speed: number) => {
    for (let i = 0; i < 360; i++) for (const x of [m, other]) x.update(dt, speed, 0);
    for (const x of [b, plain]) x.group.updateMatrixWorld(true);
  };
  const knee = () => b.joint("LeftLeg").quaternion.angleTo(b.joint("RightLeg").quaternion);
  // Her weight is on the right leg: that hip is the higher one, the left knee is bent and that foot is a little behind.
  go(0);
  expect(placed(b, "RightUpLeg").y - placed(b, "LeftUpLeg").y).toBeGreaterThan(0.008);
  expect(knee()).toBeGreaterThan(0.15);
  expect(placed(b, "LeftFoot").z).toBeLessThan(placed(b, "RightFoot").z - 0.03);
  // Running, not one joint knows about it.
  go(4.75);
  for (const joint of Object.keys(stance?.stand ?? {}))
    expect(b.joint(joint).quaternion.angleTo(plain.joint(joint).quaternion)).toBeLessThan(0.01);
  b.dispose();
  plain.dispose();
});

test("the decoder's sleeves make the roundness of her shoulders by themselves", async () => {
  const b = await body("decoder");
  b.group.updateMatrixWorld(true);
  const cloth = b.group.getObjectByName("cloth") as SkinnedMesh;
  const at = cloth.geometry.getAttribute("position");
  const order = cloth.geometry.getIndex() as BufferAttribute;
  const p = new Vector3();
  const spot = (i: number) => cloth.applyBoneTransform(i, p.fromBufferAttribute(at, i));
  for (const [name, side] of [
    ["LeftArm", 1],
    ["RightArm", -1],
  ] as const) {
    const joint = placed(b, name);
    // The cloth itself at the height of the joint, also between two of its points.
    let out = 0;
    for (let i = 0; i < order.count; i++) {
      const from = spot(order.getX(i)).clone();
      const to = spot(order.getX(i % 3 === 2 ? i - 2 : i + 1));
      if (from.y > joint.y === to.y > joint.y) continue;
      const x = from.x + ((to.x - from.x) * (joint.y - from.y)) / (to.y - from.y);
      out = Math.max(out, side * (x - joint.x));
    }
    // As far as in the drawing, laid over her (docs/characters-3d.md).
    expect(out).toBeGreaterThan(0.035);
  }
  b.dispose();
});
