import * as T from "three";
import { characterById, summon } from "../src/characters";
import { placeById, type TownPlace } from "../src/town/places";
import { Cast } from "../src/town/words/cast";
import { Friend } from "../src/town/words/friends";
import type { Happens, Stand } from "../src/town/words/happens";
import { Shelves } from "../src/town/words/models";
import { scenes } from "../src/town/words/scenes";
import type { Turn, Whose } from "../src/town/words/seen";

// The photographs for the street's newspaper: what happens at the three times, without the street around it. Each is taken
// twice, once with its colours and once with the way its faces look, and news.py prints them. news.mjs opens this page.

/** In dots. They are large, so that a line that is drawn from them is a clean one. */
const WIDE = 3380;
const HIGH = 2600;
/** Before it happens, in the midst of it, and when it is over. */
export type State = "before" | "midst" | "after";
type Point = [x: number, y: number, z: number];
interface Look {
  from: Point;
  to: Point;
  fov: number;
  /** Where one alone stands, and where two do, so that no face is behind the thing. */
  one?: Stand;
  two?: readonly [Stand, Stand];
  /** How much of it has happened in the midst of it, for one and for two, where it isn't shown as it goes on and on. */
  midst?: readonly [one: number, two: number];
  /** Which parts of the scene aren't printed: a bird or a light would draw the eye away from what happened. */
  hides?: readonly number[];
}
const LOOKS: Record<Turn, Look> = {
  spill: {
    from: [0.5, 1.72, 4.7],
    to: [0.3, 0.92, -0.1],
    fov: 30,
    one: [-0.5, -0.42, 0.12],
    two: [
      [-0.62, -0.4, 0.2],
      [0.42, -0.74, -0.1],
    ],
  },
  plant: {
    from: [0.2, 1.72, 4.7],
    to: [0.05, 0.92, -0.2],
    fov: 30,
    one: [0.56, -0.55, -0.3],
    two: [
      [-0.66, -0.55, 0.3],
      [0.64, -0.55, -0.3],
    ],
  },
  eat: { from: [0.3, 1.72, 4.6], to: [0, 0.92, -0.25], fov: 30, midst: [0.415, 0.465], hides: [1, 3] },
  open: {
    from: [0.35, 1.72, 5],
    to: [0.05, 0.98, -0.2],
    fov: 31,
    hides: [2],
    one: [-0.64, -0.38, 0.2],
    two: [
      [-0.7, -0.36, 0.25],
      [-0.06, -0.8, 0],
    ],
  },
  write: {
    from: [0.15, 1.72, 4.7],
    to: [0.05, 0.9, 0],
    fov: 30,
    one: [0.74, -0.06, -0.85],
    two: [
      [0.74, -0.06, -0.85],
      [-0.78, -0.06, 0.4],
    ],
  },
  paint: {
    from: [0.15, 1.72, 4.7],
    to: [0.05, 0.9, 0],
    fov: 30,
    one: [0.86, 0.2, -1],
    two: [
      [0.86, 0.2, -1],
      [-0.84, 0.1, 0.3],
    ],
  },
  rain: { from: [0.3, 1.5, 4.8], to: [0.05, 1.1, 0], fov: 32, hides: [4] },
};

const gl = new T.WebGLRenderer({ antialias: false, alpha: true });
gl.setClearColor(0, 0);
const scene = new T.Scene();
const eye = new T.PerspectiveCamera(29, WIDE / HIGH, 0.1, 60);
const signal = new AbortController().signal;
const friends: Friend[] = [];
const cast = new Cast([0, 0]);
const all = new Map<Turn, Happens>();

/** A friend, as in the street, but from close by. */
async function friend(id: string, he: boolean) {
  const { from, ...colours } = (placeById("languages") as TownPlace).people;
  const paint = { inked: false, light: new T.Vector3(...from), shadow: 0, ...colours };
  const who = await summon(characterById(id), paint, () => false, signal);
  who.gather();
  who.group.traverse((o) => {
    // Neither the light around them nor their mark on the ground.
    const m = (o as T.Mesh).material as T.Material | undefined;
    if (m?.stencilWrite) o.visible = false;
  });
  scene.add(who.group);
  const f = new Friend(who, he, new T.Mesh());
  f.group.visible = false;
  return f;
}
const ready = (async () => {
  friends.push(await friend("builder", true), await friend("runner", false));
  const shelf = await new Shelves(signal).bring("thrice");
  if (!shelf) throw new Error("no things");
  for (const [turn, Scene] of Object.entries(scenes) as [Turn, new () => Happens][]) {
    const s = new Scene();
    s.lay(shelf);
    s.group.visible = false;
    s.group.traverse((o) => {
      const { rim } = ((o as T.Mesh).material as T.ShaderMaterial | undefined)?.uniforms ?? {};
      // A picture that fills its wall looks like a picture, and not like a wall.
      if (rim) rim.value = 0.105;
    });
    scene.add(s.group);
    all.set(turn, s);
  }
})();

/** What is drawn now, in dots from the bottom up. */
function dots() {
  const to = new T.WebGLRenderTarget(WIDE, HIGH);
  gl.setRenderTarget(to);
  gl.clear();
  gl.render(scene, eye);
  const data = new Uint8ClampedArray(WIDE * HIGH * 4);
  gl.readRenderTargetPixels(to, 0, 0, WIDE, HIGH, data);
  gl.setRenderTarget(null);
  to.dispose();
  const upright = new Uint8ClampedArray(data.length);
  for (let y = 0; y < HIGH; y++)
    upright.set(data.subarray(y * WIDE * 4, (y + 1) * WIDE * 4), (HIGH - 1 - y) * WIDE * 4);
  return new ImageData(upright, WIDE, HIGH);
}
async function png(image: ImageData) {
  const canvas = new OffscreenCanvas(WIDE, HIGH);
  canvas.getContext("2d")?.putImageData(image, 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

/** Where a point of the scene is in the photograph, in dots. */
const seen = (at: T.Vector3): [number, number] => {
  const p = at.clone().project(eye);
  return [Math.round((p.x / 2 + 0.5) * WIDE), Math.round((0.5 - p.y / 2) * HIGH)];
};
/** `more`: so many steps later, for eyes that are just shut. `mouths`: where they are, and where the plate is. */
async function photo(turn: Turn, who: Whose, state: State, more = 0) {
  await ready;
  const look = LOOKS[turn];
  const s = all.get(turn) as Happens;
  for (const o of all.values()) o.group.visible = o === s;
  for (const f of friends) f.put(0, 0);
  cast.takes(friends);
  cast.come(who, [0, 0], (many) => (many > 1 ? look.two : look.one && [look.one]) ?? s.stands(many));
  const here = cast.all;
  for (const f of friends) f.who.group.visible = here.includes(f);
  const midst = look.midst?.[here.length > 1 ? 1 : 0];
  s.much = state === "after" ? 1 : state === "midst" ? (midst ?? s.runs) : 0;
  s.goes = state === "midst" && midst === undefined;
  s.edge = false;
  for (let i = 0; i < 110 + more; i++) {
    const dt = 1 / 30;
    cast.mouths(s);
    for (const f of here) f.step(dt, true, false);
    cast.holds(state === "after" ? null : s);
    s.step(dt, false);
  }
  eye.fov = look.fov;
  eye.position.set(...look.from);
  eye.lookAt(...look.to);
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
  for (const i of look.hides ?? []) (s.group.children[i] as T.Object3D).visible = false;
  const colours = await png(dots());
  const hidden: T.Object3D[] = [];
  scene.traverse((o) => {
    const [m] = [(o as T.Mesh).material ?? []].flat();
    if (o.visible && m && (m.side === T.BackSide || m.transparent)) {
      hidden.push(o);
      o.visible = false;
    }
  });
  scene.overrideMaterial = new T.MeshNormalMaterial();
  const faces = await png(dots());
  scene.overrideMaterial = null;
  for (const o of [...hidden, ...s.group.children]) o.visible = true;
  const marks = {
    mouths: here.map((_, i) => seen(s.mouths[i ? 1 : 0])),
    plate: seen(new T.Vector3(0, 0.75, 0)),
    // How many dots one metre has there.
    metre: seen(new T.Vector3(0, 0, 0))[1] - seen(new T.Vector3(0, 1, 0))[1],
  };
  return [colours, faces, JSON.stringify(marks)];
}
Object.assign(window, { photo });
