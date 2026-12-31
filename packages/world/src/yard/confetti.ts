import { Color, InstancedBufferAttribute, InstancedMesh, PlaneGeometry, ShaderMaterial } from "three";

const MANY = 260;
/** How long one piece of paper is in the air, in seconds. */
const FALL = 4.2;

/** Paper that is shot up from both sides of the stage, and falls slowly. All of it moves on the graphics chip. */
export class Confetti {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  #t = 99;

  constructor(inked: boolean, colors: readonly string[]) {
    const g = new PlaneGeometry(0.17, 0.1);
    const seed = new Float32Array(MANY * 4).map(() => Math.random());
    const paint = new Float32Array(MANY * 3);
    for (let i = 0; i < MANY; i++) {
      const c = new Color(inked ? (i % 2 ? "#111111" : "#ffffff") : colors[i % colors.length]);
      paint.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("seed", new InstancedBufferAttribute(seed, 4));
    g.setAttribute("paint", new InstancedBufferAttribute(paint, 3));
    this.mesh = new InstancedMesh(
      g,
      new ShaderMaterial({
        side: 2,
        uniforms: { t: { value: 99 }, inked: { value: inked ? 1 : 0 } },
        vertexShader: /* glsl */ `
attribute vec4 seed;
attribute vec3 paint;
uniform float t;
varying vec3 vPaint;
varying float vTurn;
varying vec2 vUv;
void main() {
  float late = seed.w * 0.35, a = max(0.0, t - late);
  float side = seed.x < 0.5 ? -1.0 : 1.0;
  // Up fast, stopped by the air, and then down slowly.
  float up = 1.0 - exp(-a * 3.2);
  vec3 to = vec3(-side * (2.0 + seed.y * 8.5), 6.6 + seed.z * 4.6, (seed.w - 0.5) * 9.0);
  vec3 at = vec3(side * 7.6, 1.0, -2.0) + to * up;
  at.y -= max(0.0, a - 0.55) * (1.35 + seed.y * 1.1);
  at.x += sin(a * (2.0 + seed.z * 2.0) + seed.w * 6.3) * 0.35;
  float spin = a * (4.0 + seed.y * 6.0) + seed.x * 6.3;
  vec3 p = position;
  p = vec3(p.x * cos(spin * 0.7), p.y * cos(spin), p.y * sin(spin) + p.x * sin(spin * 0.7));
  vTurn = abs(cos(spin));
  vPaint = paint;
  vUv = uv;
  float there = step(late, t) * step(a, ${FALL.toFixed(1)}) * step(0.02, at.y);
  // A piece right before the eye would hide the band.
  there *= step(2.6, -(viewMatrix * vec4(at, 1.0)).z);
  gl_Position = projectionMatrix * viewMatrix * vec4(at + p * there, 1.0);
  if (there < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform float inked;
varying vec3 vPaint;
varying float vTurn;
varying vec2 vUv;
void main() {
  vec3 c = vPaint * (0.55 + 0.6 * vTurn);
  if (inked > 0.5) {
    vec2 d = min(vUv, 1.0 - vUv);
    c = min(d.x * 1.7, d.y) < 0.16 ? vec3(0.004) : vPaint;
  }
  gl_FragColor = sRGBTransferOETF(vec4(c, 1.0));
}`,
      }),
      MANY,
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  fire() {
    this.#t = 0;
  }
  stop() {
    this.#t = 99;
  }
  step(dt: number) {
    this.#t += dt;
    this.mesh.visible = this.#t < FALL + 0.5;
    (this.mesh.material.uniforms.t as { value: number }).value = this.#t;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
