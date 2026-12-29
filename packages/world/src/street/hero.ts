import {
  BackSide,
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  EqualStencilFunc,
  Group,
  IncrementStencilOp,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  type Texture,
  Vector3,
} from "three";
import type { Blob3D } from "./load";
import type { Look } from "./quality";
import { SUN } from "./sun";

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const parents: Record<string, string> = {
  chest: "hip",
  head: "chest",
  shL: "chest",
  shR: "chest",
  elL: "shL",
  elR: "shR",
  thL: "hip",
  thR: "hip",
  knL: "thL",
  knR: "thR",
  ftL: "knL",
  ftR: "knR",
};
const order = [
  "hip",
  "chest",
  "head",
  "shL",
  "elL",
  "shR",
  "elR",
  "thL",
  "knL",
  "ftL",
  "thR",
  "knR",
  "ftR",
] as const;
type Joint = (typeof order)[number];
export type Act = "idle" | "touch" | "throw" | "cheer";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/** The explorer. It has joints, and moves by itself from how fast it goes and what it does. */
export class Hero {
  readonly group = new Group();
  /** Where the right hand is, for the ball. */
  readonly hand = new Group();
  #bones = {} as Record<Joint, Bone>;
  #skin: SkinnedMesh;
  #line: SkinnedMesh;
  #shadow: SkinnedMesh;
  #face: Mesh;
  #colors: Record<Look, BufferAttribute>;
  #phase = 0;
  #speed = 0;
  #act: Act = "idle";
  #since = 9;
  #time = 0;
  /** How high the hips are when it stands. */
  #rest = 0;
  /** Called at every step, for the sound of the shoes. */
  onStep?: () => void;

  constructor(blob: Blob3D, face: Texture) {
    const how = blob.hero as { scale: number; move: [number, number, number] };
    const joints = blob.joints as Record<Joint, [number, number, number]>;
    const g = new BufferGeometry();
    const p = blob.P as Int16Array;
    const xyz = new Float32Array((p.length / 4) * 3);
    for (let i = 0; i < p.length / 4; i++)
      for (let k = 0; k < 3; k++)
        xyz[i * 3 + k] = (p[i * 4 + k] as number) * how.scale + (how.move[k] as number);
    g.setAttribute("position", new BufferAttribute(xyz, 3));
    g.setAttribute("normal", new BufferAttribute(blob.N as Int8Array, 4, true));
    g.setAttribute("skinIndex", new BufferAttribute(blob.J as Uint8Array, 4));
    g.setAttribute("skinWeight", new BufferAttribute(blob.W as Uint8Array, 4, true));
    g.setIndex(new BufferAttribute(blob.I as Uint16Array, 1));
    this.#colors = colors(blob.C as Uint8Array);
    g.setAttribute("color", this.#colors.city);

    const world = {} as Record<Joint, Vector3>;
    for (const j of order) {
      world[j] = new Vector3(...joints[j]);
      const b = new Bone();
      const parent = parents[j] as Joint | undefined;
      if (parent) {
        b.position.copy(world[j]).sub(world[parent]);
        this.#bones[parent].add(b);
      } else b.position.copy(world[j]);
      this.#bones[j] = b;
    }
    this.#rest = world.hip.y;
    const skeleton = new Skeleton(
      order.map((j) => this.#bones[j]),
      order.map((j) => new Matrix4().makeTranslation(world[j]).invert()),
    );
    const make = (m: MeshBasicMaterial | MeshLambertMaterial) => {
      const s = new SkinnedMesh(g, m);
      s.bind(skeleton, new Matrix4());
      s.frustumCulled = false;
      this.group.add(s);
      return s;
    };
    this.#skin = make(new MeshLambertMaterial({ vertexColors: true }));
    this.#line = make(outline());
    this.#shadow = make(shadow());
    this.#shadow.renderOrder = 2;
    this.group.add(this.#bones.hip);

    const f = new BufferGeometry();
    f.setAttribute("position", new BufferAttribute(blob.faceP as Float32Array, 3));
    f.setAttribute("uv", new BufferAttribute(blob.faceU as Float32Array, 2));
    f.translate(-world.head.x, -world.head.y, -world.head.z);
    this.#face = new Mesh(f, new MeshBasicMaterial({ map: face, transparent: true, side: DoubleSide }));
    this.#bones.head.add(this.#face);
    const hands = blob.hands as [number, number, number][];
    this.hand.position.set(...(hands[1] as [number, number, number])).sub(world.elR);
    this.#bones.elR.add(this.hand);
  }

  setLook(look: Look) {
    this.#skin.geometry.setAttribute("color", this.#colors[look]);
    this.#line.visible = look === "sketch";
    (this.#shadow.material as MeshBasicMaterial).opacity = look === "sketch" ? 0.16 : 0.42;
    (this.#face.material as MeshBasicMaterial).color.set(look === "sketch" ? 0x333333 : 0xffffff);
  }

  act(act: Act) {
    this.#act = act;
    this.#since = 0;
  }

  /** speed in metres a second. */
  move(dt: number, speed: number) {
    this.#time += dt;
    this.#since += dt;
    this.#speed += (speed - this.#speed) * (1 - Math.exp(-dt * 12));
    const run = clamp(this.#speed / 5.5, 0, 1);
    const before = Math.floor(this.#phase / Math.PI + 0.35);
    this.#phase += dt * (this.#speed > 0.2 ? 5.5 + 5.2 * run : 0);
    if (run > 0.15 && Math.floor(this.#phase / Math.PI + 0.35) !== before) this.onStep?.();
    this.#pose(run);
  }

  #pose(run: number) {
    const b = this.#bones;
    const s = Math.sin(this.#phase);
    const breath = Math.sin(this.#time * 1.9) * (1 - run);
    b.hip.position.y = this.#rest - 0.02 * run + Math.abs(Math.cos(this.#phase)) * 0.055 * run;
    b.hip.rotation.set(0.1 * run, 0.1 * s * run, 0);
    b.chest.rotation.set(0.1 * run + 0.012 * breath, -0.24 * s * run, 0);
    b.head.rotation.set(-0.12 * run + 0.015 * breath, 0.12 * s * run, 0);
    for (const [side, k] of [
      ["L", 1],
      ["R", -1],
    ] as const) {
      const w = s * k;
      const back = Math.cos(this.#phase) * k;
      // The leg that comes forward is folded, and the one that carries the body is almost straight.
      b[`th${side}`].rotation.set(-(0.18 + 0.82 * w) * run, 0, 0.03 * k);
      b[`kn${side}`].rotation.set((0.28 + 1.15 * Math.max(0, back) ** 1.3) * run + 0.04, 0, 0);
      b[`ft${side}`].rotation.set((0.1 - 0.35 * Math.max(0, -w)) * -run, 0, 0);
      this.#arm(side, k, -(-0.1 - 0.85 * w) * run, -0.32 - 1.15 * run - 0.03 * breath, 0.52);
    }
    this.#gesture();
  }

  /** swing and bend turn forward when they are below zero; down brings the arm to the body. */
  #arm(side: "L" | "R", k: 1 | -1, swing: number, bend: number, down: number) {
    const fall = q1.setFromAxisAngle(Z, -k * down);
    this.#bones[`sh${side}`].quaternion.setFromAxisAngle(X, swing).multiply(fall);
    this.#bones[`el${side}`].quaternion
      .copy(fall)
      .invert()
      .multiply(q2.setFromAxisAngle(X, bend))
      .multiply(q3.setFromAxisAngle(Z, -k * down * 0.55))
      .multiply(q4.copy(fall));
  }

  #gesture() {
    const t = this.#since;
    const b = this.#bones;
    const mix = (from: Quaternion, to: Quaternion, w: number) => from.slerp(to, w);
    if (this.#act === "throw" && t < 0.75) {
      // Back, over the head, and through.
      const wind = ease(clamp(t / 0.22, 0, 1));
      const go = ease(clamp((t - 0.22) / 0.16, 0, 1));
      const end = 1 - ease(clamp((t - 0.45) / 0.3, 0, 1));
      const w = wind * end;
      mix(
        b.shR.quaternion,
        q5.setFromAxisAngle(X, -2.3 + 1.3 * go).multiply(q6.setFromAxisAngle(Z, 0.35)),
        w,
      );
      mix(b.elR.quaternion, q5.setFromAxisAngle(X, -1.5 + 1.35 * go), w);
      mix(
        b.shL.quaternion,
        q5.setFromAxisAngle(X, -1.5 + 1.2 * go).multiply(q6.setFromAxisAngle(Z, -0.4)),
        w,
      );
      b.chest.rotation.y += (-0.45 + 0.8 * go) * w;
      b.chest.rotation.x += 0.22 * go * w;
    } else if (this.#act === "touch" && t < 0.7) {
      const w = ease(clamp(t / 0.16, 0, 1)) * (1 - ease(clamp((t - 0.42) / 0.28, 0, 1)));
      mix(b.shR.quaternion, q5.setFromAxisAngle(X, -2.2).multiply(q6.setFromAxisAngle(Z, 0.6)), w);
      mix(b.elR.quaternion, q5.setFromAxisAngle(X, -0.15), w);
      b.chest.rotation.x += 0.12 * w;
    } else if (this.#act === "cheer" && t < 1.5) {
      const w = ease(clamp(t / 0.18, 0, 1)) * (1 - ease(clamp((t - 1.1) / 0.4, 0, 1)));
      const shake = Math.sin(t * 16) * 0.14;
      mix(b.shR.quaternion, q5.setFromAxisAngle(Z, -1.95 + shake), w);
      mix(b.elR.quaternion, q5.setFromAxisAngle(Z, -0.3), w);
      mix(b.shL.quaternion, q5.setFromAxisAngle(Z, 1.95 + shake), w);
      mix(b.elL.quaternion, q5.setFromAxisAngle(Z, 0.3), w);
      b.hip.position.y += Math.max(0, Math.sin(t * 9)) * 0.16 * w;
    }
  }

  turn(angle: number) {
    this.group.quaternion.setFromAxisAngle(Y, angle);
  }
  dispose() {
    this.#skin.geometry.dispose();
    this.#face.geometry.dispose();
    for (const m of [this.#skin, this.#line, this.#shadow, this.#face])
      (m.material as MeshBasicMaterial).dispose();
  }
}
const [q1, q2, q3, q4, q5, q6] = Array.from({ length: 6 }, () => new Quaternion()) as [
  Quaternion,
  Quaternion,
  Quaternion,
  Quaternion,
  Quaternion,
  Quaternion,
];

function colors(raw: Uint8Array): Record<Look, BufferAttribute> {
  const n = raw.length / 4;
  const city = new Float32Array(n * 3);
  const sketch = new Float32Array(n * 3);
  const c = new Color();
  for (let i = 0; i < n; i++) {
    c.setRGB(
      (raw[i * 4] as number) / 255,
      (raw[i * 4 + 1] as number) / 255,
      (raw[i * 4 + 2] as number) / 255,
      "srgb",
    );
    const dark = c.r * 0.3 + c.g * 0.6 + c.b * 0.1 < 0.06;
    if (raw[i * 4 + 3]) c.multiplyScalar(1.7);
    c.toArray(city, i * 3);
    sketch.fill(dark ? 0.5 : 1.1, i * 3, i * 3 + 3);
  }
  return { city: new BufferAttribute(city, 3), sketch: new BufferAttribute(sketch, 3) };
}

/** A black shell that is a little bigger, seen only around the edge. */
function outline() {
  const m = new MeshBasicMaterial({ color: 0x111111, side: BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 normal4;")
      .replace("attribute vec4 normal4;", "")
      .replace("#include <begin_vertex>", "vec3 transformed = position + normalize(normal) * 0.013;");
  };
  return m;
}

/** The same body, laid flat on the ground away from the sun. The stencil keeps it one even shade. */
function shadow() {
  const m = new MeshBasicMaterial({
    color: 0x0b0d1a,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    stencilWrite: true,
    stencilFunc: EqualStencilFunc,
    stencilRef: 0,
    stencilZPass: IncrementStencilOp,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.sun = { value: SUN };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec3 sun;")
      .replace(
        "#include <project_vertex>",
        `vec4 onGround = modelMatrix * vec4( transformed, 1.0 );
        float floorY = onGround.z < -1.6 ? 0.135 : 0.018;
        onGround.xyz -= sun * ( max( 0.0, onGround.y - floorY ) / sun.y );
        vec4 mvPosition = viewMatrix * onGround;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  return m;
}
