// @vitest-environment node
import { readFileSync, statSync } from "node:fs";
import { type Mesh, type Object3D, Vector3 } from "three";
import { expect, test, vi } from "vitest";
import { type Body, readBody } from "../characters/body";
import { Player, skillOf } from "../characters/character";
import type { WatchCharge } from "../characters/charges/watch";
import { characterById } from "../characters/list";
import { Motion } from "../characters/motion";
import { PlayDrums } from "../characters/play/drummer";
import { quiet } from "../characters/play/music";
import { PlayStrung } from "../characters/play/strung";
import {
  amp,
  drums,
  hexagon,
  keyboard,
  Lacquer,
  lightning,
  microphone,
  speakers,
  star,
  TIP,
} from "../instruments";
import { type Clip, feel } from "../music";
import { pack } from "../music/clip";
import { city } from "../street/looks/city";
import { sketch } from "../street/looks/sketch";
import { Band, LAST, MEMBERS, type Member, SECONDS, song } from ".";

vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }));
vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });

const file = (id: Member) => `packages/world/assets/characters/${id}.glb`;
async function body(id: Member, paint = city.people): Promise<Body> {
  const b = readFileSync(file(id));
  return readBody(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, paint, "#8b2cff");
}
const drawn = (o: Object3D) => {
  let n = 0;
  o.traverse((x) => {
    n += ((x as Mesh).geometry?.index?.count ?? 0) / 3;
  });
  return n;
};
const dt = 1 / 60;

test("the five play a show of five seconds together, in every look, light enough for a phone", async () => {
  expect(SECONDS).toBe(5);
  expect(MEMBERS.reduce((sum, id) => sum + statSync(file(id)).size, 0)).toBeLessThan(2_200_000);
  for (const paint of [city.people, sketch.people]) {
    const bodies = Object.fromEntries(
      await Promise.all(MEMBERS.map(async (id) => [id, await body(id, paint)] as const)),
    );
    const band = new Band(bodies, new Lacquer(paint), () => false);
    // With their lines and shadows, and with everything they play.
    expect(drawn(band.group)).toBeLessThan(330_000);
    let over = false;
    void band.start().then(() => {
      over = true;
    });
    let seconds = 0;
    for (; !over && seconds < 9; seconds += dt) {
      band.move(dt);
      await Promise.resolve();
      expect(band.pulse).toBeLessThanOrEqual(1);
    }
    expect(seconds).toBeGreaterThan(SECONDS);
    expect(seconds).toBeLessThan(SECONDS + 0.5);
    expect(band.beat).toBe(-1);
    band.dispose();
  }
});

test("with a clip the music leads them: a loud hit brings them off the ground, and they stop when it is over", async () => {
  const bodies = { runner: await body("runner"), builder: await body("builder") };
  const band = new Band(bodies, new Lacquer(city.people), () => false);
  const beats = Array.from({ length: 21 }, (_, i) => i / 2);
  const all = pack(Array.from({ length: 200 }, (_, i) => (i > 80 && i < 140 ? 1 : 0.2)));
  const clip: Clip = {
    id: "test",
    credit: { title: "Test", by: "Us", license: "CC0 1.0", source: "https://example.com" },
    seconds: 10,
    loud: all,
    low: all,
    beats,
    hits: [[4, 1]],
  };
  let t = -0.3;
  const playing = {
    clip,
    get time() {
      return t;
    },
    get felt() {
      return feel(clip, t);
    },
    get over() {
      return t >= clip.seconds;
    },
    leave() {},
    stop() {},
  };
  const hips = () => bodies.runner.joint("Hips").getWorldPosition(new Vector3()).y;
  let over = false;
  void band.start(playing).then(() => {
    over = true;
  });
  const [high, low, quiet, loud]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (; t < 10.1; t += dt) {
    band.move(dt);
    band.group.updateMatrixWorld(true);
    if (t > 3.6 && t < 4) high.push(hips());
    if (t > 1.5 && t < 3) quiet.push(band.pulse);
    if (t > 1.5 && t < 3) low.push(hips());
    if (t > 5 && t < 6.5) loud.push(band.pulse);
    await Promise.resolve();
  }
  expect(Math.max(...high) - Math.max(...low)).toBeGreaterThan(0.12);
  expect(Math.max(...loud)).toBeGreaterThan(2 * Math.max(...quiet));
  expect(over).toBe(true);
  expect(band.beat).toBe(-1);
  band.dispose();
});

test("each instrument is light", () => {
  const l = new Lacquer(city.people);
  for (const [make, most] of [
    [lightning, 12_000],
    [hexagon, 12_000],
    [star, 12_000],
    [keyboard, 9_000],
    [drums, 34_000],
    [amp, 6_000],
    [speakers, 9_000],
    [microphone, 3_000],
  ] as const) {
    const it = make(l);
    const n = drawn("group" in it ? it.group : it);
    expect(n, make.name).toBeGreaterThan(200);
    expect(n, make.name).toBeLessThan(most);
  }
});

test("the fingers are on the strings, all along the show", async () => {
  const l = new Lacquer(city.people);
  for (const [id, make, riff] of [
    ["decoder", lightning, song.guitar],
    ["runner", hexagon, song.rhythm],
    ["surfer", star, song.bass],
  ] as const) {
    const b = await body(id);
    const motion = new Motion(b);
    const music = { ...quiet(), much: 1 };
    const it = make(l);
    new PlayStrung(
      { body: b, motion, tall: 1 },
      it,
      { at: [-0.05, 0.84, 0.2], turn: [24, 13, 7], strap: city.people.sun as never },
      riff,
      music,
      l,
    );
    for (let beat = 0; beat < LAST; beat += 0.05) {
      music.beat = beat;
      motion.update(0.05 / 2.4, 0, 0);
      for (const f of ["Index", "Middle", "Ring"]) {
        const at = it.group.worldToLocal(b.joint(`LeftHand${f}3`).getWorldPosition(new Vector3()));
        // The last joint is over the neck, less than the length of a fingertip away from the strings.
        expect(Math.abs(at.y)).toBeLessThan(0.045);
        expect(at.z - it.over).toBeGreaterThan(0);
        expect(at.z - it.over).toBeLessThan(0.04);
      }
    }
    b.dispose();
  }
});

test("every stick is on its drum when the song says so", async () => {
  const b = await body("builder");
  const motion = new Motion(b);
  const music = { ...quiet(), much: 1 };
  const l = new Lacquer(city.people);
  const it = drums(l);
  const play = new PlayDrums({ body: b, motion, tall: 1 }, it, song.drums, music, l);
  for (const s of song.drums) {
    if (s.by === "foot") continue;
    music.beat = s.beat;
    motion.update(dt, 0, 0);
    const stick = play.group.children[s.by === "Left" ? 1 : 2] as Object3D;
    const tip = play.group.localToWorld(
      new Vector3(0, 0, TIP).applyQuaternion(stick.quaternion).add(stick.position),
    );
    const spot = it.group.localToWorld(it.spots[s.what as keyof typeof it.spots].at.clone());
    expect(tip.distanceTo(spot)).toBeLessThan(0.03);
    // And the hand is really where the stick is.
    const fist = b.joint(`${s.by}HandMiddle1`).getWorldPosition(new Vector3());
    expect(fist.distanceTo(play.group.localToWorld(stick.position.clone()))).toBeLessThan(0.09);
  }
});

test("the watch is seen while it is set, with the fingers on its ring, and the ray reaches a place that moves", async () => {
  const id = characterById("decoder");
  const b = await body("decoder");
  const who = new Player(b, id.power, await skillOf(id.power.kind), city.people, () => false);
  const charge = who.charge() as WatchCharge;
  const move = () => who.move(dt, { x: 0, y: 0, z: 0, facing: 0, speed: 0, turn: 0 }, { upright: false });
  charge.set(true);
  for (let i = 0; i < 90; i++) {
    charge.amount(i / 5, i / 90, String(i));
    move();
    if (i < 40) continue;
    const { at, out } = charge.watch;
    // The glass looks at whoever plays.
    expect(out.z).toBeGreaterThan(0.6);
    for (const f of ["Index3", "Middle3"]) {
      const finger = b.joint(`LeftHand${f}`).getWorldPosition(new Vector3());
      expect(finger.distanceTo(at)).toBeLessThan(0.075);
      // On the side of the ring, never in front of the glass.
      expect(finger.distanceTo(at)).toBeGreaterThan(0.025);
    }
  }
  const to = new Vector3(0.5, 0.2, 5);
  charge.beam(to);
  for (let i = 0; i < 120; i++) {
    to.x += 0.005;
    move();
  }
  expect(charge.there).toBe(true);
  expect(charge.ray.to.distanceTo(to)).toBeLessThan(0.05);
  charge.beam(null);
  for (let i = 0; i < 90; i++) move();
  expect(charge.busy).toBe(false);
  who.dispose();
});
