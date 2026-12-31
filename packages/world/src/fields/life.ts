import {
  AdditiveBlending,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  type Texture,
} from "three";

const MANY = 90;

/** What comes when a field blooms: a rainbow over the city, butterflies, and petals in the wind. */
export class Life {
  readonly group = new Group();
  #bow: Mesh<RingGeometry, ShaderMaterial>;
  #air: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  #on = 0;
  #to = 0;
  #time = 0;

  constructor(inked: boolean) {
    this.#bow = new Mesh(
      new RingGeometry(12.5, 17, 72, 1, 0, Math.PI),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: inked ? NormalBlending : AdditiveBlending,
        uniforms: { on: { value: 0 }, inked: { value: inked ? 1 : 0 } },
        vertexShader: /* glsl */ `
varying vec2 vAt;
void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
#include <common>
uniform float on, inked;
varying vec2 vAt;
void main() {
  float r = (length(vAt) - 12.5) / 4.5;
  float along = atan(vAt.y, vAt.x) / PI;
  float there = smoothstep(on * 1.25, on * 1.25 - 0.25, along);
  float edge = smoothstep(0.0, 0.10, r) * smoothstep(1.0, 0.90, r);
  if (inked > 0.5) {
    float line = smoothstep(0.10, 0.05, abs(fract(r * 6.0) - 0.5));
    gl_FragColor = vec4(vec3(0.07), line * there * 0.8);
    return;
  }
  vec3 c = clamp(abs(fract(0.78 - r * 0.78 + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  gl_FragColor = vec4(mix(vec3(1.0), c, 0.85) * 0.62, edge * there * 0.8);
}`,
      }),
    );
    this.#bow.position.set(0, -1.5, -35);
    this.#bow.renderOrder = -2;
    const g = new PlaneGeometry(1, 1);
    g.setAttribute(
      "seed",
      new InstancedBufferAttribute(
        new Float32Array(MANY * 4).map(() => Math.random()),
        4,
      ),
    );
    this.#air = new InstancedMesh(
      g,
      new ShaderMaterial({
        side: DoubleSide,
        uniforms: {
          map: { value: null },
          time: { value: 0 },
          on: { value: 0 },
          inked: { value: inked ? 1 : 0 },
          middle: { value: [0, 0] },
        },
        vertexShader: /* glsl */ `
attribute vec4 seed;
uniform float time, on;
uniform vec2 middle;
varying vec2 vUv;
varying float vKind;
void main() {
  vUv = uv;
  // One of ten is a butterfly, and one of them is orange.
  vKind = step(seed.w, 0.12) * (1.0 + step(seed.z, 0.5));
  float t = time * (0.18 + seed.x * 0.16) + seed.y;
  float u = fract(t);
  vec3 at = vec3(middle.x + (seed.x - 0.5) * 11.0, 0.0, middle.y + 1.5 - seed.z * 8.0);
  vec3 p = position;
  if (vKind > 0.5) {
    float a = time * (0.5 + seed.y * 0.5) + seed.x * 20.0;
    at += vec3(sin(a) * 1.3, 1.3 + 0.5 * sin(a * 2.3) + seed.y, cos(a * 0.8) * 1.1);
    p *= 0.34;
    p.x *= 0.35 + 0.65 * abs(sin(time * 13.0 + seed.x * 30.0));
  } else {
    at += vec3(sin(t * 9.0 + seed.y * 6.0) * 0.5 + u * 1.6, 0.2 + sin(u * 3.14159) * (1.6 + seed.y * 1.4), 0.0);
    float s = t * 14.0 + seed.x * 6.0;
    p = vec3(p.x * cos(s), p.y * 0.62, p.x * sin(s)) * 0.10;
  }
  float there = smoothstep(seed.y * 0.5, seed.y * 0.5 + 0.4, on);
  gl_Position = projectionMatrix * viewMatrix * vec4(at + p * there, 1.0);
  if (there < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform sampler2D map;
uniform float inked;
varying vec2 vUv;
varying float vKind;
void main() {
  if (vKind < 0.5) {
    float r = length(vUv - 0.5) * 2.0;
    if (r > 1.0) discard;
    gl_FragColor = vec4(inked > 0.5 ? vec3(step(r, 0.55)) : vec3(1.0, 0.97, 0.90), 1.0);
    return;
  }
  vec4 c = texture2D(map, vec2(((vKind > 1.5 ? 900.0 : 800.0) + vUv.x * 96.0) / 1536.0, (16.0 + vUv.y * 96.0) / 512.0));
  if (c.a < 0.45) discard;
  gl_FragColor = vec4(c.rgb, 1.0);
}`,
      }),
      MANY,
    );
    this.#air.frustumCulled = false;
    this.group.add(this.#bow, this.#air);
  }
  dress(plants: Texture) {
    (this.#air.material.uniforms.map as { value: Texture }).value = plants;
  }
  /** The middle of the field that blooms. */
  come(x: number, z: number) {
    this.#to = 1;
    (this.#air.material.uniforms.middle as { value: number[] }).value = [x, z];
    this.#bow.position.x = x * 0.5;
  }
  go() {
    this.#to = 0;
  }
  step(dt: number, calm: boolean) {
    this.#time += calm ? 0 : dt;
    const by = calm ? 1 : dt / (this.#to ? 1.6 : 0.7);
    this.#on += Math.min(Math.max(this.#to - this.#on, -by), by);
    this.group.visible = this.#on > 0;
    (this.#bow.material.uniforms.on as { value: number }).value = this.#on;
    (this.#air.material.uniforms.on as { value: number }).value = this.#on;
    (this.#air.material.uniforms.time as { value: number }).value = this.#time;
  }
  dispose() {
    for (const o of [this.#bow, this.#air]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}
