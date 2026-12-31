import {
  BackSide,
  Bone,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Euler,
  Group,
  type IUniform,
  type Material,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  type Texture,
  Vector3,
} from "three";
import type { Blob3D } from "../street/load";
import { type Joint, type Pose, Solver } from "./motion";
import { plain } from "./stones";

/** Its shape is in hundredths of a centimetre. */
const FINE = 0.01;
export interface FoxPaint {
  /** Towards the sun. */
  sun: Vector3;
  bright: string;
  dim: string;
  rim: string;
  inked: boolean;
}
/** The light of the day on the fox, and on the stones that fly. */
export const LIT = /* glsl */ `
uniform vec3 sun, bright, dim, rim;
uniform float inked;
vec3 light(vec3 c, vec3 n, vec3 v) {
  float d = dot(n, sun);
  float lit = smoothstep(-0.12, 0.22, d) * 0.75 + smoothstep(0.35, 0.75, d) * 0.25;
  if (inked > 0.5) {
    // Pencil: only how dark it is.
    float l = dot(c, vec3(0.30, 0.59, 0.11));
    return vec3(mix(0.62, 1.0, lit) * mix(0.35, 1.0, smoothstep(0.08, 0.62, l)));
  }
  vec3 o = c * mix(dim, bright, lit);
  return o + rim * pow(1.0 - max(0.0, dot(n, v)), 3.2) * smoothstep(-0.1, 0.5, d + 0.25) * 0.55;
}`;
const vertex = (more = "") => /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN, vAt, vIs;
varying vec2 vU;
/** From its tail, 0, to its nose, 1. */
varying float vLong;
void main() {
  vU = uv;
  vIs = position * ${FINE};
  vLong = (vIs.x + 61.5) / 104.0;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position * ${FINE};
  ${more}
  #include <skinning_vertex>
  vec4 at = modelMatrix * vec4(transformed, 1.0);
  vAt = at.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal);
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
/** It comes and goes from its nose to its tail, with a ragged edge. */
const COMES = /* glsl */ `
uniform float there, fur;
varying vec3 vIs;
varying float vLong;
float dot3(vec3 p) { return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.7))) * 43758.5); }
float cloud(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), w = mix(1.0 - f, f, o);
    a += dot3(i + o) * w.x * w.y * w.z;
  }
  return a;
}
bool away() { return there < 1.0 && cloud(vIs * 0.5 + 3.0) * 0.35 + (1.0 - vLong) * 0.65 > there * 1.02; }`;

/** The living fox: a body on joints, with fur and with stones, and what changes from one to the other. */
export class Fox {
  readonly group = new Group();
  readonly bones: Bone[];
  readonly skin: SkinnedMesh;
  /** How much of it wears its fur, how much of it is there, and the light. */
  readonly u: Record<"fur" | "there", IUniform<number>> & Record<string, IUniform>;
  readonly #solver: Solver;
  readonly #rest: Vector3[];
  readonly #skeleton: Skeleton;
  readonly #turn = new Euler();

  constructor(blob: Blob3D, maps: { coat: Texture; stone: Texture; eye: Texture }, paint: FoxPaint) {
    const joints = blob.joints as Joint[];
    this.#solver = new Solver(joints);
    this.bones = joints.map(() => new Bone());
    this.#rest = joints.map(([, parent, at]) =>
      new Vector3(...at).sub(new Vector3(...(joints[parent]?.[2] ?? [0, 0, 0]))),
    );
    joints.forEach(([, parent], i) => {
      const bone = this.bones[i] as Bone;
      bone.position.copy(this.#rest[i] as Vector3);
      this.bones[parent]?.add(bone);
    });
    this.group.add(this.bones[0] as Bone);
    this.#skeleton = new Skeleton(
      this.bones,
      joints.map(([, , [x, y, z]]) => new Matrix4().makeTranslation(-x, -y, -z)),
    );
    const colour = (hex: string) => ({ value: new Vector3(...plain(hex)) });
    this.u = {
      fur: { value: 1 },
      there: { value: 1 },
      sun: { value: paint.sun },
      bright: colour(paint.bright),
      dim: colour(paint.dim),
      rim: colour(paint.rim),
      inked: { value: paint.inked ? 1 : 0 },
      map: { value: maps.coat },
      stone: { value: maps.stone },
      eye: { value: maps.eye },
    };
    const body = shape(blob, "");
    this.skin = this.#dress(
      body,
      new ShaderMaterial({
        uniforms: this.u,
        side: DoubleSide,
        vertexShader: vertex(),
        fragmentShader: COAT,
      }),
    );
    // Around the skin alone: the locks of hair break its line as they are.
    const edge = new BufferGeometry().setIndex(body.index);
    for (const [name, points] of Object.entries(body.attributes)) edge.setAttribute(name, points);
    edge.setDrawRange(0, blob.bare as number);
    const outline = this.#dress(
      edge,
      new ShaderMaterial({
        uniforms: this.u,
        side: BackSide,
        vertexShader: vertex(`transformed += objectNormal * ${paint.inked ? "0.42" : "0.26"};`),
        fragmentShader: `${COMES}
void main() { if (away()) discard; gl_FragColor = vec4(${paint.inked ? "vec3(0.07)" : "0.17, 0.08, 0.09"}, 1.0); }`,
      }),
    );
    outline.renderOrder = -0.5;
    const eyes = this.#dress(
      shape(blob, "E"),
      new ShaderMaterial({
        uniforms: this.u,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader: vertex(),
        fragmentShader: /* glsl */ `
uniform sampler2D eye;
uniform float fur, inked;
varying vec2 vU;
void main() {
  vec4 t = texture2D(eye, vU);
  if (inked > 0.5) t.rgb = vec3(dot(t.rgb, vec3(0.30, 0.59, 0.11)));
  gl_FragColor = vec4(t.rgb, t.a * smoothstep(0.86, 0.93, fur));
}`,
      }),
    );
    eyes.renderOrder = 2;
  }
  #dress(shape: BufferGeometry, material: Material) {
    const mesh = new SkinnedMesh(shape, material);
    mesh.bind(this.#skeleton, new Matrix4());
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }
  pose(p: Pose) {
    this.#solver.solve(p);
    const { turns } = this.#solver;
    this.bones.forEach((bone, i) => {
      bone.quaternion.setFromEuler(
        this.#turn.set(0, turns[i * 2 + 1] as number, turns[i * 2] as number, "ZYX"),
      );
    });
    const [root] = this.bones as [Bone];
    root.position.copy(this.#rest[0] as Vector3);
    root.position.x += p.x;
    root.position.y += p.y;
  }
  /** After it was moved: where every joint takes what hangs on it. */
  settle() {
    this.group.updateMatrixWorld(true);
    this.#skeleton.update();
  }
  dispose() {
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      (o.material as Material).dispose();
    });
    this.#skeleton.dispose();
    for (const k of ["map", "stone", "eye"]) (this.u[k] as IUniform<Texture>).value.dispose();
  }
}
/** What was packed by model/fox/pack.py: the body, and with "E" its eyes. */
function shape(blob: Blob3D, of: "" | "E") {
  const g = new BufferGeometry();
  const put = (name: string, key: string, size: number, normalized = false) =>
    g.setAttribute(name, new BufferAttribute(blob[of + key] as Int16Array, size, normalized));
  put("position", "V", 4);
  put("normal", "N", 4, true);
  put("uv", "U", 2, true);
  put("skinIndex", "S", 4);
  put("skinWeight", "W", 4, true);
  g.setIndex(new BufferAttribute(blob[`${of}F`] as Uint16Array, 1));
  return g;
}
const COAT = /* glsl */ `
uniform sampler2D map, stone;
varying vec3 vN, vAt;
varying vec2 vU;
${LIT}
${COMES}
void main() {
  if (away()) discard;
  float at = vLong + (cloud(vIs * 0.22) - 0.5) * 0.16, go = fur * 1.3 - 0.15;
  float k = smoothstep(go + 0.012, go - 0.012, at);
  vec3 n = normalize(vN), v = normalize(cameraPosition - vAt);
  if (dot(n, v) < 0.0 && !gl_FrontFacing) n = -n;
  vec3 o = light(mix(texture2D(stone, vU).rgb, texture2D(map, vU).rgb, k), n, v);
  if (inked < 0.5) {
    // Stone catches the light on its small faces, and where it becomes fur it glows.
    o += (1.0 - k) * pow(max(0.0, dot(reflect(-sun, n), v)), 18.0) * 0.28;
    o += vec3(1.0, 0.72, 0.3) * smoothstep(0.085, 0.0, abs(at - go)) * step(0.001, fur) * step(fur, 0.999) * 1.15;
  }
  gl_FragColor = vec4(o, 1.0);
}`;
