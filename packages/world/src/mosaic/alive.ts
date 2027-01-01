import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  TetrahedronGeometry,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { Blob3D } from "../street/load";
import { type Fox, LIT } from "./fox";
import { blend, clamp, DEG, leaping, running, soft, standing } from "./motion";

/** When what happens, in seconds: stones rise, there is a body, it gets its fur, shakes, looks at whoever plays, and goes. */
export const WHEN = {
  lift: 0.35,
  body: 1.75,
  fur: 2.05,
  furred: 3.15,
  shake: 3.25,
  look: 4.2,
  go: 5,
} as const;
/** How many times bigger than a real fox it is, how far one bound takes it, and how fast it runs, in metres. */
const BIG = 4.1;
const STRIDE = 1.5;
const FAST = 8.6;
const CRUMBS = 220;
const TAILS = [0, 1, 2, 3, 4];
/** Which joint is what: the first ones of the file (model/fox/rig.py). */
const BONE = { hips: 0, spine: 1, chest: 2, neck: 3, head: 5, tail: 6 } as const;

export interface Ground {
  /** From the drawing on the floor to the world. */
  at(x: number, y: number): [x: number, z: number];
  /** Where it stands up, and how high the floor is there. */
  middle: readonly [x: number, z: number];
  top: number;
  unit: number;
  /** Around `middle`, half of the floor and a little more. */
  half: number;
}
/** Where each stone lies, and where it is on the body, as it is packed. */
type Flying = Record<"floor" | "body" | "bodyN" | "tS" | "tW", ArrayLike<number>> & {
  /** How many corners of the shape are the skin alone, without the locks of hair. */
  bare: number;
};
/** Always the same number for the same `i` and `k`, from 0 to 1. */
const chance = (i: number, k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The stones leave the floor and become a fox. It shakes itself, runs a round, and leaps back into the floor. All of it
 * depends on the time alone.
 */
export class Alive {
  readonly group = new Group();
  /** Where it is now, and how fast it goes, in metres. */
  readonly at = new Vector3();
  readonly #fox: Fox;
  readonly #ground: Ground;
  readonly #sun: Vector3;
  readonly #blob: Flying;
  readonly #count: number;
  readonly #tiles: InstancedMesh<BoxGeometry, ShaderMaterial>;
  readonly #crumbs: InstancedMesh<TetrahedronGeometry, MeshBasicMaterial>;
  readonly #delay: Float32Array;
  readonly #shade: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #shadow = new WebGLRenderTarget(384, 384);
  readonly #black: ShaderMaterial;
  readonly #eye = new OrthographicCamera(-4, 4, 4, -4, 0.1, 30);
  #path!: CatmullRomCurve3;
  #long = 1;
  /** When it is back over its place, and when its last stone lies. */
  #back = 0;
  end = 0;

  constructor(fox: Fox, blob: Blob3D, ground: Ground) {
    this.#fox = fox;
    this.#ground = ground;
    this.#sun = fox.u.sun?.value as Vector3;
    this.#blob = blob as unknown as Flying;
    this.#count = this.#blob.floor.length / 2;
    const { sun, bright, dim, rim, inked } = fox.u;
    const light = { sun, bright, dim, rim, inked } as ShaderMaterial["uniforms"];
    const stone = new BoxGeometry(1, 0.34, 1);
    stone.setAttribute("from", new InstancedBufferAttribute(blob.floorC as Uint8Array, 4, true));
    stone.setAttribute("to", new InstancedBufferAttribute(blob.bodyC as Uint8Array, 4, true));
    const go = new InstancedBufferAttribute(new Float32Array(this.#count), 1);
    go.setUsage(DynamicDrawUsage);
    stone.setAttribute("go", go);
    this.#tiles = new InstancedMesh(
      stone,
      new ShaderMaterial({
        uniforms: light,
        vertexShader: /* glsl */ `
attribute vec4 from, to;
attribute float go;
varying vec3 vN, vC, vAt;
varying float vGo;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec4 at = m * vec4(position, 1.0);
  vN = normalize(mat3(m) * normal);
  vC = mix(from.rgb, to.rgb, go);
  vGo = go;
  vAt = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
        fragmentShader: /* glsl */ `
varying vec3 vN, vC, vAt;
varying float vGo;
${LIT}
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vAt);
  vec3 o = light(vC, n, v);
  if (inked < 0.5) {
    o += pow(max(0.0, dot(reflect(-sun, n), v)), 14.0) * 0.5;
    o += vec3(1.0, 0.66, 0.25) * smoothstep(0.0, 0.12, vGo) * smoothstep(1.0, 0.82, vGo) * 0.22;
  }
  gl_FragColor = vec4(o, 1.0);
}`,
      }),
      this.#count,
    );
    this.#tiles.frustumCulled = false;
    this.#tiles.instanceMatrix.setUsage(DynamicDrawUsage);
    // From the tail to the nose, and the feet a little before what stands on them.
    this.#delay = Float32Array.from({ length: this.#count }, (_, i) => {
      const [x, y] = [this.#body(i, 0), this.#body(i, 1)];
      return clamp((x + 61) / 104) * 0.5 + (y / 55) * 0.16 + chance(i, 1) * 0.16;
    });
    this.#crumbs = new InstancedMesh(new TetrahedronGeometry(0.8), new MeshBasicMaterial(), CRUMBS);
    this.#crumbs.frustumCulled = false;
    const colours = inked?.value ? ["#111111"] : ["#ffb347", "#ffe0a0", "#ff8a2e", "#fff3d6"];
    for (let i = 0; i < CRUMBS; i++)
      this.#crumbs.setColorAt(i, new Color(colours[i % colours.length] as string));
    this.#black = new ShaderMaterial({
      side: DoubleSide,
      vertexShader: /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
void main() {
  #include <skinbase_vertex>
  vec3 transformed = position * 0.01;
  #include <skinning_vertex>
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
}`,
      fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
    });
    this.#shade = new Mesh(
      new PlaneGeometry(11, 11).rotateX(-Math.PI / 2),
      cast(this.#shadow.texture, !!inked?.value),
    );
    this.#shade.renderOrder = 1;
    this.group.add(fox.group, this.#tiles, this.#crumbs, this.#shade);
    this.lead(null);
    this.show(0);
  }
  #body(i: number, k: number) {
    return (this.#blob.body[i * 3 + k] as number) / 100;
  }
  /** Its round, which goes between the floor and whoever plays, or behind them when there is no room. */
  lead(who: { x: number; z: number } | null) {
    const { middle, half } = this.#ground;
    const [x, z] = middle;
    // In front of the floor it needs a metre and a half on each side.
    const edge = z + half;
    const front = !who ? edge + 1.8 : who.z - edge > 3.2 ? edge + 1.4 : Math.max(edge, who.z) + 1.9;
    const f = front - z;
    const path = [
      [0, 0],
      [3, 0],
      [6.6, 0.5],
      [9, 3],
      [7.4, f - 1],
      [2.6, f],
      [-3.2, f],
      [-7.6, f - 1.7],
      [-9.6, 1.2],
      [-9, -3],
      [-6.2, -4.6],
      [-3.6, -2.6],
      [-1.7, -0.5],
      [0, 0],
    ] as const;
    this.#path = new CatmullRomCurve3(
      path.map(([a, b]) => new Vector3(x + a, 0, z + b)),
      false,
      "centripetal",
    );
    this.#path.arcLengthDivisions = 400;
    this.#long = this.#path.getLength();
    // It takes a while to be fast, and again to stop.
    this.#back = WHEN.go + this.#long / FAST + 0.55;
    this.end = this.#back + 2.6;
  }
  get back() {
    return this.#back;
  }
  /** How far along its round it is, in metres. It speeds up, and slows down before the leap. */
  #far(t: number) {
    const u = clamp((t - WHEN.go) / (this.#back - WHEN.go));
    const [a, b] = [0.13, 0.1];
    const v = 1 / (1 - a / 2 - b / 2);
    const k = u < a ? (v * u * u) / (2 * a) : u > 1 - b ? 1 - (v * (1 - u) ** 2) / (2 * b) : v * (u - a / 2);
    return this.#long * clamp(k);
  }
  /** Where it is along its round at a moment. */
  spot(t: number) {
    return this.#path.getPointAt(clamp(this.#far(t) / this.#long));
  }
  /** How empty its place on the floor is, from 0 to 1. */
  empty(t: number) {
    return soft(0.2, 0.4, t) * (1 - soft(this.end - 0.25, this.end - 0.05, t));
  }

  /** Everything as it is `t` seconds after the first stone moves. */
  show(t: number, gl?: WebGLRenderer) {
    const { group, bones, u } = this.#fox;
    const s = this.#far(t);
    const way = (far: number) => {
      const at = this.#path.getTangentAt(clamp(far / this.#long));
      return Math.atan2(-at.z, at.x);
    };
    const gone = t > WHEN.go + 1;
    const home = this.#long - s;
    const speed = (this.#far(t + 0.02) - this.#far(t - 0.02)) / 0.04;
    const run = soft(0.6, 4.2, speed);
    const turn = near(way(s + 0.8) - way(s)) / 0.8;
    const yaw = way(s) * (gone ? 1 - soft(2.2, 0, home) : 1);
    // The last bound goes up, and down into the stones.
    const leap = gone && home < 4.6 ? Math.sin(Math.PI * clamp(1 - home / 4.6)) : 0;

    let pose = blend(standing(t), running((s / (STRIDE * BIG)) % 1, STRIDE * 100), run);
    if (leap > 0)
      pose = blend(pose, leaping(pose, home > 2.3 ? 1 : -1), soft(0, 0.5, leap) * soft(0, 1.2, home));
    pose = { ...pose, bend: clamp(turn * 0.5, -0.5, 0.5) * run, look: clamp(turn * 0.35, -0.4, 0.4) * run };
    // It wakes: it stretches its neck, shakes from the head to the tail, and looks at whoever plays.
    const wakes = soft(WHEN.furred - 0.5, WHEN.furred, t) * (1 - soft(WHEN.shake, WHEN.shake + 0.2, t));
    const looks = soft(WHEN.look, WHEN.look + 0.3, t) * (1 - soft(WHEN.go - 0.1, WHEN.go + 0.25, t));
    const ducks = soft(WHEN.go - 0.35, WHEN.go - 0.05, t) * (1 - soft(WHEN.go, WHEN.go + 0.3, t));
    pose.neck += wakes * 14 * DEG;
    pose.head += (wakes * 12 + looks * 4) * DEG;
    pose.look -= looks * 1.15;
    pose.y -= ducks * 4;
    pose.hips -= ducks * 8 * DEG;
    pose.chest -= ducks * 5 * DEG;
    this.#fox.pose(pose);
    const shake = (lag: number) => {
      const q = t - WHEN.shake - lag;
      return soft(0, 0.15, q) * (1 - soft(0.55, 0.85, q)) * Math.sin(q * 40);
    };
    for (const [bone, lag, much] of [
      [BONE.head, 0, 0.5],
      [BONE.neck, 0.04, 0.12],
      [BONE.chest, 0.1, 0.16],
      [BONE.spine, 0.14, 0.12],
      [BONE.hips, 0.18, 0.1],
    ] as const)
      bones[bone]?.rotateX(shake(lag) * much);
    for (const i of TAILS) bones[BONE.tail + i]?.rotateY(shake(0.24 + i * 0.05) * 0.26);

    const { middle, top } = this.#ground;
    this.at.copy(this.spot(t));
    const off = Math.max(0, Math.abs(this.at.x - middle[0]) - 6.8);
    const low = this.at.z > middle[1] + this.#ground.half ? 0 : soft(1, 0, off);
    this.at.y = leap * 0.95 + top * low;
    group.scale.setScalar(BIG / 100);
    group.position.copy(this.at);
    group.rotation.set(-turn * speed * 0.02 * run, yaw, 0, "YXZ");
    const late = t > this.#back - 0.55;
    u.fur.value = late
      ? 1 - soft(this.#back - 0.5, this.#back + 0.12, t)
      : soft(WHEN.fur, WHEN.furred, t) * 0.999;
    u.there.value = late
      ? 1 - soft(this.#back + 0.1, this.#back + 0.75, t)
      : soft(WHEN.lift + 0.85, WHEN.body + 0.25, t);
    group.visible = u.there.value > 0.001;
    this.#fox.settle();
    this.#fly(t, late);
    this.#dust(t);
    this.#darken(gl);
  }

  /** The stones between the floor and the body. */
  #fly(t: number, late: boolean) {
    const from = this.#back + 0.1;
    this.#tiles.visible = late ? t > from - 0.05 && t < this.end : t > 0.2 && t < WHEN.body + 0.6;
    if (!this.#tiles.visible) return;
    const { floor, bodyN, tS, tW } = this.#blob;
    const { at, top, unit } = this.#ground;
    const go = this.#tiles.geometry.getAttribute("go") as InstancedBufferAttribute;
    const { bones, boneInverses } = this.#fox.skin.skeleton;
    const moved = bones.map((b, i) =>
      new Matrix4().multiplyMatrices(b.matrixWorld, boneInverses[i] as Matrix4),
    );
    const [a, b, n, p, up, size] = Array.from({ length: 6 }, () => new Vector3()) as [
      Vector3,
      Vector3,
      Vector3,
      Vector3,
      Vector3,
      Vector3,
    ];
    up.set(0, 1, 0);
    const [m, q, flat, turned] = [new Matrix4(), new Quaternion(), new Quaternion(), new Quaternion()];
    // Once the body is there, nobody needs the stones that became it.
    const gone = late ? 1 : 1 - soft(WHEN.body, WHEN.body + 0.35, t);
    for (let i = 0; i < this.#count; i++) {
      const wait = this.#delay[i] as number;
      const k = late
        ? 1 - soft(0, 1, (t - from - (0.82 - wait) * 1.35) / 0.95)
        : soft(0, 1, (t - WHEN.lift - wait * 0.72) / 0.95);
      const [x, z] = at((floor[i * 2] as number) / 300, (floor[i * 2 + 1] as number) / 300);
      a.set(x, top + 0.012, z);
      b.setScalar(0);
      n.setScalar(0);
      for (let j = 0; j < 4; j++) {
        const much = (tW[i * 4 + j] as number) / 255;
        const bone = moved[tS[i * 4 + j] as number];
        if (!much || !bone) continue;
        b.addScaledVector(
          p.set(this.#body(i, 0), this.#body(i, 1), this.#body(i, 2)).applyMatrix4(bone),
          much,
        );
        p.set(bodyN[i * 3] as number, bodyN[i * 3 + 1] as number, bodyN[i * 3 + 2] as number);
        n.addScaledVector(p.transformDirection(bone), much);
      }
      const [spin, high] = [chance(i, 2) * 6.28, Math.sin(Math.PI * k)];
      const e = k * k * (3 - 2 * k);
      p.lerpVectors(a, b, e);
      p.y += high * (0.35 + chance(i, 3) * 0.75);
      p.x += Math.cos(spin + k * 5) * high * 0.22;
      p.z += Math.sin(spin + k * 5) * high * 0.22;
      flat.setFromAxisAngle(up, spin);
      turned.setFromUnitVectors(up, n.normalize()).multiply(flat);
      q.slerpQuaternions(flat, turned, e);
      if (high > 0.02)
        q.multiply(turned.setFromAxisAngle(n.copy(p).sub(a).normalize(), high * 2.4 * (chance(i, 3) - 0.5)));
      const wide = unit * 0.235 * (1 - e) + 0.052 * e;
      size.set(wide, wide * (1 - 0.3 * e), wide);
      if (k > 0.995) size.multiplyScalar(gone);
      this.#tiles.setMatrixAt(i, m.compose(p, q, size));
      go.setX(i, k);
    }
    this.#tiles.instanceMatrix.needsUpdate = true;
    go.needsUpdate = true;
  }
  /** Crumbs of light: off the coat when it shakes, and from under the feet while it runs. */
  #dust(t: number) {
    const [m, q, e, p, size] = [new Matrix4(), new Quaternion(), new Euler(), new Vector3(), new Vector3()];
    const [x, z] = this.#ground.middle;
    this.#crumbs.visible = t > WHEN.shake && t < this.end;
    if (!this.#crumbs.visible) return;
    for (let i = 0; i < CRUMBS; i++) {
      const r = (k: number) => chance(i, k);
      let life = -1;
      let wide = 0.05;
      if (i < 90) {
        life = (t - WHEN.shake - 0.12 - r(1) * 0.6) / (0.55 + r(2) * 0.4);
        const [a, d] = [r(3) * 6.28, 0.35 + life * (0.7 + r(4) * 0.9)];
        p.set(
          x + (r(5) - 0.5) * 2.6 + Math.cos(a) * d * 0.5,
          0.75 + r(6) * 0.6 + life * 0.5 - life * life * 1.1,
          z + Math.sin(a) * d,
        );
        wide *= 0.5 + r(7);
      } else {
        const each = 1.15;
        const k = Math.floor(t / each - r(1));
        const since = (k + r(1)) * each;
        if (since > WHEN.go + 0.15 && since < this.#back - 0.1) {
          life = (t - since) / 0.95;
          p.copy(this.spot(since));
          p.x += (r(3 + k) - 0.5) * 1.1;
          p.y = 0.1 + Math.sin(Math.PI * Math.min(1, life * 1.2)) * (0.18 + r(5) * 0.4);
          p.z += (r(4 + k) - 0.5) * 1.1;
          wide *= 0.4 + r(7);
        }
      }
      size.setScalar(life > 0 && life < 1 ? wide * (1 - life) + 1e-5 : 1e-5);
      q.setFromEuler(e.set(r(8) * 6 + t * 5, r(9) * 6, t * 4));
      this.#crumbs.setMatrixAt(i, m.compose(p, q, size));
    }
    this.#crumbs.instanceMatrix.needsUpdate = true;
  }
  /** Its shadow, as it is seen from the sun, on the ground under it. */
  #darken(gl?: WebGLRenderer) {
    const { group, skin, u } = this.#fox;
    const eye = this.#eye;
    eye.position.copy(this.at).addScaledVector(this.#sun, 12);
    eye.lookAt(this.at);
    eye.updateMatrixWorld(true);
    const { m, much } = this.#shade.material.uniforms as { m: { value: Matrix4 }; much: { value: number } };
    m.value.copy(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    much.value = this.#fox.u.inked?.value ? 0.22 : 0.5;
    much.value *= u.there.value;
    this.#shade.position.set(this.at.x, this.#ground.top + 0.014, this.at.z);
    this.#shade.visible = u.there.value > 0.02;
    if (!gl || !this.#shade.visible) return;
    const [was, colour, clear] = [skin.material, gl.getClearColor(new Color()), gl.getClearAlpha()];
    const home = group.parent;
    const others = group.children.filter((o) => o instanceof Mesh && o !== skin);
    const alone = new Scene();
    skin.material = this.#black;
    // The locks of hair are lost in the soft edge of the shadow, so only the skin is drawn.
    skin.geometry.setDrawRange(0, this.#blob.bare);
    for (const o of others) o.visible = false;
    alone.add(group);
    gl.setRenderTarget(this.#shadow);
    gl.setClearColor(0, 1);
    gl.clear();
    gl.render(alone, eye);
    gl.setRenderTarget(null);
    gl.setClearColor(colour, clear);
    for (const o of others) o.visible = true;
    skin.material = was;
    skin.geometry.setDrawRange(0, Number.POSITIVE_INFINITY);
    home?.add(group);
  }
  dispose() {
    this.#fox.dispose();
    for (const o of [this.#tiles, this.#crumbs, this.#shade]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    this.#tiles.dispose();
    this.#crumbs.dispose();
    this.#black.dispose();
    this.#shadow.dispose();
  }
}
const cast = (map: WebGLRenderTarget["texture"], inked: boolean) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    uniforms: { map: { value: map }, m: { value: new Matrix4() }, much: { value: 0 } },
    vertexShader: /* glsl */ `
uniform mat4 m;
varying vec2 vU;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vU = (m * at).xy * 0.5 + 0.5;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D map;
uniform float much;
varying vec2 vU;
void main() {
  if (min(vU.x, vU.y) < 0.02 || max(vU.x, vU.y) > 0.98) discard;
  float a = 0.0;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) a += texture2D(map, vU + vec2(i, j) * 0.0045).r;
  gl_FragColor = vec4(${inked ? "vec3(0.07)" : "0.10, 0.08, 0.24"}, a / 25.0 * much);
}`,
  });
