import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Group,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";
import { Sparks } from "./sparks";

const over = {
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
} as const;

/** A ribbon between two points that always turns to us, wider at its far end. */
const vertex = /* glsl */ `
uniform vec3 from, to;
uniform float wide, reach;
varying vec2 vAt;
varying float vLong;
void main() {
  vec3 end = mix(from, to, reach);
  vec3 way = end - from;
  vLong = length(way);
  vec3 u = way / max(vLong, 1e-4);
  vec3 p = mix(from - u * wide, end + u * wide, position.x);
  vec3 side = normalize(cross(u, cameraPosition - p));
  float w = wide * mix(0.75, 1.25, position.x) * 4.0;
  vAt = vec2(position.x, position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.y * w, 1.0);
}`;
const fragment = /* glsl */ `
#include <common>
uniform vec3 color;
uniform float wide, much, time, inked, still;
varying vec2 vAt;
varying float vLong;
float noise(float x) {
  float i = floor(x), f = fract(x);
  return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.0) * 91.7) * 4375.5), f * f * (3.0 - 2.0 * f));
}
void main() {
  // y in shares of the width of the core, x in metres.
  float y = vAt.y * 4.0;
  float x = vAt.x * vLong;
  float go = still > 0.5 ? 0.0 : time;
  float ends = smoothstep(0.0, wide * 1.5, x) * smoothstep(0.0, wide * 1.5, vLong - x);
  float beat = 0.85 + 0.15 * sin(x * 9.0 - go * 46.0);
  float w = (0.62 + 0.18 * noise(x * 5.0 - go * 26.0)) * beat * mix(0.35, 1.0, ends);
  float d = abs(y);
  float px = fwidth(y);
  if (inked > 0.5) {
    float ink = smoothstep(px, -px, abs(d - w) - 0.16);
    float paper = smoothstep(w + 0.16 + px, w + 0.16 - px, d);
    gl_FragColor = vec4(vec3((1.0 - ink) * max(paper, ink)), max(paper, ink)) * much;
    return;
  }
  float core = smoothstep(w * 0.62 + px, w * 0.3, d);
  float glow = exp(-d * d / (w * w * 1.1)) * 1.1 + exp(-d * 1.15) * 0.38;
  // Threads that wind around it, and lumps of light that run to the far end.
  float t1 = sin(x * 7.0 - go * 21.0) * 1.15 + (noise(x * 6.0 - go * 18.0) - 0.5) * 0.9;
  float t2 = sin(x * 5.2 - go * 16.0 + 2.1) * 1.5 + (noise(x * 4.0 - go * 25.0 + 9.0) - 0.5) * 0.9;
  float thin = max(0.09, px * 0.7);
  float threads = exp(-abs(y - t1) / thin) + 0.7 * exp(-abs(y - t2) / thin);
  float lumps = pow(max(0.0, sin(x * 3.1 - go * 19.0)), 12.0) * exp(-d * d / (w * w * 2.0));
  glow *= smoothstep(4.0, 2.4, d) * mix(0.4, 1.0, ends);
  threads *= ends * smoothstep(3.6, 1.0, d);
  vec3 c = color * (glow + lumps * 0.8 + threads * 0.8) + vec3(1.0, 0.95, 1.0) * max(core, max(threads * 0.45, lumps * 0.5));
  float a = clamp(glow * 0.6 + core + threads * 0.4, 0.0, 1.0);
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c * much, 1.0)).rgb, a * much);
}`;

/** The burst at both ends: rays, a ring and a hot middle. It turns to us. */
const flash = /* glsl */ `
uniform vec3 at;
uniform float size, near;
varying vec2 vAt;
void main() {
  vAt = position.xy;
  vec4 v = viewMatrix * vec4(at, 1.0);
  v.xy += position.xy * size;
  v.z += size * 0.25;
  gl_Position = projectionMatrix * v;
  // Where it lands, the floor or the wall doesn't cut it in half: only its depth comes closer, not its size.
  vec4 closer = projectionMatrix * vec4(v.xy, min(v.z + near, -0.1), 1.0);
  gl_Position.z = closer.z / closer.w * gl_Position.w;
}`;
const flashing = /* glsl */ `
#include <common>
uniform vec3 color;
uniform float much, time, inked, still;
varying vec2 vAt;
void main() {
  float r = length(vAt);
  float a = atan(vAt.y, vAt.x);
  float go = still > 0.5 ? 0.0 : time;
  float rays = pow(0.5 + 0.5 * sin(a * 7.0 + go * 5.0) * sin(a * 4.0 - go * 7.0), 3.0);
  float edge = 0.34 + 0.5 * rays;
  float k = fract(go * 2.4);
  float ring = smoothstep(0.035, 0.0, abs(r - 0.25 - 0.7 * k)) * (1.0 - k);
  if (inked > 0.5) {
    float px = fwidth(r);
    float star = smoothstep(px, -px, r - edge);
    float ink = smoothstep(px * 1.5, 0.0, abs(r - edge) - 0.02);
    gl_FragColor = vec4(vec3((1.0 - ink) * max(star, ink)), max(star, ink)) * much;
    return;
  }
  float glow = exp(-r * 4.2) * 1.3 + smoothstep(edge, 0.0, r) * 0.7;
  glow *= smoothstep(1.0, 0.7, r);
  float hot = smoothstep(0.26, 0.1, r);
  vec3 c = color * (glow + ring) + vec3(1.0, 0.95, 1.0) * (hot + 0.4 * ring);
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c * much, 1.0)).rgb, clamp(glow * 0.6 + hot, 0.0, 1.0) * much);
}`;

/** A steady ray of energy between two points, for as long as it is on. */
export class Ray {
  readonly group = new Group();
  /** From where, to where, and how strong it is, from 0 to 1. */
  readonly from = new Vector3();
  readonly to = new Vector3();
  much = 0;
  /** Of its way, how much it has already crossed: it shoots out in a moment. */
  #reach = 0;
  #ray: Mesh<BufferGeometry, ShaderMaterial>;
  #flashes: Mesh<BufferGeometry, ShaderMaterial>[];
  #sparks: Sparks;
  #calm: () => boolean;
  #wide: number;
  #time = 0;
  #owed = 0;

  constructor(inked: boolean, color: string, calm: () => boolean, wide = 0.05) {
    this.#calm = calm;
    this.#wide = wide;
    const shared = {
      color: { value: new Color(color) },
      inked: { value: inked ? 1 : 0 },
      time: { value: 0 },
      much: { value: 0 },
      still: { value: 0 },
    };
    const strip = new BufferGeometry();
    const N = 24;
    const xyz: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= N; i++) {
      xyz.push(i / N, -1, 0, i / N, 1, 0);
      if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    strip.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
    strip.setIndex(index);
    this.#ray = new Mesh(
      strip,
      new ShaderMaterial({
        ...over,
        uniforms: {
          ...shared,
          from: { value: this.from },
          to: { value: this.to },
          wide: { value: wide },
          reach: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    const square = new BufferGeometry();
    square.setAttribute(
      "position",
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    square.setIndex([0, 1, 2, 0, 2, 3]);
    this.#flashes = [0.2, 0.42].map(
      (size, i) =>
        new Mesh(
          square,
          new ShaderMaterial({
            ...over,
            uniforms: {
              ...shared,
              at: { value: new Vector3() },
              size: { value: size },
              near: { value: i * size * 2 },
              much: { value: 0 },
            },
            vertexShader: flash,
            fragmentShader: flashing,
          }),
        ),
    );
    this.#sparks = new Sparks(inked, color);
    this.group.add(this.#ray, ...this.#flashes, this.#sparks.mesh);
    for (const m of [this.#ray, ...this.#flashes]) {
      m.frustumCulled = false;
      m.renderOrder = 22;
    }
    this.#sparks.mesh.renderOrder = 23;
  }
  /** Where the light of it falls from, on whoever sends it. */
  get lamp() {
    return this.from;
  }
  /** Whether it has got there. */
  get there() {
    return this.#reach >= 1;
  }

  step(dt: number) {
    const on = this.much > 0.01;
    this.#time += dt;
    const long = this.from.distanceTo(this.to);
    // Thirty metres a second.
    this.#reach = on ? Math.min(1, this.#reach + (dt * 30) / Math.max(0.3, long)) : 0;
    this.#ray.visible = on;
    const { uniforms } = this.#ray.material;
    const set = (name: string, v: number) => {
      (uniforms[name] as { value: number }).value = v;
    };
    set("time", this.#time);
    set("much", this.much);
    set("reach", this.#reach);
    set("wide", this.#wide * (0.5 + 0.5 * this.much));
    set("still", this.#calm() ? 1 : 0);
    this.#flashes.forEach((f, i) => {
      const u = f.material.uniforms;
      const much = i ? (this.#reach >= 1 ? this.much : 0) : this.much;
      (u.much as { value: number }).value = much;
      (u.time as { value: number }).value = this.#time + i * 0.4;
      (u.still as { value: number }).value = this.#calm() ? 1 : 0;
      (u.at as { value: Vector3 }).value.copy(i ? this.to : this.from);
      f.visible = much > 0.01;
    });
    if (on && !this.#calm()) {
      this.#owed += dt;
      if (this.#owed > 0.03) {
        this.#owed = 0;
        const way = v1.copy(this.to).sub(this.from).normalize();
        this.#sparks.emit(this.from, 1, {
          along: way,
          cone: 0.7,
          speed: [0.8, 3.4],
          life: [0.1, 0.24],
          wide: 0.005,
        });
        if (this.there)
          this.#sparks.emit(this.to, 3, {
            along: way.negate().setY(Math.abs(way.y) + 0.6),
            cone: 0.95,
            speed: [1.2, 5.5],
            life: [0.14, 0.34],
            wide: 0.008,
            fall: 6,
          });
      }
    }
    this.#sparks.step(dt);
  }
  dispose() {
    for (const m of [this.#ray, ...this.#flashes]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.#sparks.dispose();
  }
}
const v1 = new Vector3();
