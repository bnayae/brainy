import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";
import { type Burst, Sparks } from "./sparks";

/** How many points one line may have. */
const MOST = 64;
const over = {
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
} as const;

const vertex = /* glsl */ `
attribute vec3 way;
attribute vec3 k; // which side, metres along the line, how much of it is there
uniform float wide;
varying vec3 vK;
void main() {
  vK = k;
  // Whoever has it may be turned as a whole.
  vec3 at = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 side = normalize(cross(mat3(modelMatrix) * way, cameraPosition - at) + vec3(1e-6));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + side * k.x * wide * 4.0, 1.0);
}`;
/** The light of energy, and on paper a brush line on a white edge. */
const fragment = /* glsl */ `
#include <common>
uniform vec3 color;
uniform float wide, much, time, inked, still;
varying vec3 vK;
float noise(float x) {
  float i = floor(x), f = fract(x);
  return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.0) * 91.7) * 4375.5), f * f * (3.0 - 2.0 * f));
}
void main() {
  float y = vK.x * 4.0, on = vK.z * much;
  if (on < 0.004) discard;
  float go = still > 0.5 ? 0.0 : time;
  float s = vK.y / wide;
  float w = 0.55 + (still > 0.5 ? 0.12 : 0.3 * noise(s * 0.35 - go * 16.0));
  float px = fwidth(y);
  if (inked > 0.5) {
    w = max(0.75 * on, px * 0.6);
    float ink = smoothstep(w + px, w - px, abs(y));
    float paper = smoothstep(w + 1.0 + px, w + 1.0 - px, abs(y)) * 0.9;
    float a = max(ink, paper) * min(1.0, on * 1.6);
    gl_FragColor = vec4(vec3((1.0 - ink) * a), a);
    return;
  }
  float d = abs(y);
  float core = smoothstep(w * 0.75 + px, w * 0.3, d);
  float glow = exp(-d * d / (w * w * 1.5)) * 0.95 + exp(-d * 1.2) * 0.34;
  float thread = still > 0.5 ? 0.0 : exp(-abs(y - (noise(s * 0.22 - go * 11.0) - 0.5) * 4.6) / max(0.1, px * 0.7));
  glow *= smoothstep(4.0, 2.2, d);
  thread *= smoothstep(3.6, 1.2, d);
  vec3 c = color * (glow + thread * 0.7) + vec3(1.0, 0.95, 1.0) * max(core * smoothstep(0.15, 0.7, on), thread * 0.35);
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c * on, 1.0)).rgb, clamp(glow * 0.55 + core + thread * 0.3, 0.0, 1.0) * on);
}`;

/** One line of light through points in the world. It turns to us wherever we are. */
class Line {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor(shared: Record<string, { value: unknown }>) {
    const g = new BufferGeometry();
    for (const name of ["position", "way", "k"]) {
      const a = new BufferAttribute(new Float32Array(MOST * 6), 3);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(name, a);
    }
    g.setIndex(Array.from({ length: MOST - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((c) => i * 2 + c)).flat());
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        ...over,
        uniforms: { ...shared, wide: { value: 0.02 }, much: { value: 1 } },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 22;
    this.mesh.visible = false;
  }
  put(points: readonly Vector3[], wide: number, much: number, fade: (share: number) => number) {
    const n = Math.min(points.length, MOST);
    const { uniforms } = this.mesh.material;
    (uniforms.wide as { value: number }).value = wide;
    (uniforms.much as { value: number }).value = much;
    this.mesh.visible = n > 1 && much > 0.004;
    if (!this.mesh.visible) return;
    const g = this.mesh.geometry;
    const [p, w, k] = ["position", "way", "k"].map((name) => g.getAttribute(name)) as [
      BufferAttribute,
      BufferAttribute,
      BufferAttribute,
    ];
    let long = 0;
    for (let i = 0; i < n; i++) {
      const at = points[i] as Vector3;
      const before = points[Math.max(0, i - 1)] as Vector3;
      const after = points[Math.min(n - 1, i + 1)] as Vector3;
      if (i) long += at.distanceTo(before);
      const way = v1.subVectors(after, before).normalize();
      const there = fade(i / (n - 1));
      for (const s of [0, 1]) {
        p.setXYZ(i * 2 + s, at.x, at.y, at.z);
        w.setXYZ(i * 2 + s, way.x, way.y, way.z);
        k.setXYZ(i * 2 + s, s * 2 - 1, long, there);
      }
    }
    g.setDrawRange(0, (n - 1) * 6);
    for (const a of [p, w, k]) a.needsUpdate = true;
  }
}

/** A ball of light, which is always round. */
const ball = /* glsl */ `
#include <common>
uniform vec3 color;
uniform float much, time, inked, still;
varying vec2 vAt;
void main() {
  float r = length(vAt);
  float a = atan(vAt.y, vAt.x);
  float go = still > 0.5 ? 0.0 : time;
  float px = fwidth(r);
  if (inked > 0.5) {
    float disc = smoothstep(0.5 + px, 0.5 - px, r);
    float ink = smoothstep(0.05 + px, 0.05 - px, abs(r - 0.46));
    float ray = smoothstep(0.06, 0.02, abs(r - 0.72) - 0.12) * step(0.6, fract(a / PI2 * 10.0 + go * 0.8));
    float e = max(ink, ray);
    gl_FragColor = vec4(vec3((1.0 - e) * max(disc, e)), max(disc, e)) * min(1.0, much);
    return;
  }
  float rays = pow(0.5 + 0.5 * sin(a * 7.0 + go * 4.0) * sin(a * 3.0 - go * 6.0), 2.0);
  float hot = smoothstep(0.42, 0.18, r);
  float glow = (exp(-r * 4.2) * 1.5 + rays * exp(-r * 5.0)) * smoothstep(1.0, 0.6, r);
  vec3 c = color * glow * 1.2 + vec3(1.0, 0.95, 1.0) * hot;
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c * much, 1.0)).rgb, clamp(glow * 0.5 + hot, 0.0, 1.0) * much);
}`;

/** Lines, balls and sparks of light in the air, for the moves of the characters. What isn't drawn again in a frame is gone. */
export class Strokes {
  readonly group = new Group();
  #lines: Line[];
  #balls: Mesh<PlaneGeometry, ShaderMaterial>[];
  #sparks: Sparks;
  #calm: () => boolean;
  #time = { value: 0 };
  #still = { value: 0 };

  constructor(inked: boolean, color: string, calm: () => boolean, lines: number, balls = 1) {
    this.#calm = calm;
    const shared = {
      color: { value: new Color(color) },
      inked: { value: inked ? 1 : 0 },
      time: this.#time,
      still: this.#still,
    };
    this.#lines = Array.from({ length: lines }, () => new Line(shared));
    this.#balls = Array.from({ length: balls }, () => {
      const m = new Mesh(
        new PlaneGeometry(2, 2),
        new ShaderMaterial({
          ...over,
          uniforms: { ...shared, much: { value: 1 } },
          vertexShader: /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  vec4 at = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  at.xy += position.xy * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * at;
}`,
          fragmentShader: ball,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 23;
      m.visible = false;
      return m;
    });
    this.#sparks = new Sparks(inked, color);
    this.#sparks.mesh.renderOrder = 24;
    this.group.add(...this.#lines.map((l) => l.mesh), ...this.#balls, this.#sparks.mesh);
  }

  clear() {
    for (const m of [...this.#lines.map((l) => l.mesh), ...this.#balls]) m.visible = false;
  }
  /** `fade` says how much of the line there is, from its beginning to its end. */
  line(
    i: number,
    points: readonly Vector3[],
    wide: number,
    much = 1,
    fade: (share: number) => number = () => 1,
  ) {
    this.#lines[i]?.put(points, wide, much, fade);
  }
  /** A ring around `middle`, across `axis`. `part` of it is drawn, from the angle `from`. */
  ring(
    i: number,
    middle: Vector3,
    axis: Vector3,
    radius: number,
    wide: number,
    much = 1,
    part = 1,
    from = 0,
  ) {
    const x = Math.abs(axis.y) > 0.9 ? v2.set(1, 0, 0) : v2.set(0, 1, 0);
    x.addScaledVector(axis, -x.dot(axis)).normalize();
    const y = v3.crossVectors(axis, x);
    const n = 48;
    const points = around.slice(0, n + 1);
    points.forEach((p, j) => {
      const a = from + (j / n) * part * Math.PI * 2;
      p.copy(middle)
        .addScaledVector(x, Math.cos(a) * radius)
        .addScaledVector(y, Math.sin(a) * radius);
    });
    this.line(i, points, wide, much);
  }
  ball(i: number, at: Vector3, size: number, much = 1) {
    const m = this.#balls[i];
    if (!m) return;
    m.position.copy(at);
    m.scale.setScalar(size);
    (m.material.uniforms.much as { value: number }).value = much;
    m.visible = much > 0.01;
  }
  sparks(at: Vector3, many: number, how: Burst) {
    if (!this.#calm()) this.#sparks.emit(at, many, how);
  }

  step(dt: number) {
    this.#time.value += dt;
    this.#still.value = this.#calm() ? 1 : 0;
    this.#sparks.step(dt);
  }
  dispose() {
    for (const m of [...this.#lines.map((l) => l.mesh), ...this.#balls]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.#sparks.dispose();
  }
}
const around = Array.from({ length: MOST }, () => new Vector3());
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
