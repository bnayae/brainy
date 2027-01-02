import { PerspectiveCamera, Vector3 } from "three";
import { beforeEach, expect, test, vi } from "vitest";
import { type Letters, NameSet } from "./names";

beforeEach(() => {
  const pen = new Proxy({} as Record<string, unknown>, {
    get: (all, k) =>
      k === "measureText"
        ? (t: string) => ({ width: t.length * 34 })
        : k === "createRadialGradient"
          ? () => ({ addColorStop() {} })
          : (all[k as string] ?? (() => {})),
    set: (all, k, v) => {
      all[k as string] = v;
      return true;
    },
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
});
const eye = () => {
  const cam = new PerspectiveCamera(50, 360 / 780, 0.1, 100);
  cam.updateMatrixWorld();
  return cam;
};
const copper = (x = 0): Letters => ({ key: "bar", name: "Cu", at: new Vector3(x, 0, -8), over: 0 });
const shown = (all: NameSet) => all.group.children.filter((o) => o.visible);

test("letters come gently and go when their material does", () => {
  const all = new NameSet(2);
  const cam = eye();
  all.step(0.1, [copper()], cam, 780, false);
  all.step(0.1, [copper()], cam, 780, false);
  expect(shown(all)).toHaveLength(1);
  for (let i = 0; i < 6; i++) all.step(0.1, [], cam, 780, false);
  expect(shown(all)).toHaveLength(0);
  // With less motion they are there at once.
  all.step(0.1, [copper()], cam, 780, true);
  expect(shown(all)).toHaveLength(1);
  all.dispose();
});

test("what the edge of the picture cuts has whole letters, and what is far outside has none in it", () => {
  const all = new NameSet(1);
  const cam = eye();
  const at = (x: number) => {
    all.step(0.1, [copper(x)], cam, 780, true);
    return (shown(all)[0]?.position ?? new Vector3()).clone().project(cam).x;
  };
  expect(at(1.9)).toBeLessThan(0.95);
  expect(at(-1.9)).toBeGreaterThan(-0.95);
  expect(at(6)).toBeGreaterThan(1.2);
});

test("letters that come in the place of others wait until those are gone", () => {
  const all = new NameSet(3);
  const cam = eye();
  const same = { ...copper(), name: "9 Cu : 1 Sn" };
  for (let i = 0; i < 6; i++) all.step(0.1, [copper()], cam, 780, false);
  const most = [];
  for (let i = 0; i < 12; i++) {
    all.step(0.1, [same], cam, 780, false);
    most.push(shown(all).length);
  }
  expect(Math.max(...most)).toBe(1);
  expect(most.at(-1)).toBe(1);
  // Beside them there is room, and nobody waits.
  for (let i = 0; i < 2; i++) all.step(0.1, [copper(3)], cam, 780, false);
  expect(shown(all)).toHaveLength(2);
  all.dispose();
});
