import { readFile } from "node:fs/promises";
import * as T from "three";
import { describe, expect, test, vi } from "vitest";
import { readPlace } from "../../data";
import { placeById } from "../../places";
import { stand } from "../../walk";
import type { Task } from "../data";
import { formOf, goals } from "./goals";
import { ring } from "./ice";
import { Joins } from "./index";
import { chain } from "./proteins";

/** Somebody walks from place to place, and presses. `up`: the picture is upright. */
const play = (up: boolean, calm = false) => {
  let task: Task | null = null;
  const heard: string[] = [];
  const joins = new Joins({
    behind: new T.Texture(),
    light: true,
    onTask: (t) => {
      task = t;
    },
    onSound: (name) => heard.push(name),
  });
  const cam = new T.PerspectiveCamera(60, up ? 0.46 : 2.16, 0.25, 900);
  const at = new T.Vector3(0, 0, 40);
  const wait = (seconds: number) => {
    let out = joins.step(0, at, cam, calm);
    for (let i = 0; i < Math.round(seconds * 30); i++) out = joins.step(1 / 30, at, cam, calm);
    return out;
  };
  return {
    joins,
    cam,
    heard,
    wait,
    go: (x: number, z: number, seconds = 1.5) => {
      at.set(x, 0, z);
      return wait(seconds);
    },
    get task() {
      return task as Task | null;
    },
  };
};
const H = { up: [-3.72, -23.625], wide: [-5.58, -23.625] } as const;
const O = [-1.86, -23.625] as const;
const C = { up: [0, -23.625], wide: [1.86, -23.625] } as const;

describe("building a molecule", () => {
  test("every atom of a goal finds as many hands as it holds with", () => {
    const hands = { H: 1, O: 2, C: 4 };
    for (const { middle, parts, id } of goals) {
      expect(
        parts.reduce((sum, p) => sum + p.hands, 0),
        id,
      ).toBe(hands[middle]);
      for (const p of parts) expect(p.hands, id).toBe(hands[p.atom]);
      const free = formOf(
        goals.find((g) => g.id === id) ?? goals[0],
        parts.map(() => false),
      );
      expect(free.atoms.filter(([k]) => k === "hand").length, id).toBe(hands[middle]);
    }
  });
  test("in water the hydrogens stand 104.5 degrees apart", () => {
    const [a, b] = goals[0].parts.map((p) => new T.Vector3().fromArray(p.at));
    expect(((a?.angleTo(b ?? a) ?? 0) * 180) / Math.PI).toBeCloseTo(104.5, 5);
  });
  for (const up of [true, false])
    test(`it is asked at once, and two hydrogens make water, ${up ? "upright" : "on its side"}`, () => {
      const p = play(up);
      const side = up ? "up" : "wide";
      p.go(-1.7, -20, 0.1);
      expect(p.task).toMatchObject({ name: "להרכיב מים", ready: false });
      // Nothing is sent from outside a stone.
      p.joins.act();
      p.wait(1.5);
      expect(p.heard).toEqual([]);
      p.go(H[side][0], H[side][1]);
      expect(p.task?.ready).toBe(true);
      p.joins.act();
      p.wait(1.4);
      expect(p.task?.name).toBe("נשארה יד אחת פנויה");
      p.joins.act();
      p.wait(1.4);
      expect(p.task?.name).toBe("H₂O");
      expect(p.heard).toEqual(["throw", "place", "throw", "right"]);
      expect(p.joins.made()[0]?.name).toBe("water");
      // A third one finds no hand, and nothing breaks.
      p.joins.act();
      p.wait(2.4);
      expect(p.task?.name).toBe("אין יד פנויה");
      p.wait(4);
      // Once one walks off the stone the next molecule comes.
      p.go(-1.7, -20, 5);
      expect(p.task?.name).toBe("להרכיב פחמן דו-חמצני");
      p.go(...O);
      for (let i = 0; i < 2; i++) {
        p.joins.act();
        p.wait(1.4);
      }
      expect(p.task?.name).toBe("CO₂");
    });
  test("an atom that isn't missing goes back, and what is missing is said", () => {
    const p = play(true);
    p.go(...C.up);
    p.joins.act();
    p.wait(2.4);
    expect(p.task).toMatchObject({ name: "כאן חסר מימן", asks: { missed: true } });
    p.wait(4);
    expect(p.task?.name).toBe("להרכיב מים");
  });
  test("one can leave in the middle, and the camera comes back", () => {
    const p = play(true);
    p.go(...H.up);
    p.joins.act();
    p.wait(0.3);
    p.go(0, 10, 1.2);
    expect(p.task).toBeNull();
    expect(p.joins.on).toBe(false);
    expect(p.joins.look).toBe(0);
  });
});

describe("ice", () => {
  test("the ring is a slice of true ice", () => {
    const at = ring.map((r) => new T.Vector3(...r.at));
    at.forEach((p, i) => {
      const [a, b] = [at[(i + 1) % 6] ?? p, at[(i + 5) % 6] ?? p];
      // 2.76 ångström from oxygen to oxygen, in bonds of 0.957.
      expect(p.distanceTo(a) * 0.957).toBeCloseTo(2.76, 6);
      const angle = (q: T.Vector3, r: T.Vector3) => (q.angleTo(r) * 180) / Math.PI;
      expect(angle(a.clone().sub(p), b.clone().sub(p))).toBeCloseTo(109.47, 1);
      expect(angle(a.clone().sub(p), new T.Vector3().fromArray(ring[i]?.out ?? []))).toBeCloseTo(109.47, 1);
    });
  });
  for (const [up, x, z] of [
    [true, 0.93, 4.8325],
    [false, -0.93, 5.9063],
  ] as const)
    test(`cold makes ice, and it thaws again, ${up ? "upright" : "on its side"}`, () => {
      const p = play(up);
      p.go(1.6, 5.2, 0.5);
      expect(p.task).toMatchObject({ name: "להקפיא מים", act: "cold" });
      p.go(x, z);
      p.joins.act();
      p.wait(4.6);
      expect(p.task).toMatchObject({ name: "קרח", act: "thaw", ready: true });
      p.joins.act();
      p.wait(2.4);
      expect(p.task).toMatchObject({ name: "להקפיא מים", act: "cold", ready: true });
    });
});

describe("two proteins", () => {
  test("the chains are there whole", () => {
    for (const which of [0, 1] as const) {
      const g = chain(which, true);
      const p = g.getAttribute("position").array;
      expect(p.length / 3).toBeGreaterThan(4000);
      expect([...p].every(Number.isFinite)).toBe(true);
      expect(Math.max(...(g.index?.array ?? [0]))).toBeLessThan(p.length / 3);
      // A phone draws both of them in one picture.
      expect((g.index?.count ?? 0) / 3).toBeLessThan(26_000);
    }
  });
  test("they come together and apart", () => {
    const p = play(true);
    p.go(-0.93, -11.2757);
    expect(p.task).toMatchObject({ name: "לחבר שני חלבונים", ready: true });
    p.joins.act();
    p.wait(3);
    expect(p.task).toMatchObject({ name: "הם נכנסים זה לזה", act: "part" });
    p.joins.act();
    p.wait(2.2);
    expect(p.task).toMatchObject({ act: "join", ready: true });
  });
});

test("whoever runs down the street past the ice and the proteins keeps their camera, and who stops there gets it", () => {
  const p = play(true);
  for (let z = 12; z > -18; z -= 5.6 / 30) p.go(0.6, z, 1 / 30);
  expect(p.task).toBeNull();
  expect(p.joins.look).toBe(0);
  p.go(0.6, 4.6, 1);
  expect(p.task?.name).toBe("להקפיא מים");
});
test("whoever asked for less motion gets the same steps", () => {
  const p = play(true, true);
  p.go(0.93, 4.8325);
  p.joins.act();
  p.wait(1.2);
  expect(p.task?.name).toBe("קרח");
});
test("every stone is one of the street's own, and one can stand on it", async () => {
  const file = placeById("chemistry")?.file ?? "";
  vi.stubGlobal(
    "fetch",
    async (url: string) => new Response(await readFile(new URL(url, "file:///").pathname.slice(1))),
  );
  const { place } = await readPlace(file, () => {}, new AbortController().signal);
  vi.unstubAllGlobals();
  for (const [x, z] of [
    H.up,
    H.wide,
    O,
    C.up,
    C.wide,
    [0.93, 4.8325],
    [-0.93, 5.9063],
    [-0.93, -11.2757],
    [-1.86, -9.6648],
  ] as [number, number][]) {
    const [a, b] = stand(place.walk, x, z);
    expect(Math.hypot(a - x, b - z), `${x}, ${z}`).toBeLessThan(0.01);
    const o = Math.abs(x / 1.86 - Math.round(x / 1.86)) < 0.01 ? 0 : 0.5;
    const n = -z / (0.62 * Math.sqrt(3)) - o;
    expect(Math.abs(n - Math.round(n)), `${x}, ${z}`).toBeLessThan(0.01);
  }
});
