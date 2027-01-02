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
  /** Where they stand in the midst of it, if that is another place. */
  midstands?: readonly [readonly [Stand], readonly [Stand, Stand]];
  /** How much of it has happened in the midst of it, for one and for two, where it isn't shown as it goes on and on. */
  midst?: readonly [one: number, two: number];
  /** What their hands are on in the midst of it: what each of so many holds. One who has two points uses both hands. */
  hands?: (s: Happens, which: number, many: number) => readonly Point[];
  /** What the second of two does it with: a part of the scene that is there twice, where it is and how it leans. */
  second?: readonly [part: number, at: Point, leans: Point];
  /** So many steps later, for eyes that are just shut or wings that are seen from the side. */
  later?: Readonly<Record<string, number>>;
  /** They raise both hands when it is over. */
  glad?: boolean;
  /** In the street there is room for small things high up. On a sheet they stand closer together, and larger. */
  puts?: (parts: readonly T.Object3D[], state: State) => void;
  /** From how close by it is taken when it is over. */
  over?: { to: Point; fov: number };
  /** Which parts of the scene aren't printed: a bird or a light would draw the eye away from what happened. */
  hides?: readonly number[];
  /** And which of them has done its work when it is over. */
  done?: number;
}
/** Where a hand is in the street, and so far from there. */
const held = (s: Happens, which: number, [x, y, z]: Point): readonly Point[] => {
  const at = s.hand(which, new T.Vector3());
  return at ? [[at.x + x, at.y + y, at.z + z]] : [];
};
/** So far from a part of the scene. */
const beside = (s: Happens, part: number, [x, y, z]: Point): Point => {
  const at = (s.group.children[part] as T.Object3D).position;
  return [at.x + x, at.y + y, at.z + z];
};
const LOOKS: Record<Turn, Look> = {
  spill: {
    later: { "they-midst": 20 },
    hands: (s, n, many) =>
      held(s, n, n ? [0.05, 0.1, 0.1] : many > 1 ? [0.16, -0.12, 0.05] : [0.07, -0.06, 0]),
    from: [0.5, 1.72, 4.7],
    to: [0.3, 0.92, -0.1],
    fov: 30,
    one: [-0.5, -0.42, 0.12],
    two: [
      [-0.54, -0.4, 0.2],
      [0.42, -0.74, -0.1],
    ],
  },
  plant: {
    later: { "they-after": 12 },
    from: [0.2, 1.72, 4.7],
    to: [0.05, 0.92, -0.2],
    fov: 30,
    one: [0.56, -0.55, -0.3],
    two: [
      [-0.66, -0.55, 0.3],
      [0.64, -0.55, -0.3],
    ],
    midstands: [
      [[0.03, -0.52, 0]],
      [
        [-0.44, -0.5, 0.35],
        [0.5, -0.5, -0.35],
      ],
    ],
    midst: [0.27, 0.27],
    hands: (s, n, many) => {
      const both = [beside(s, 1, [-0.09, 0.13, 0.06]), beside(s, 1, [0.13, 0.13, 0.06])];
      return many > 1 ? both.slice(n, n + 1) : both;
    },
  },
  eat: {
    from: [0.3, 1.72, 4.6],
    to: [0, 0.92, -0.25],
    fov: 30,
    midst: [0.4265, 0.409],
    later: { "they-before": 20 },
    hides: [1, 3],
    hands: (s, n) => held(s, n, [0, -0.06, 0.08]),
  },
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
    midstands: [
      [[-0.06, -0.56, 0]],
      [
        [-0.56, -0.4, 0.5],
        [0.56, -0.4, -0.5],
      ],
    ],
    midst: [0.3, 0.3],
    glad: true,
    hands: (_, n, many) => {
      const both: Point[] = [
        [-0.46, 0.78, 0.13],
        [0.45, 0.98, 0.11],
      ];
      return many > 1 ? both.slice(n, n + 1) : both;
    },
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
    second: [1, [-0.2, 0.78, 0.13], [0.55, 0, 0.5]],
    hands: (s, n) => (n ? [[-0.26, 0.91, 0.2]] : held(s, n, [0, 0, 0])),
  },
  paint: {
    midst: [0.385, 0.385],
    second: [0, [-0.12, 0.5, 0.1], [0.4, 0, 0.8]],
    hands: (_, n) => [n ? [-0.42, 0.8, 0.2] : [0.36, 0.72, 0.2]],
    done: 0,
    from: [0.15, 1.72, 4.7],
    to: [0.05, 0.9, 0],
    fov: 30,
    one: [0.86, 0.2, -1],
    two: [
      [0.86, 0.2, -1],
      [-0.84, 0.1, 0.3],
    ],
  },
  rain: {
    from: [0.3, 1.5, 4.8],
    to: [0.05, 1, 0],
    fov: 31,
    hides: [4],
    over: { to: [0.05, 0.62, 0], fov: 25 },
    puts: ([, , umbrella, cloud], state) => {
      if (state === "after") return;
      // It hangs right over the bench, and the bear holds the umbrella and is about to open it.
      cloud?.position.set(0.06, 1.42, -0.05);
      cloud?.scale.setScalar(1.45);
      umbrella?.position.set(0.08, 0.5, 0);
      umbrella?.scale.set(0.27, 1, 0.27);
      if (umbrella) umbrella.rotation.z = -0.16;
    },
  },
};

const gl = new T.WebGLRenderer({ antialias: false, alpha: true });
gl.setClearColor(0, 0);
const scene = new T.Scene();
const eye = new T.PerspectiveCamera(29, WIDE / HIGH, 0.1, 60);
const signal = new AbortController().signal;
const friends: Friend[] = [];
const cast = new Cast([0, 0]);
const over = [new T.Vector3(), new T.Vector3()] as const;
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
  cast.come(who, [0, 0], (many) => {
    if (state === "midst" && look.midstands) return look.midstands[many > 1 ? 1 : 0];
    return (many > 1 ? look.two : look.one && [look.one]) ?? s.stands(many);
  });
  const here = cast.all;
  for (const f of friends) f.who.group.visible = here.includes(f);
  const midst = look.midst?.[here.length > 1 ? 1 : 0];
  s.much = state === "after" ? 1 : state === "midst" ? (midst ?? s.runs) : 0;
  s.goes = state === "midst" && midst === undefined;
  s.edge = false;
  let second: T.Object3D | null = null;
  if (look.second && state === "midst" && here.length > 1) {
    const [part, at, leans] = look.second;
    second = (s.group.children[part] as T.Object3D).clone();
    second.position.set(...at);
    second.rotation.set(...leans);
    s.group.add(second);
  }
  const steps = 110 + (look.later?.[`${who}-${state}`] ?? 0) + more;
  for (let i = 0; i < steps; i++) {
    const dt = 1 / 30;
    cast.mouths(s);
    for (const f of here) f.step(dt, true, false);
    cast.holds(state === "after" ? null : s);
    here.forEach((f, n) => {
      f.carries(state === "after" && look.glad ? over[n ? 1 : 0] : null);
      if (state !== "midst") return;
      if (!look.hands) return;
      const [a, b] = look.hands(s, n, here.length);
      f.reaches(a ? new T.Vector3(...a) : null, b ? new T.Vector3(...b) : null);
    });
    s.step(dt, false);
  }
  look.puts?.(s.group.children, state);
  const { to, fov } = (state === "after" && look.over) || look;
  eye.fov = fov;
  eye.position.set(...look.from);
  eye.lookAt(...to);
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
  for (const i of [
    ...(look.hides ?? []),
    ...(state === "after" && look.done !== undefined ? [look.done] : []),
  ])
    (s.group.children[i] as T.Object3D).visible = false;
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
  second?.removeFromParent();
  const marks = {
    mouths: here.map((_, i) => seen(s.mouths[i ? 1 : 0])),
    plate: seen(new T.Vector3(0, 0.75, 0)),
    // How many dots one metre has there.
    metre: seen(new T.Vector3(0, 0, 0))[1] - seen(new T.Vector3(0, 1, 0))[1],
  };
  return [colours, faces, JSON.stringify(marks)];
}
Object.assign(window, { photo });
