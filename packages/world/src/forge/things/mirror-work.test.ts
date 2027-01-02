import { Object3D, PerspectiveCamera, Scene, Vector3, Vector4, type WebGLRenderer } from "three";
import { expect, test } from "vitest";
import { shots } from "../place";
import { hand, seen } from "./hand.fake";
import { MirrorWork } from "./mirror-work";

const look = (w: MirrorWork) => {
  w.group.updateMatrixWorld(true);
  return seen(w).map((m) => m.matrixWorld.elements.map((v) => v.toFixed(3)).join());
};
/** The camera of the forge while one polishes. */
const eyes = (["wide", "tall"] as const).map((kind) => {
  const { from, to, fov } = shots.mirror[kind];
  const eye = new PerspectiveCamera(fov, kind === "wide" ? 2340 / 1080 : 1080 / 2340, 0.1, 300);
  eye.position.set(...(from as [number, number, number]));
  eye.lookAt(...(to as [number, number, number]));
  eye.updateMatrixWorld(true);
  return { kind, eye };
});

test("whoever polishes it sees their own face in it, on every screen", async () => {
  const work = new MirrorWork();
  await work.stands();
  for (const { kind, eye } of eyes) {
    const { now } = work.mirrors;
    expect(now.aim(eye)).toBe(true);
    const [x = 0, z = 0] = shots.mirror.stand?.[kind] ?? [];
    for (const high of [1.35, 1.6]) {
      const p = new Vector4(x, high, z, 1).applyMatrix4(now.seen.turned.value);
      // In the picture of the mirror, and not at its edge.
      for (const v of [p.x / p.w, p.y / p.w]) {
        expect(v, `${kind} ${high}`).toBeGreaterThan(0.1);
        expect(v, `${kind} ${high}`).toBeLessThan(0.9);
      }
    }
  }
});
test("nothing that stands behind the mirror is in its picture", async () => {
  const work = new MirrorWork();
  await work.stands();
  const { now } = work.mirrors;
  const [{ eye }] = eyes as [(typeof eyes)[number]];
  now.aim(eye);
  const at = new Vector3().setFromMatrixPosition(now.group.matrixWorld);
  const faces = new Vector3(0, 0, 1).applyAxisAngle(Object3D.DEFAULT_UP, now.group.rotation.y);
  const { camera } = now.seen;
  const deep = (far: number) => {
    const p = at.clone().addScaledVector(faces, far);
    const q = new Vector4(p.x, p.y, p.z, 1)
      .applyMatrix4(camera.matrixWorldInverse)
      .applyMatrix4(camera.projectionMatrix);
    return q.z / q.w;
  };
  expect(deep(-0.5)).toBeLessThan(-1);
  expect(deep(1)).toBeGreaterThan(-1);
  expect(deep(1)).toBeLessThan(1);
});
test("whoever comes back to what was tried sees the same as whoever stayed", async () => {
  for (const id of ["back", "half"]) {
    const [stayed, back] = [new MirrorWork(), new MirrorWork()];
    await stayed.stands();
    await stayed.tries(id, hand(), () => {});
    back.tried(id);
    expect(look(back)).toEqual(look(stayed));
    expect(back.letters()).toEqual(stayed.letters());
  }
});
test("each half says its parts, and nobody needs a hammer", async () => {
  const work = new MirrorWork();
  await work.tries("half", hand(), () => {});
  expect(work.letters().map((l) => l.name)).toEqual(["3 Cu : 1 Sn", "9 Cu : 1 Sn"]);
  expect(work.rubs).toBe(true);
  expect(work.blows()).toHaveLength(0);
});
test("what was made stays in its place, and nothing else is left when one walks away", async () => {
  const work = new MirrorWork();
  expect(seen(work)).toHaveLength(0);
  await work.stands();
  await work.fits(hand());
  const kept = seen(work).length;
  expect(kept).toBeGreaterThan(0);
  await work.tries("half", hand(), () => {});
  work.clear();
  expect(seen(work)).toHaveLength(kept);
  work.kept(false);
  expect(seen(work)).toHaveLength(0);
});
test("a mirror costs little: most pictures paint nothing in it, and a new look at it paints all of it again", async () => {
  const work = new MirrorWork();
  await work.stands();
  const { now } = work.mirrors;
  const [a, b] = eyes as [(typeof eyes)[number], (typeof eyes)[number]];
  const painted: number[] = [];
  const gl = {
    getClearAlpha: () => 1,
    setClearAlpha() {},
    setRenderTarget() {},
    clear() {},
    render: (_: unknown, eye: PerspectiveCamera) => painted.push(eye.layers.isEnabled(0) ? 0 : 1),
  } as unknown as WebGLRenderer;
  const goes = (times: number, { eye } = a) => {
    painted.length = 0;
    for (let i = 0; i < times; i++) now.paint(gl, new Scene(), eye);
    return [0, 1].map((k) => painted.filter((p) => p === k).length);
  };
  expect(goes(1)).toEqual([1, 1]);
  expect(goes(30)).toEqual([0, 10]);
  // From elsewhere the place is another one, and the same again when it was away.
  expect(goes(3, b)).toEqual([1, 1]);
  now.group.visible = false;
  goes(1);
  now.group.visible = true;
  expect(goes(1, b)).toEqual([1, 1]);
});
