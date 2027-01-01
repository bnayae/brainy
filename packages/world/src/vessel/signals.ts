import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type IUniform,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import type { Flow } from "./flow";
import { type Frame, frame } from "./path";

const MANY = 420;
const EMBERS = 22;
/** A point of light: a round middle with four rays, or only round. */
const light = (warm: boolean) =>
  new ShaderMaterial({
    uniforms: { uHigh: { value: 800 }, uEasy: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `attribute float size; varying float vSize; uniform float uHigh, uEasy;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.);
  vSize = size; gl_Position = projectionMatrix * p;
  gl_PointSize = clamp(size * uHigh / max(.4, -p.z), 0., uHigh * mix(.09, .04, uEasy));
}`,
    fragmentShader: `varying float vSize; void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float d = length(q);
  float star = max(0., 1. - abs(q.x) * 9.) * max(0., 1. - abs(q.y)) + max(0., 1. - abs(q.y) * 9.) * max(0., 1. - abs(q.x));
  float k = smoothstep(.34, .12, d) + pow(max(0., 1. - d), 2.6) * .55 + star * .35;
  gl_FragColor = vec4(mix(${warm ? "vec3(1., .42, .06)" : "vec3(.10, .85, 1.)"}, ${warm ? "vec3(1., .86, .45)" : "vec3(1.)"}, smoothstep(.30, .05, d)) * k, 1.);
  #include <colorspace_fragment>
}`,
  });
/** The sparks of a fuse. */
export class Embers {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly #at = new Float32Array(EMBERS * 3);
  readonly #size = new Float32Array(EMBERS);
  constructor() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(this.#at, 3));
    g.setAttribute("size", new BufferAttribute(this.#size, 1));
    this.points = new Points(g, light(true));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  tick(time: number, from: Vector3, up: Vector3) {
    for (let i = 0; i < EMBERS; i++) {
      // The first is the flame itself, and the others jump out of it and fall.
      const age = i ? (time * 1.5 + i * 0.618) % 1 : 0;
      const turn = i * 2.4 + Math.floor(time * 1.5 + i * 0.618) * 1.7;
      const out = 0.55 * age;
      const high = 0.75 * age - 1.1 * age * age;
      this.#at[i * 3] = from.x + Math.cos(turn) * out + up.x * high;
      this.#at[i * 3 + 1] = from.y + up.y * high;
      this.#at[i * 3 + 2] = from.z + Math.sin(turn) * out + up.z * high;
      this.#size[i] = i ? 0.17 * (1 - age) : 0.62 + 0.1 * Math.sin(time * 40);
    }
    for (const k of ["position", "size"])
      (this.points.geometry.getAttribute(k) as BufferAttribute).needsUpdate = true;
  }
  dispose() {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

/** What the body sends when something is wrong: small lights that drift in the blood. Where more of them are, it is nearer. */
export class Signals {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly #at = new Float32Array(MANY * 3);
  readonly #size = new Float32Array(MANY);
  readonly #seed = Float32Array.from({ length: MANY * 4 }, () => Math.random());
  readonly #f: Frame = frame();
  #time = 0;

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(this.#at, 3));
    g.setAttribute("size", new BufferAttribute(this.#size, 1));
    this.points = new Points(g, light(false));
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  /** For a weak phone: as many of them, or one couldn't compare, but the near ones stay small. */
  get easy() {
    return (this.points.material.uniforms.uEasy as IUniform).value === 1;
  }
  set easy(on: boolean) {
    (this.points.material.uniforms.uEasy as IUniform).value = on ? 1 : 0;
  }
  /** The signals around whoever swims there, and in every vessel that one sees ahead. */
  tick(dt: number, flow: Flow) {
    this.#time += dt;
    const views = flow.seen;
    const point = new Vector3();
    for (let i = 0; i < MANY; i++) {
      const [a, b, c, e] = [0, 1, 2, 3].map((n) => this.#seed[i * 4 + n] as number) as [
        number,
        number,
        number,
        number,
      ];
      const view = views[i % views.length];
      this.#size[i] = 0;
      if (!view) continue;
      const { way, from, to } = view;
      const span = 44;
      // It drifts a little slower than the blood, so one swims past it.
      const s = from + ((((a * span - this.#time * 1.2 * (0.6 + b) - from) % span) + span) % span);
      if (s > to || s > way.long || s < 0 || e > way.part.signal) continue;
      const r = way.radius(s);
      way.frame(s, this.#f);
      const turn = b * 40 + this.#time * (c - 0.5) * 0.8;
      const out = r * (0.34 + 0.52 * c);
      point
        .copy(this.#f.at)
        .addScaledVector(this.#f.right, Math.cos(turn) * out)
        .addScaledVector(this.#f.up, Math.sin(turn) * out);
      point.toArray(this.#at, i * 3);
      this.#size[i] = (0.13 + 0.16 * c) * (0.75 + 0.25 * Math.sin(this.#time * 5 + i));
    }
    for (const k of ["position", "size"])
      (this.points.geometry.getAttribute(k) as BufferAttribute).needsUpdate = true;
  }
  dispose() {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
