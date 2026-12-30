import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";

/** Half the width of the ray at the hand and on the ground, in metres. */
const THIN = 0.3;
const WIDE = 0.75;

/** A ray of energy from the hand to the ground, and the light where it falls. It always turns to the camera. */
export class Beam {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  #much = 0;
  #to = 0;
  #time = 0;

  constructor(inked: boolean, light: string) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(12), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), 2));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: 2,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          color: { value: new Color(light) },
          inked: { value: inked ? 1 : 0 },
          much: { value: 0 },
          long: { value: 1 },
          time: { value: 0 },
        },
        vertexShader: /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform vec3 color;
uniform float inked, much, long, time;
varying vec2 vAt;
float noise(float x) {
  float i = floor(x), f = fract(x);
  return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.0) * 91.7) * 4375.5), f * f * (3.0 - 2.0 * f));
}
void main() {
  float y = vAt.y * long;
  // Two threads wind around a steady core.
  float one = (noise(y * 2.6 - time * 15.0) - 0.5) * 0.7;
  float two = (noise(y * 3.7 - time * 22.0 + 50.0) - 0.5) * 0.9;
  float ends = smoothstep(0.0, 0.05, vAt.y) * smoothstep(1.0, 0.93, vAt.y);
  float r = abs(vAt.x);
  if (inked > 0.5) {
    float ink = max(step(abs(vAt.x - one * 0.35), 0.1), step(abs(vAt.x + 0.32 - two * 0.35), 0.045));
    ink = max(ink, step(abs(vAt.x - 0.32 - one * 0.3), 0.045)) * ends * much;
    float paper = step(r, 0.52) * ends * much;
    float a = max(ink, paper * 0.85);
    gl_FragColor = vec4(vec3(a - ink), a);
    return;
  }
  float core = exp(-r * r * 90.0);
  float glow = exp(-r * 4.2) * (1.0 - smoothstep(0.7, 1.0, r));
  float threads = exp(-abs(vAt.x - one * 0.6) * 34.0) + exp(-abs(vAt.x - two * 0.6) * 40.0);
  float run = 0.8 + 0.2 * noise(y * 5.0 - time * 26.0);
  vec3 c = color * (glow * 1.7 + threads * 0.9) + vec3(1.0, 0.95, 1.0) * (core * 1.25 + threads * 0.35);
  float a = clamp(glow * 0.7 + core + threads * 0.6, 0.0, 1.0);
  c *= run * ends * much;
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb, a * ends * much);
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }
  /** Turns the ray on or off. */
  on(on: boolean) {
    this.#to = on ? 1 : 0;
  }
  step(dt: number, from: Vector3, to: Vector3, eye: Vector3, calm: boolean) {
    this.#time += calm ? 0 : dt;
    this.#much += (this.#to - this.#much) * (1 - Math.exp(-dt * 18));
    const { mesh } = this;
    mesh.visible = this.#much > 0.02;
    if (!mesh.visible) return;
    const along = a.copy(to).sub(from);
    const side = b.copy(eye).sub(from).cross(along).normalize();
    const p = mesh.geometry.getAttribute("position");
    for (const [i, at, wide] of [
      [0, from, THIN],
      [2, to, WIDE],
    ] as const) {
      p.setXYZ(i, at.x - side.x * wide, at.y - side.y * wide, at.z - side.z * wide);
      p.setXYZ(i + 1, at.x + side.x * wide, at.y + side.y * wide, at.z + side.z * wide);
    }
    p.needsUpdate = true;
    const u = mesh.material.uniforms as Record<string, { value: number }>;
    (u.much as { value: number }).value = this.#much;
    (u.time as { value: number }).value = this.#time;
    (u.long as { value: number }).value = along.length();
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const [a, b] = [new Vector3(), new Vector3()];
