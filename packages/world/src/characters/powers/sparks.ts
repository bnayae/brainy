import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";

/** From the least to the most. */
type Span = readonly [number, number];
export interface Burst {
  /** Where they go, one metre long. Without it, all around. */
  along?: Vector3;
  /** How much they part from it: 0 is one way, 1 is all around. */
  cone?: number;
  /** Metres a second, seconds, and how many seconds of its way one shows as a line. */
  speed: Span;
  life: Span;
  tail?: Span;
  /** Metres. */
  wide: number;
  /** How fast the air stops them, and how fast they fall. */
  drag?: number;
  fall?: number;
}
interface Spark {
  at: Vector3;
  from: Vector3;
  v: Vector3;
  left: number;
  all: number;
  tail: number;
  wide: number;
  drag: number;
  fall: number;
  heat: number;
}

const MANY = 96;
const between = ([a, b]: Span, t: number) => a + (b - a) * t;

/**
 * Sparks that shoot off a line of light: few, thin and quick, no two alike. Each one is a needle between where it is
 * and where it was a moment ago. It starts white, stops fast in the air, gets shorter and goes out in its colour.
 * On paper it is a short stroke of ink.
 */
export class Sparks {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  #all: Spark[] = Array.from({ length: MANY }, () => ({
    at: new Vector3(),
    from: new Vector3(),
    v: new Vector3(),
    left: 0,
    all: 1,
    tail: 0,
    wide: 0,
    drag: 0,
    fall: 0,
    heat: 0,
  }));
  #next = 0;

  constructor(inked: boolean, color: string) {
    const g = new BufferGeometry();
    for (const [name, size] of [
      ["position", 3],
      ["tail", 3],
      ["k", 4],
    ] as const) {
      const a = new BufferAttribute(new Float32Array(MANY * 4 * size), size);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(name, a);
    }
    g.setIndex(Array.from({ length: MANY }, (_, i) => [0, 1, 2, 1, 3, 2].map((c) => i * 4 + c)).flat());
    const canvas = new Vector2(800, 800);
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          canvas: { value: canvas },
          color: { value: new Color(inked ? "#000000" : color) },
          inked: { value: inked ? 1 : 0 },
        },
        vertexShader: /* glsl */ `
attribute vec3 tail;
attribute vec4 k; // half its width, how hot, which end, which side
uniform vec2 canvas;
varying vec2 vAt;
varying float vHeat;
varying float vThin;
void main() {
  vec4 a = projectionMatrix * modelViewMatrix * vec4(tail, 1.0);
  vec4 b = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec2 d = (b.xy / b.w - a.xy / a.w) * canvas * 0.5;
  float far = length(d);
  d = far > 0.01 ? d / far : vec2(1.0, 0.0);
  // Never thinner than a pixel: a thinner one is fainter.
  float w = k.x * projectionMatrix[1][1] * canvas.y * 0.5 / b.w;
  float f = max(w, 1.1);
  vThin = min(1.0, 0.35 + 0.65 * w / f);
  vHeat = k.y;
  vAt = vec2(k.z, k.w * 2.0 - 1.0);
  vec4 p = k.z > 0.5 ? b : a;
  vec2 off = vec2(-d.y, d.x) * vAt.y * f * 4.0 + d * (k.z > 0.5 ? 1.0 : -1.0) * f * 1.5;
  p.xy += off / canvas * 2.0 * p.w;
  gl_Position = k.y > 0.0 ? p : vec4(0.0, 0.0, 2.0, 1.0);
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform vec3 color;
uniform float inked;
varying vec2 vAt;
varying float vHeat;
varying float vThin;
void main() {
  float y = abs(vAt.y) * 4.0;
  float w = max(0.12, pow(vAt.x, 0.75) * smoothstep(1.0, 0.93, vAt.x) * 1.05);
  float line = 1.0 - smoothstep(w * 0.55, w, y);
  if (inked > 0.5) {
    float ink = line * min(1.0, vHeat * 4.0) * vThin;
    gl_FragColor = vec4(vec3(0.0), ink);
    return;
  }
  float glow = exp(-y * y / (w * w * 3.2 + 0.25)) * vAt.x;
  float white = smoothstep(0.25, 0.85, vHeat * vHeat * (0.45 + 0.55 * vAt.x));
  float a = vThin * min(1.0, vHeat * 3.0) * mix(0.35, 1.0, vAt.x);
  vec3 c = sRGBTransferOETF(vec4(mix(color, vec3(1.0), white), 1.0)).rgb;
  vec3 g = sRGBTransferOETF(vec4(color, 1.0)).rgb;
  gl_FragColor = vec4((c * line + g * glow * 0.4) * a, line * a * 0.6);
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.onBeforeRender = (gl) => {
      gl.getDrawingBufferSize(canvas);
    };
  }

  /** So many of them, from one point. */
  emit(at: Vector3, many: number, how: Burst) {
    const { along, cone = 1, speed, life, tail = [0.02, 0.055], wide, drag = 5, fall = 3 } = how;
    for (let i = 0; i < many; i++) {
      const s = this.#all[this.#next++ % MANY] as Spark;
      s.v.randomDirection();
      if (along) s.v.multiplyScalar(cone).add(along).normalize();
      // Most are slow and short, and a few get far.
      const e = Math.random();
      s.v.multiplyScalar(between(speed, e * e * e * 0.8 + e * 0.2));
      s.at.copy(at);
      s.from.copy(at);
      s.all = between(life, Math.random() ** 2);
      s.left = s.all;
      s.tail = between(tail, Math.random());
      s.wide = wide * between([0.55, 1.35], Math.random());
      s.drag = drag * between([0.7, 1.4], Math.random());
      s.fall = fall;
      s.heat = between([0.7, 1], Math.random());
    }
  }

  step(dt: number) {
    const g = this.mesh.geometry;
    const p = g.getAttribute("position");
    const t = g.getAttribute("tail");
    const k = g.getAttribute("k");
    let any = false;
    this.#all.forEach((s, i) => {
      let heat = 0;
      let back = 0;
      if (s.left > 0) {
        any = true;
        s.left -= dt;
        s.v.multiplyScalar(Math.exp(-dt * s.drag));
        s.v.y -= s.fall * dt;
        s.at.addScaledVector(s.v, dt);
        const u = Math.max(0, s.left / s.all);
        const quick = s.v.length();
        const long = Math.min(quick * s.tail * (0.35 + 0.65 * u), s.at.distanceTo(s.from));
        back = quick > 1e-4 ? long / quick : 0;
        heat = s.heat * u ** 0.8;
      }
      const { at, v, wide } = s;
      for (let c = i * 4; c < i * 4 + 4; c++) {
        p.setXYZ(c, at.x, at.y, at.z);
        t.setXYZ(c, at.x - v.x * back, at.y - v.y * back, at.z - v.z * back);
        k.setXYZW(c, wide * (0.45 + 0.55 * heat), heat, (c >> 1) & 1, c & 1);
      }
    });
    this.mesh.visible = any;
    if (any) for (const a of [p, t, k]) a.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
