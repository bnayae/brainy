import { existsSync } from "node:fs";
import { BoxGeometry, PerspectiveCamera, ShaderMaterial, Texture } from "three";
import { describe, expect, test } from "vitest";
import type { Doer, Doing } from "../characters/strike";
import { farFrom, REACH } from "../town/crossings";
import type { PlaceScene } from "../town/scene";
import { crossingOf, picturesOf, type Ready, readyWays, viewOf, Ways } from ".";
import { Kit } from "./kit";
import { arrivals, sheet } from "./pictures";
import { spots } from "./spots";

const DT = 1 / 30;
const path = (url: string) =>
  new URL(url, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
/** What the place gives its ways: how things are painted there. */
const scene = {
  painted: () =>
    new ShaderMaterial({
      uniforms: { low: { value: 0 } },
      fragmentShader: "varying vec3 vP;void main(){}",
    }),
  wet: {},
  flat: [],
} as unknown as PlaceScene;
/** Someone at a way through, seen from it. */
function visit(w: Ready, share = 1, calm = false) {
  let doing: ((o: Doer) => Doing) | null = null;
  const o = { share };
  const ways = new Ways({
    scene,
    ways: [w],
    pictures: Object.fromEntries(picturesOf([w]).map((k) => [k, new Texture()])),
    calm,
    share: () => o.share,
    over: (make) => {
      doing = make;
    },
  });
  // A secret one is tried as if somebody had worked out what is asked there.
  ways.door(w.to)?.unlock();
  ways.unlock(w.to);
  const [s, c] = [Math.sin(w.turn), Math.cos(w.turn)];
  const from = (x: number, z: number) => [w.x + z * s + x * c, w.z + z * c - x * s] as const;
  const at = { x: 0, z: 0 };
  [at.x, at.z] = from(...w.kind.stand);
  /** For some seconds, with the stick or without it. She goes where she is led, as in the town. */
  const wait = (seconds: number, much = 0) => {
    for (let t = 0; t < seconds; t += DT) {
      const lead = ways.step(DT, { ...at, turn: w.turn + Math.PI, much, free: true }, 1000);
      if (!lead) continue;
      const far = Math.hypot(lead.x - at.x, lead.z - at.z);
      const k = ways.going ? 1 : Math.min(1, (1.7 * DT) / (far || 1));
      at.x += (lead.x - at.x) * k;
      at.z += (lead.z - at.z) * k;
    }
  };
  return { ways, wait, at, o, from, acts: () => doing !== null };
}

const all = Object.keys(spots).flatMap((id) => readyWays(id));
const awake = all.filter((w) => !w.sleeps);

test("everything that they are painted with is there, and what one sees through them too", () => {
  expect(existsSync(path(sheet.url))).toBe(true);
  for (const name of picturesOf(all)) expect(sheet.boxes[name], name).toHaveLength(4);
  for (const { to } of awake) {
    expect(existsSync(path(viewOf(to) ?? "none")), to).toBe(true);
    expect(arrivals[to]?.seen.back, to).toBeGreaterThan(3);
  }
});

describe.each(awake.map((w) => [w.to, w] as const))("the way to %s", (_, w) => {
  test("opens for whoever waits there, and then waits for one more step", () => {
    const { ways, wait } = visit(w);
    wait(2);
    const tool = ways.tool(w.to);
    // What opens a secret is asked beside it, and here somebody has found it out.
    expect(!!tool).toBe(!!w.kind.tool && !w.locked);
    if (tool) {
      expect(tool.name).toMatch(/[א-ת]/);
      ways.open(w.to);
    }
    wait(25);
    expect(ways.tool(w.to)).toBeUndefined();
    expect(ways.at()).toBe(w.to);
    expect(ways.going).toBeNull();
    // Whoever turns round to walk away faces it for a moment, and isn't taken in by that.
    wait(0.15, 1);
    expect(ways.going).toBeNull();
    wait(0.25, 1);
    expect(ways.going).toBe(w.to);
    wait((w.kind.pace?.long ?? 2.1) + 0.4);
    expect(ways.done).toBe(true);
  });
  test("wakes and opens from every side of it, and only for whoever is close", () => {
    const c = crossingOf(w);
    const reach = c.reach ?? REACH;
    for (let a = 0; a < 8; a++) {
      const turn = (a / 4) * Math.PI;
      const { ways, wait, at } = visit(w);
      // As far from its edge as it is open, and a little less.
      let far = 0;
      const put = (out: number) => {
        far = 0;
        do {
          far += 0.05;
          [at.x, at.z] = [c.x + Math.sin(turn) * far, c.z + Math.cos(turn) * far];
        } while (farFrom(c, at.x, at.z) < out);
      };
      put(reach - 0.3);
      wait(12, 0.2);
      const light = ways.light?.much ?? 0;
      expect(light, `${w.to} from ${a}`).toBeGreaterThan(w.kind.tool ? 0.2 : 1);
      // Who walks on leaves it behind, and it holds nobody.
      expect(ways.going).toBeNull();
      put(reach + 2.5);
      wait(4, 1);
      if (!w.kind.reach) expect(ways.light?.much ?? 0, `${w.to} after ${a}`).toBeLessThan(0.3);
    }
  });
  test("is left alone while the button means another one", () => {
    const { ways, at } = visit(w);
    for (let t = 0; t < 2; t += DT)
      expect(ways.step(DT, { ...at, turn: 0, much: 0, free: true, means: "other" }, 1000)).toBeNull();
    expect(ways.at()).toBeNull();
  });
  test("goes no further than the street behind it has come", () => {
    const { ways, wait, o } = visit(w, 0.4);
    ways.enter(w.to);
    wait(30, 1);
    expect(ways.going).toBeNull();
    o.share = 1;
    ways.enter(w.to);
    wait(25);
    expect(ways.going).toBe(w.to);
  });
  test("takes in whoever was sent there, and is quick for whoever is in a hurry", () => {
    const seconds = (hurry: boolean) => {
      const { ways, wait } = visit(w);
      wait(0.1);
      ways.enter(w.to);
      if (hurry) ways.enter(w.to);
      let t = 0;
      for (; !ways.going && t < 30; t += 0.1) wait(0.1);
      return t;
    };
    const [slow, quick] = [seconds(false), seconds(true)];
    expect(slow).toBeLessThan(14);
    expect(quick).toBeLessThan(4.5);
    expect(quick).toBeLessThan(slow);
  });
  test("lets go of whoever walks away, and is as it was", () => {
    const { ways, wait, at, from, acts } = visit(w);
    wait(4);
    [at.x, at.z] = from(0, 9);
    wait(3, 1);
    expect(ways.at()).toBeNull();
    expect(acts()).toBe(false);
    expect(ways.step(DT, { ...at, turn: 0, much: 1, free: true }, 1000)).toBeNull();
    [at.x, at.z] = from(...w.kind.stand);
    wait(0.5, 1);
    expect(ways.going).toBeNull();
  });
  test("the camera ends where the new street is seen from", () => {
    for (const aspect of [0.46, 1.6, 2.17]) {
      const { ways, wait } = visit(w, 1, true);
      ways.enter(w.to);
      wait(6);
      expect(ways.done).toBe(true);
      const eye = new PerspectiveCamera(aspect < 1 ? 66 : 50, aspect);
      ways.camera(eye);
      // Where one arrives: behind the way, or where the boat is by then.
      const [a, , b, aside] = w.kind.ends ?? [0, 0, 0, 0];
      const [s, c] = [Math.sin(w.turn), Math.cos(w.turn)];
      const x = eye.position.x - (w.x + b * s + a * c);
      const z = eye.position.z - (w.z + b * c - a * s);
      const ahead = x * Math.sin(w.turn + aside) + z * Math.cos(w.turn + aside);
      // Where the camera of the new street stands: something behind it may bring it a little closer.
      const back = arrivals[w.to]?.seen.back ?? 0;
      expect(Math.abs(back - 5.9)).toBeLessThan(0.1);
      expect(ahead).toBeCloseTo((aspect < 1 ? back : back * 0.8) - w.kind.beyond, 1);
      expect(eye.fov).toBeCloseTo(aspect < 1 ? 66 : 50, 3);
    }
  });
});
test("a solid thing is drawn in one go, whatever it is painted with, and its ink too", () => {
  const box = () => new BoxGeometry(1, 1, 1);
  const map = new Texture();
  const lights = { value: 1 };
  const it = new Kit(scene, {})
    .solid()
    .add(box(), { tint: "#ff0000", metal: 1 })
    .add(box(), { map, size: [2, 3] }, [2])
    .add(box(), { glow: "#ffffff", glows: lights }, [4], 0)
    .add(box(), null, [6])
    .build();
  const tone = it.geometry.getAttribute("tone");
  const kinds = new Set(Array.from({ length: tone.count }, (_, i) => tone.getW(i)));
  // Ink, what is painted like everything else, and the one that has light of its own.
  expect([...kinds].sort()).toEqual([-1, 0, 1]);
  expect((it.material as ShaderMaterial).uniforms.skin0?.value).toBe(map);
  expect((it.material as ShaderMaterial).uniforms.glows0).toBe(lights);
});
test("a secret way is only a thing in the street, until somebody opens it, and then closes again", () => {
  const secret = all.filter((w) => w.locked);
  expect(secret.length).toBeGreaterThan(0);
  for (const w of secret) {
    const { ways, wait, at, from } = visit(w);
    const door = ways.door(w.to);
    door?.lock();
    ways.enter(w.to);
    wait(8, 1);
    expect(ways.at()).toBeNull();
    expect(ways.light).toBeNull();
    expect(door?.open).toBe(0);
    expect(door?.beside).toBe(true);
    expect(ways.tool(w.to)?.name).toMatch(/[א-ת]/);
    door?.unlock();
    expect(ways.tool(w.to)).toBeUndefined();
    wait(8);
    expect(ways.at()).toBe(w.to);
    expect(door?.open).toBeGreaterThan(0.99);
    // Nobody is pulled in. Whoever walks away leaves it shut.
    [at.x, at.z] = from(0, 9);
    door?.lock();
    wait(3, 1);
    expect(door?.beside).toBe(false);
    expect(door?.open).toBe(0);
    [at.x, at.z] = from(...w.kind.stand);
    wait(8, 1);
    expect(ways.going).toBeNull();
  }
  // All the others need nobody to open them.
  const free = all.find((w) => !w.locked) as Ready;
  expect(visit(free).ways.door(free.to)).toBeNull();
});
test("a way that leads nowhere yet stays asleep", () => {
  expect(readyWays("square", ["times"]).find((w) => w.to === "times")?.sleeps).toBe(true);
  for (const w of all.filter((w) => w.sleeps)) {
    const { ways, wait } = visit(w);
    wait(8);
    expect(ways.at()).toBeNull();
    expect(ways.has(w.to)).toBe(false);
  }
});
