import {
  BufferAttribute,
  BufferGeometry,
  type Color,
  CustomBlending,
  MathUtils,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";

/** One lamp that throws a ray: from where, and where to. */
export interface Ray {
  from: Vector3;
  to: Vector3;
  color: Color;
  /** From 0 to 1. */
  much: number;
  /** Half its width where it ends, in metres. */
  wide: number;
}

/** All the rays of the lamps in one piece. Each is a flat strip that turns to the camera. */
export class Rays {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  #at: BufferAttribute;
  #paint: BufferAttribute;

  constructor(count: number, inked: boolean) {
    const g = new BufferGeometry();
    this.#at = new BufferAttribute(new Float32Array(count * 12), 3);
    this.#paint = new BufferAttribute(new Float32Array(count * 16), 4);
    g.setAttribute("position", this.#at);
    g.setAttribute("paint", this.#paint);
    g.setAttribute(
      "uv",
      new BufferAttribute(
        new Float32Array(Array.from({ length: count }, () => [-1, 0, 1, 0, -1, 1, 1, 1]).flat()),
        2,
      ),
    );
    g.setIndex(Array.from({ length: count }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => k + i * 4)).flat());
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: { inked: { value: inked ? 1 : 0 }, time: { value: 0 } },
        vertexShader: /* glsl */ `
attribute vec4 paint;
varying vec4 vPaint;
varying vec2 vAt;
varying float vFar;
void main() {
  vAt = uv;
  vPaint = paint;
  vec4 at = viewMatrix * vec4(position, 1.0);
  vFar = -at.z;
  gl_Position = projectionMatrix * at;
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform float inked, time;
varying vec4 vPaint;
varying vec2 vAt;
varying float vFar;
void main() {
  // The strip is wider at its end, and that would bend what is drawn on it.
  float r = abs(vAt.x);
  float y = vAt.y;
  if (inked > 0.5) {
    float w = fwidth(vAt.x) * 1.1;
    float ink = smoothstep(w, 0.0, abs(r - 0.86)) + smoothstep(w * 0.8, 0.0, abs(r - 0.3)) * step(0.35, fract(y * 9.0 - time));
    float a = clamp(ink, 0.0, 1.0) * vPaint.a * smoothstep(1.0, 0.8, y);
    gl_FragColor = vec4(0.0, 0.0, 0.0, a * 0.85);
    return;
  }
  float body = pow(max(0.0, 1.0 - r), 1.7);
  float dust = 0.86 + 0.14 * sin(y * 23.0 - time * 1.7 + vAt.x * 3.0) * sin(y * 9.0 + time);
  float fade = mix(1.0, 0.16, smoothstep(0.0, 1.0, y)) * smoothstep(1.0, 0.86, y);
  float core = exp(-r * r * 26.0) * (1.0 - y);
  // Next to the eye the air is clear, or a ray would cover everything.
  float air = smoothstep(3.0, 13.0, vFar);
  vec3 c = (vPaint.rgb * body * 0.62 + vec3(core * 0.55)) * fade * dust * vPaint.a * air;
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb * 0.9, 0.0);
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 18;
  }
  step(rays: readonly Ray[], eye: Vector3, time: number) {
    rays.forEach(({ from, to, color, much, wide }, i) => {
      along.copy(to).sub(from);
      // One that comes straight at the eye would be a white spot over everything, so it is seen less.
      const across =
        side.copy(eye).sub(from).normalize().cross(along).length() / Math.max(0.01, along.length());
      const seen = much * MathUtils.smoothstep(across, 0.25, 0.8);
      side.normalize();
      for (const [k, at, w] of [
        [0, from, 0.15],
        [2, to, wide],
      ] as const)
        for (const s of [-1, 1] as const)
          this.#at.setXYZ(
            i * 4 + k + (s + 1) / 2,
            at.x + side.x * w * s,
            at.y + side.y * w * s,
            at.z + side.z * w * s,
          );
      for (let k = 0; k < 4; k++) this.#paint.setXYZW(i * 4 + k, color.r, color.g, color.b, seen);
    });
    this.#at.needsUpdate = true;
    this.#paint.needsUpdate = true;
    (this.mesh.material.uniforms.time as { value: number }).value = time;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const [along, side] = [new Vector3(), new Vector3()];
