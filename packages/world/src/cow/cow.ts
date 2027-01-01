import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  EqualStencilFunc,
  Group,
  IncrementStencilOp,
  Matrix3,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  type Texture,
  Vector3,
} from "three";
import type { Paint } from "../characters";
import { unpack } from "../street/load";
import { SUN } from "../street/sun";
import type { Pose } from "./act";

type Point = [x: number, y: number, z: number];
/** What the file tells besides the points: where her joints are, and which part of the shape is which face. */
interface File3D {
  /** Half of each point, so that two metres fit in, and how thick the line is there. */
  positions: Int16Array;
  normals: Int8Array;
  uvs: Uint16Array;
  bones: Uint8Array;
  weights: Uint8Array;
  tones: Uint8Array;
  index: Uint16Array;
  faces: Record<Face | "all", [from: number, count: number]>;
  eyes: { c: Point; r: number }[];
  muzzle: { at: [x: number, y: number]; size: Point };
  size: number;
  names: Record<string, number>;
  joints: {
    body: Point;
    neck: Point;
    head: Point;
    jaw: Point;
    tongue: Point;
    crown: Point;
    earL: Point;
    earR: Point;
    tail: Point[];
    legs: [hip: Point, knee: Point, ankle: Point, sole: Point][];
  };
}
/** Lids that are open, half shut, low, or shut in a smile, and the line of a mouth that is shut. */
type Face = "open" | "half" | "low" | "happy" | "shut";

/** How thick the line around her is, in metres. */
const LINE = { painted: 0.0062, inked: 0.011 };
const BONES = 26;
/** How her legs are folded in the air: ahead, up, and how the hoof is turned. */
const TUCK = [
  [0.1, 0.28, -0.6],
  [0.14, 0.22, -0.4],
  [-0.14, 0.22, -0.5],
  [-0.1, 0.28, -0.6],
] as const;
/** How much each joint of the tail takes of what the tail does: down, turned, and to its side. */
const TAIL = [
  [0.75, 0.35, 0.3],
  [0.45, 0.2, 0.25],
  [0.35, 0.2, 0.3],
  [0.3, 0.2, 0.35],
  [0.3, 0.25, 0.45],
] as const;

const boned = /* glsl */ `
attribute vec4 bone, weight, shape;
uniform mat4 bones[${BONES}];
mat4 held() {
  return bones[int(bone.x)] * weight.x + bones[int(bone.y)] * weight.y + bones[int(bone.z)] * weight.z
    + bones[int(bone.w)] * weight.w;
}`;
/** Paper where it is light, and a wash of ink where it is dark: the same as on the characters. */
export const inking = /* glsl */ `
vec3 inkOf(vec3 c, float lit) {
  float g = dot(c, vec3(0.3, 0.6, 0.1));
  float wash = smoothstep(0.006, 0.05, g) * 0.42 + smoothstep(0.05, 0.42, g) * 0.58;
  return vec3(mix(0.03, 1.0, wash) * mix(0.5, 1.0, lit));
}`;
const coatVertex = /* glsl */ `${boned}
attribute vec4 tone;
varying vec2 vUv;
varying vec4 vTone;
varying vec3 vNormal, vWorld;
void main() {
  vUv = uv;
  vTone = tone;
  mat4 m = held();
  vNormal = mat3(modelMatrix) * mat3(m) * normal;
  vec4 at = modelMatrix * m * vec4(shape.xyz * 2.0, 1.0);
  vWorld = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
const coatFragment = /* glsl */ `
uniform sampler2D map;
uniform vec3 sun, sunColor, shade, edge;
uniform float inked;
varying vec2 vUv;
/** How open to the sky it is, how much sun gets there, how much it is bare skin, and whether it is only a line. */
varying vec4 vTone;
varying vec3 vNormal, vWorld;
${inking}
void main() {
  vec3 c = pow(texture2D(map, vUv).rgb, vec3(2.2));
  if (vTone.w > 0.5) c = vec3(0.0063, 0.0025, 0.0033);
  else {
    vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 v = normalize(cameraPosition - vWorld);
    float d = dot(n, sun);
    float w = fwidth(d) + 0.045;
    float lit = smoothstep(-0.02 - w, 0.10 + w, d) * smoothstep(0.25, 0.70, vTone.y);
    if (inked > 0.5) c = inkOf(c, lit);
    else {
      float bare = vTone.z;
      vec3 light = mix(mix(shade, shade * vec3(1.06, 0.90, 0.86), bare), sunColor, lit);
      // The light goes round a full shape, and the grass comes back from below.
      light *= mix(0.86, 1.07, smoothstep(-0.5, 0.95, d));
      light += vec3(0.09, 0.135, 0.027) * max(-n.y, 0.0) * vTone.x;
      light += vec3(0.05, 0.08, 0.13) * max(n.y, 0.0) * (1.0 - lit);
      light *= mix(vec3(0.38, 0.30, 0.36), vec3(1.0), smoothstep(0.0, 0.95, vTone.x));
      c *= light;
      float rim = 1.0 - max(0.0, dot(n, v));
      c += edge * smoothstep(0.60, 0.76, rim) * smoothstep(0.0, 0.4, d) * lit * (c * 1.1 + 0.02);
      float shine = pow(max(dot(n, normalize(sun + v)), 0.0), mix(18.0, 46.0, bare));
      c += bare * 0.16 * smoothstep(0.25, 0.5, shine) * lit * vec3(1.0, 0.95, 0.86);
    }
    if (!gl_FrontFacing) c *= 0.4;
  }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
/** The line around her: she herself, a little bigger and inside out. The file says how thick it is on each part. */
const lineVertex = /* glsl */ `${boned}
uniform float wide;
void main() {
  mat4 m = held();
  vec4 view = modelViewMatrix * (m * vec4(shape.xyz * 2.0, 1.0) + vec4(normalize(mat3(m) * normal) * wide * shape.w, 0.0));
  view.z -= 0.002;
  // A part without a line isn't drawn once more.
  gl_Position = shape.w < 0.05 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * view;
}`;
export const inkOnly = /* glsl */ `
uniform vec3 ink;
void main() {
  gl_FragColor = vec4(ink, 1.0);
  #include <colorspace_fragment>
}`;
const fallenVertex = /* glsl */ `${boned}
uniform vec3 sun;
void main() {
  vec4 at = modelMatrix * held() * vec4(shape.xyz * 2.0, 1.0);
  at.xyz -= sun * (max(0.0, at.y - 0.018) / sun.y);
  at.y = 0.018;
  gl_Position = shape.w < 0.05 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * at;
}`;
const eyeVertex = /* glsl */ `
varying vec3 vNormal, vWorld;
void main() {
  vNormal = normalize(position);
  vec4 at = modelMatrix * vec4(position, 1.0);
  vWorld = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
const eyeFragment = /* glsl */ `
uniform vec3 ahead, up;
uniform float inked;
varying vec3 vNormal, vWorld;
vec3 light(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  vec3 n = normalize(vNormal);
  vec3 right = normalize(cross(up, ahead)), top = cross(ahead, right);
  vec2 a = vec2(dot(n, right), dot(n, top));
  float r = dot(n, ahead) > 0.0 ? length(a) : 2.0;
  float w = fwidth(r) + 0.004;
  vec3 c = mix(vec3(0.985, 0.97, 0.95), vec3(0.72, 0.70, 0.80), smoothstep(0.10, 0.62, a.y));
  c *= mix(1.0, 0.80, smoothstep(0.75, 1.0, r));
  float turn = atan(a.y, a.x);
  float rays = 0.5 + 0.5 * sin(turn * 34.0 + sin(turn * 9.0) * 2.0);
  vec3 iris = mix(vec3(0.357, 0.200, 0.125), vec3(0.753, 0.478, 0.243), smoothstep(0.45, -0.62, a.y));
  iris *= 0.86 + 0.22 * rays * smoothstep(0.30, 0.60, r);
  iris *= mix(1.0, 0.30, smoothstep(0.54, 0.68, r)) * mix(0.45, 1.0, smoothstep(0.55, 0.0, a.y));
  c = mix(c, iris, smoothstep(0.70 + w, 0.70 - w, r));
  c = light(mix(c, vec3(0.055, 0.030, 0.040), smoothstep(0.42 + w, 0.42 - w, r)));
  if (inked > 0.5) c = vec3(smoothstep(0.02, 0.5, dot(c, vec3(0.3, 0.6, 0.1))));
  // Two lights in it, always on the side of whoever looks.
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 vr = normalize(cross(vec3(0.0, 1.0, 0.0), v)), vu = cross(v, vr);
  vec2 e = vec2(dot(n, vr), dot(n, vu));
  c = mix(c, vec3(1.0), smoothstep(0.185 + w, 0.185 - w, length((e - vec2(-0.26, 0.34)) / vec2(1.0, 1.1))));
  c = mix(c, vec3(1.0), 0.85 * smoothstep(0.085 + w, 0.085 - w, length(e - vec2(0.24, -0.26))));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

/** The ink of a line, as on the characters. */
export const inkOf = (paint: Paint) => new Color(paint.inked ? "#111111" : "#1d1420");
/** What falls away from the sun stays one even shade together with the shadows of the characters. */
export const fallen = (paint: Paint, vertexShader: string, more: ShaderMaterial["uniforms"] = {}) =>
  new ShaderMaterial({
    uniforms: { sun: { value: sunOf(paint) }, dark: { value: paint.shadow }, ...more },
    vertexShader,
    fragmentShader: "uniform float dark;\nvoid main() { gl_FragColor = vec4(0.04, 0.05, 0.1, dark); }",
    transparent: true,
    depthWrite: false,
    stencilWrite: true,
    stencilFunc: EqualStencilFunc,
    stencilRef: 0,
    stencilZPass: IncrementStencilOp,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
export const sunOf = (paint: Paint) => (paint.light ?? SUN).clone().normalize();

const point = (p: Point) => new Vector3(...p);
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const turn = (axis: Vector3, by: number) => new Quaternion().setFromAxisAngle(axis, by);
/** Turns, and perhaps squeezes, around a point, which then comes to another one. */
function about(p: Vector3, by: Quaternion, to = p, squeeze?: Vector3) {
  const m = new Matrix4().makeTranslation(to).multiply(new Matrix4().makeRotationFromQuaternion(by));
  if (squeeze) m.scale(squeeze);
  return m.multiply(new Matrix4().makeTranslation(-p.x, -p.y, -p.z));
}
/** A bone that went from `a0` to `b0` goes from `a` to `b` now, and is as long as it has to be. */
function between(a0: Vector3, b0: Vector3, a: Vector3, b: Vector3, by: Quaternion) {
  const was = b0.clone().sub(a0);
  const is = b.clone().sub(a);
  const more = is.length() / was.length() - 1;
  const { x, y, z } = was.normalize();
  const way = new Quaternion().setFromUnitVectors(was.clone().applyQuaternion(by), is.normalize());
  const long = new Matrix4().set(
    1 + more * x * x,
    more * x * y,
    more * x * z,
    0,
    more * x * y,
    1 + more * y * y,
    more * y * z,
    0,
    more * x * z,
    more * y * z,
    1 + more * z * z,
    0,
    0,
    0,
    0,
    1,
  );
  return new Matrix4()
    .makeTranslation(a)
    .multiply(new Matrix4().makeRotationFromQuaternion(way.multiply(by)))
    .multiply(long)
    .multiply(new Matrix4().makeTranslation(-a0.x, -a0.y, -a0.z));
}

/** The cow of the fields. Her head is along x, and she stands on the ground. */
export class Cow {
  readonly group = new Group();
  /** Where her head and her jaw are now, for what she holds in her mouth. */
  readonly head = new Matrix4();
  readonly jaw = new Matrix4();
  #file: File3D;
  #bones: Matrix4[];
  #faces: Mesh[] = [];
  #mouth: Mesh;
  #eyes: { ball: Mesh; line: Mesh; at: Vector3; side: 1 | -1; ahead: Vector3; up: Vector3 }[] = [];
  #materials: ShaderMaterial[] = [];
  #shapes: BufferGeometry[] = [];
  #coat: Texture;

  constructor(file: ArrayBuffer, coat: Texture, paint: Paint) {
    const f = unpack(file) as unknown as File3D;
    this.#file = f;
    this.#coat = coat;
    this.#bones = Array.from({ length: BONES }, () => new Matrix4());
    const bones = { value: this.#bones };
    const inked = { value: paint.inked ? 1 : 0 };
    const make = (m: ShaderMaterial) => {
      this.#materials.push(m);
      return m;
    };
    const skin = make(
      new ShaderMaterial({
        uniforms: {
          bones,
          inked,
          map: { value: coat },
          sun: { value: sunOf(paint) },
          sunColor: { value: new Color(paint.sun).multiplyScalar(1.06) },
          shade: { value: new Color(paint.shade) },
          edge: { value: new Color(paint.edge) },
        },
        vertexShader: coatVertex,
        fragmentShader: coatFragment,
      }),
    );
    const wide = paint.inked ? LINE.inked : LINE.painted;
    const ink = { value: inkOf(paint) };
    const line = make(
      new ShaderMaterial({
        side: BackSide,
        uniforms: { bones, ink, wide: { value: wide } },
        vertexShader: lineVertex,
        fragmentShader: inkOnly,
      }),
    );
    const dark = make(fallen(paint, fallenVertex, { bones }));
    const add = (part: Face | "all", ...materials: ShaderMaterial[]) => {
      const g = this.#shape(part);
      return materials.map((m) => {
        const mesh = new Mesh(g, m);
        if (m === dark) mesh.renderOrder = 2;
        this.group.add(mesh);
        return mesh;
      });
    };
    add("all", skin, line, dark);
    for (const face of ["open", "half", "low", "happy"] as const)
      for (const mesh of add(face, skin, line)) {
        mesh.name = face;
        this.#faces.push(mesh);
      }
    this.#mouth = add("shut", skin)[0] as Mesh;

    f.eyes.forEach(({ c, r }, i) => {
      const g = new SphereGeometry(r, 26, 18);
      this.#shapes.push(g);
      const [ahead, up] = [new Vector3(), new Vector3()];
      const ball = new Mesh(
        g,
        make(
          new ShaderMaterial({
            uniforms: { inked, ahead: { value: ahead }, up: { value: up } },
            vertexShader: eyeVertex,
            fragmentShader: eyeFragment,
          }),
        ),
      );
      const around = new Mesh(
        g,
        make(
          new ShaderMaterial({
            side: BackSide,
            uniforms: { ink, wide: { value: wide * 0.55 } },
            vertexShader: hullVertex,
            fragmentShader: inkOnly,
          }),
        ),
      );
      this.group.add(ball, around);
      this.#eyes.push({ ball, line: around, at: point(c), side: i ? -1 : 1, ahead, up });
    });
  }
  /** The points are the same for every part, and only what is drawn of them isn't. */
  #shape(part: Face | "all") {
    const f = this.#file;
    const g = new BufferGeometry();
    const first = this.#shapes[0];
    const { shape, normal, uv, bone, weight, tone } = first?.attributes ?? {
      shape: new BufferAttribute(f.positions, 4, true),
      normal: new BufferAttribute(f.normals, 4, true),
      uv: new BufferAttribute(f.uvs, 2, true),
      bone: new BufferAttribute(f.bones, 4),
      weight: new BufferAttribute(f.weights, 4, true),
      tone: new BufferAttribute(f.tones, 4, true),
    };
    for (const [name, a] of Object.entries({ shape, normal, uv, bone, weight, tone }))
      g.setAttribute(name, a as BufferAttribute);
    g.setIndex(first?.index ?? new BufferAttribute(f.index, 1));
    g.setDrawRange(...f.faces[part]);
    // She bends and jumps, and all of that is inside.
    g.boundingSphere = new Sphere(new Vector3(0, 0.75, 0), 1.6);
    this.#shapes.push(g);
    return g;
  }

  /** Where something is in her mouth: ahead, up and to her left, each from the middle of her muzzle and as big as it. */
  mouth(x = 1, y = -0.55, z = 0) {
    const { muzzle, size, joints } = this.#file;
    return new Vector3(
      (muzzle.at[0] + muzzle.size[0] * x) * size,
      (muzzle.at[1] + muzzle.size[1] * y) * size,
      muzzle.size[2] * z * size,
    ).add(point(joints.head));
  }

  pose(p: Pose) {
    const { joints, names } = this.#file;
    const bones = this.#bones;
    const put = (name: string, m: Matrix4) => bones[names[name] as number]?.copy(m);
    const by = turn(Z, p.pitch).multiply(turn(X, p.roll));
    const thin = p.squeeze ** -0.5;
    const [body0, head0, neck0] = [point(joints.body), point(joints.head), point(joints.neck)];
    const at = body0.clone().add(new Vector3(p.x, p.up, 0));
    const body = about(body0, by, at, new Vector3(thin, p.squeeze, thin));
    put("body", body);

    const headAt = head0
      .clone()
      .sub(body0)
      .add(new Vector3(p.hx, p.hy + (p.squeeze - 1) * 0.35 * body0.y, p.hz))
      .applyQuaternion(by)
      .add(at);
    const headBy = by.clone().multiply(turn(Y, p.yaw)).multiply(turn(Z, -p.nod)).multiply(turn(X, p.tilt));
    const head = this.head.copy(about(head0, headBy, headAt));
    put("head", head);
    const nape = head0.clone().addScaledVector(new Vector3(-0.09, -0.07, 0), this.#file.size);
    put("neck", between(neck0, nape, neck0.clone().applyMatrix4(body), nape.clone().applyMatrix4(head), by));
    const on = (m: Matrix4) => head.clone().multiply(m);
    const jaw0 = point(joints.jaw);
    this.jaw.copy(
      on(
        about(
          jaw0,
          turn(Z, -0.42 * (p.mouth - 0.35)).multiply(turn(Y, -p.side * 2.2)),
          jaw0.clone().setZ(jaw0.z + p.side),
        ),
      ),
    );
    put("jaw", this.jaw);
    const out = share01((p.mouth - 0.1) / 0.22) * (p.chews ? 0 : 1) + 0.02;
    const tongue0 = point(joints.tongue);
    put(
      "tongue",
      this.jaw
        .clone()
        .multiply(
          about(
            tongue0,
            turn(Z, (1 - out) * 0.1),
            tongue0.clone().add(new Vector3(-0.05 * (1 - out), -0.012 * (1 - out), 0)),
            new Vector3(out, 0.35 + 0.65 * out, 0.5 + 0.5 * out),
          ),
        ),
    );
    put("earL", on(about(point(joints.earL), turn(X, (p.ears + p.earL) * 0.8))));
    put("earR", on(about(point(joints.earR), turn(X, -(p.ears + p.earR) * 0.8))));
    put("fringe", on(about(point(joints.crown), turn(Z, p.fringeZ).multiply(turn(X, p.fringeX)))));
    put("brow", on(new Matrix4().makeTranslation(p.brow * 0.2, p.brow, 0)));

    let m = body.clone();
    TAIL.forEach(([low, round, side], i) => {
      const q = turn(Z, -(p.tail * low + p.curl * i * 0.16))
        .multiply(turn(Y, p.wag * round))
        .multiply(turn(X, p.wag * side));
      m = m.clone().multiply(about(point(joints.tail[i] as Point), q));
      put(i < 4 ? `tail${i}` : "tuft", m);
    });
    for (let i = 0; i < 4; i++) this.#leg(i, p, body, by, put);
    this.#look(p);
  }
  /** The hoof goes where it belongs, and the knee follows. */
  #leg(i: number, p: Pose, body: Matrix4, by: Quaternion, put: (name: string, m: Matrix4) => unknown) {
    const [hip0, knee0, ankle0, sole0] = (this.#file.joints.legs[i] as Point[]).map(point) as [
      Vector3,
      Vector3,
      Vector3,
      Vector3,
    ];
    const front = i < 2;
    const hip = hip0.clone().applyMatrix4(body);
    const foot = p.feet[i] as readonly [number, number, number];
    const tuck = TUCK[i] as readonly [number, number, number];
    const long = hip0.y - sole0.y;
    const flies = new Vector3(sole0.x - hip0.x + tuck[0], -long * (1 - tuck[1]), (sole0.z - hip0.z) * 0.5)
      .applyQuaternion(by)
      .add(hip);
    const sole = sole0
      .clone()
      .add(new Vector3(foot[0], foot[1], 0))
      .lerp(flies, p.air);
    const footBy = new Quaternion()
      .slerp(by, p.air)
      .multiply(turn(Z, foot[2] * (1 - p.air) + tuck[2] * p.air));
    const ankle = ankle0.clone().sub(sole0).applyQuaternion(footBy).add(sole);
    // Both halves of a leg are taken as equally long. What is left over goes to the knee.
    const half = (knee0.distanceTo(hip0) + ankle0.distanceTo(knee0)) / 2;
    const high = (d: number) => Math.sqrt(Math.max(half * half - (d * d) / 4, 0));
    const way = ankle.clone().sub(hip);
    const far = way.length();
    way.normalize();
    const way0 = ankle0.clone().sub(hip0);
    const off = knee0.clone().sub(hip0);
    const share = off.dot(way0) / way0.lengthSq();
    off.addScaledVector(way0, -share);
    const more = Math.max(0, high(far) - high(way0.length()));
    const bends = new Vector3(front ? 1 : -1, 0, 0).applyQuaternion(by);
    bends.addScaledVector(way, -bends.dot(way)).normalize();
    const knee = hip
      .clone()
      .addScaledVector(way, far * share)
      .add(off.multiplyScalar(Math.exp(-more / 0.05)))
      .addScaledVector(bends, more);
    put(`leg${i}a`, between(hip0, knee0, hip, knee, by));
    put(`leg${i}b`, between(knee0, ankle0, knee, ankle, by));
    put(`leg${i}c`, about(ankle0, footBy, ankle));
  }
  #look(p: Pose) {
    const face: Face = p.happy ? "happy" : p.eye > 0.8 ? "open" : p.eye > 0.45 ? "half" : "low";
    for (const mesh of this.#faces) mesh.visible = mesh.name === face;
    this.#mouth.visible = p.mouth < 0.07;
    this.group.updateMatrixWorld(true);
    const world = new Matrix3().setFromMatrix4(this.group.matrixWorld.clone().multiply(this.head));
    for (const { ball, line, at, side, ahead, up } of this.#eyes) {
      ball.position.copy(at).applyMatrix4(this.head);
      line.position.copy(ball.position);
      ahead
        .set(0.94, -0.02 + p.gaze[1], 0.34 * side + p.gaze[0])
        .applyMatrix3(world)
        .normalize();
      up.copy(Y).applyMatrix3(world).normalize();
    }
  }
  dispose() {
    this.group.removeFromParent();
    for (const g of this.#shapes) g.dispose();
    for (const m of this.#materials) m.dispose();
    this.#coat.dispose();
  }
}
const share01 = (v: number) => Math.min(1, Math.max(0, v));
/** The line around a thing without bones. */
export const hullVertex = /* glsl */ `
uniform float wide;
void main() {
  vec4 view = modelViewMatrix * vec4(position + normal * wide, 1.0);
  view.z -= 0.001;
  gl_Position = projectionMatrix * view;
}`;
