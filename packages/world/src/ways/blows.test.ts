// @vitest-environment node

import { readFileSync } from "node:fs";
import { type Group, type Mesh, type Object3D, ShaderMaterial, Texture, Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { readBody } from "../characters/body";
import { Player, skillOf } from "../characters/character";
import { type Character, characters } from "../characters/list";
import { city } from "../street/looks/city";
import type { PlaceScene } from "../town/scene";
import { picturesOf, type Ready, readyWays, Ways } from ".";
import { FACE, LONG } from "./hammer";

vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));
vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });

const DT = 1 / 30;
const bodyOf = (file: string, c: Character, cut = false) => {
  const b = readFileSync(`packages/world/assets/${file}.glb`);
  const bytes = b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
  return readBody(bytes, city.people, c.power.color, cut);
};
const scene = {
  painted: () =>
    new ShaderMaterial({ uniforms: { low: { value: 0 } }, fragmentShader: "varying vec3 vP;void main(){}" }),
  wet: {},
  flat: [],
} as unknown as PlaceScene;
const window = readyWays("square").find((w) => w.to === "fractions") as Ready;

/** Someone in front of the window, who may have sent its power to a sign on the way, from where the camera looked. */
async function visit(c: Character, side: number) {
  const who = new Player(
    await bodyOf(`characters/${c.id}`, c),
    c.power,
    await skillOf(c.power.kind),
    city.people,
    () => false,
    c.power.helper ? await bodyOf("helpers/bot", c, true) : undefined,
  );
  const ways = new Ways({
    scene,
    ways: [window],
    pictures: Object.fromEntries(picturesOf([window]).map((k) => [k, new Texture()])),
    calm: false,
    share: () => 1,
    over: (make) => who.over(make),
  });
  const [s, k] = [Math.sin(window.turn), Math.cos(window.turn)];
  const [x, z] = window.kind.stand;
  const at = { x: window.x + z * s + x * k, z: window.z + z * k - x * s, turn: window.turn + Math.PI };
  const move = () =>
    who.move(DT, { x: at.x, y: 0, z: at.z, facing: at.turn, speed: 0, turn: 0 }, { upright: true });
  move();
  if (side) {
    const points: [number, number][] = [
      [-1, 0],
      [1, 0],
      [1, 1],
    ];
    void who.send({ points, at: new Vector3(at.x + 1, 4, at.z + 3) }, side);
    for (let i = 0; i < 200; i++) move();
    expect(who.sending).toBe(false);
  }
  const found = (ok: (o: Object3D) => boolean) => {
    let out: Object3D | undefined;
    ways.group.traverse((o) => {
      if (ok(o)) out = o;
    });
    return out as Mesh;
  };
  const hammer = found((o) => o.name === "hammer");
  const glass = found((o) => "cracked" in (((o as Mesh).material as ShaderMaterial)?.uniforms ?? {}));
  const { gone } = (glass.material as ShaderMaterial).uniforms as { gone: { value: number[] } };
  // As in the town: first the player, and then what it stands at.
  const step = () => {
    move();
    who.group.updateMatrixWorld(true);
    const lead = ways.step(DT, { x: at.x, z: at.z, turn: at.turn, much: 0, free: true }, 1000);
    if (lead) {
      const far = Math.hypot(lead.x - at.x, lead.z - at.z);
      const much = Math.min(1, (1.7 * DT) / (far || 1));
      at.x += (lead.x - at.x) * much;
      at.z += (lead.z - at.z) * much;
      at.turn = lead.turn;
    }
  };
  // What is struck, in the world.
  const touch = window.kind.hole[0];
  const point = new Vector3(0.055 * s, touch, 0.055 * k).add(new Vector3(window.x, 0, window.z));
  return { who, ways, step, hammer, point, broken: () => gone.value.filter((g) => g > 0).length };
}
/** Where a joint of somebody is in the world, as it is drawn. */
const joint = (of: Object3D, name: string) =>
  (of.getObjectByName(name) as Object3D).getWorldPosition(new Vector3());

const list = characters.flatMap((c) => [0, 1.3, -2].map((side) => [c.id, side, c] as const));
test.each(list)("the %s breaks the window by what touches it, with the camera at %s", async (_, side, c) => {
  const { who, ways, step, hammer, point, broken } = await visit(c, side);
  const bot = c.power.helper ? (who.group.children[1]?.children.at(-1) as Group) : null;
  const robot = who.group.children[1]?.children.find((o) => o.getObjectByName("RightHand"));
  expect(!!robot).toBe(!!bot);
  const home = hammer.position.clone();
  const near: number[] = [];
  let held = 0;
  let seconds = 0;
  // Nobody breaks anything that they weren't asked to.
  for (let i = 0; i < 60; i++) step();
  expect(broken()).toBe(0);
  ways.open(window.to);
  for (; broken() < 8 && seconds < 12; seconds += DT) {
    const before = broken();
    step();
    if (robot) {
      const fists = ["Left", "Right"].map((s) => joint(robot, `${s}HandMiddle1`).distanceTo(point));
      near.push(Math.min(...fists));
      // The hammer isn't his: it stays where it hangs.
      expect(hammer.position.distanceTo(home)).toBeLessThan(1e-6);
    } else {
      hammer.updateWorldMatrix(true, false);
      near.push(hammer.localToWorld(new Vector3(0, LONG, FACE)).distanceTo(point));
      if (before > 0 && hammer.scale.x === 1) {
        const hand = joint(who.group, "RightHandMiddle1");
        held = Math.max(held, hammer.getWorldPosition(new Vector3()).distanceTo(hand));
      }
    }
    // A part only falls right after something touched the glass.
    if (broken() > before) expect(Math.min(...near.slice(-7))).toBeLessThan(robot ? 0.06 : 0.05);
  }
  expect(broken()).toBe(8);
  // No longer than somebody with a hammer needs.
  expect(seconds).toBeLessThan(robot ? 5 : 6.5);
  expect(held).toBeLessThan(0.09);
  for (let i = 0; i < 60; i++) step();
  if (robot) expect(robot.visible).toBe(false);
  // It is open now, and waits for one more step.
  expect(ways.tool(window.to)).toBeUndefined();
  expect(ways.going).toBeNull();
  who.dispose();
});

test("whoever is in a hurry sees one blow of the robot, and it takes everything", async () => {
  const c = characters.find((c) => c.power.helper) as Character;
  const { who, ways, step, broken } = await visit(c, 0);
  ways.enter(window.to);
  step();
  ways.enter(window.to);
  const robot = who.group.children[1]?.children.find((o) => o.getObjectByName("RightHand")) as Object3D;
  let seconds = 0;
  let seen = false;
  for (; broken() < 8 && seconds < 5; seconds += DT) {
    step();
    seen ||= robot.visible;
  }
  expect(seen).toBe(true);
  expect(seconds).toBeLessThan(1.6);
  who.dispose();
});
