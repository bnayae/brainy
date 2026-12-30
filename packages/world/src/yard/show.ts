import {
  Color,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

// What only light, fire and smoke are made of. All of it stands still until it is told how bright it is.

/** The fan of tubes behind the drums: how each leans, from how far it starts, and how long it is. */
export const TUBES = 9;
const MIDDLE = new Vector3(0, 2.5, -14.95);

/** Tubes of coloured light behind the band, like the rays of a sun. */
export class Tubes {
  readonly mesh: InstancedMesh<CylinderGeometry, ShaderMaterial>;
  #paint: InstancedBufferAttribute;

  constructor(inked: boolean) {
    const g = new CylinderGeometry(0.115, 0.115, 1, 12, 1);
    this.#paint = new InstancedBufferAttribute(new Float32Array(TUBES * 3), 3);
    g.setAttribute("paint", this.#paint);
    this.mesh = new InstancedMesh(
      g,
      new ShaderMaterial({
        uniforms: { inked: { value: inked ? 1 : 0 } },
        vertexShader: /* glsl */ `
attribute vec3 paint;
varying vec3 vPaint;
varying float vFace, vAlong;
void main() {
  vPaint = paint;
  vAlong = uv.y;
  vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
  vFace = abs(dot(n, normalize(-at.xyz)));
  gl_Position = projectionMatrix * at;
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform float inked;
varying vec3 vPaint;
varying float vFace, vAlong;
void main() {
  if (inked > 0.5) {
    float ink = max(step(vFace, 0.42), step(0.5, fract(vAlong * 9.0)) * step(0.5, vPaint.r));
    gl_FragColor = vec4(vec3(1.0 - ink * 0.93), 1.0);
    return;
  }
  vec3 c = vPaint * (0.75 + 0.5 * vFace) + dot(vPaint, vec3(0.33)) * smoothstep(0.72, 1.0, vFace) * 0.55;
  gl_FragColor = sRGBTransferOETF(vec4(min(c, vec3(1.0)), 1.0));
}`,
      }),
      TUBES,
    );
    const m = new Matrix4();
    for (let i = 0; i < TUBES; i++) {
      const lean = (i - 4) * 0.36;
      const from = 1.3;
      const long = i % 2 ? 4.3 : 5;
      const up = new Vector3(Math.sin(lean), Math.cos(lean), 0);
      m.compose(
        MIDDLE.clone().addScaledVector(up, from + long / 2),
        new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up),
        new Vector3(1, long, 1),
      );
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.frustumCulled = false;
  }
  step(colors: readonly Color[]) {
    colors.forEach((c, i) => {
      this.#paint.setXYZ(i, c.r, c.g, c.b);
    });
    this.#paint.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

/** How each box of a stack is turned, moved aside and moved back, from the ground up. */
const BOXES = [
  [0, 0.05, 0],
  [0.03, -0.04, 0.05],
  [-0.02, 0.03, 0],
] as const;

/** The cones of the big speakers: one ring of light for each, that jumps with the bass. */
export class Rings {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;

  constructor(inked: boolean, colors: readonly string[]) {
    const n = 12;
    const g = new PlaneGeometry(1, 1);
    const paint = new Float32Array(n * 3);
    this.mesh = new InstancedMesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { much: { value: 0 }, inked: { value: inked ? 1 : 0 } },
        vertexShader: /* glsl */ `
attribute vec3 paint;
varying vec3 vPaint;
varying vec2 vAt;
void main() {
  vAt = uv * 2.0 - 1.0;
  vPaint = paint;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform float much, inked;
varying vec3 vPaint;
varying vec2 vAt;
void main() {
  float d = abs(length(vAt) - 0.72);
  float line = smoothstep(0.075, 0.045, d);
  if (inked > 0.5) { gl_FragColor = vec4(vec3(0.05), line * much); return; }
  float glow = exp(-d * 9.0) * smoothstep(1.0, 0.8, length(vAt));
  vec3 c = vPaint * (line + glow * 0.8) + vec3(0.6) * line * much;
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb, max(line, glow) * much);
}`,
      }),
      n,
    );
    // As they stand in stage.py: three boxes on each side, each a little turned.
    const m = new Matrix4();
    let k = 0;
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const [more, x0, back] = BOXES[i] as (typeof BOXES)[number];
        const turn = s * (0.16 + more);
        const at = new Vector3(s * (10.55 + x0), i * 1.21 + 0.6, 0.4 - back);
        for (const e of [-1, 1]) {
          const x = e * 1.75 * 0.235;
          m.makeRotationY(turn).setPosition(
            at.x + x * Math.cos(turn) + 0.09 * Math.sin(turn),
            at.y,
            at.z - x * Math.sin(turn) + 0.09 * Math.cos(turn),
          );
          this.mesh.setMatrixAt(k, m);
          const c = new Color(colors[(k * 3 + i) % colors.length]);
          paint.set([c.r, c.g, c.b], k++ * 3);
        }
      }
    g.setAttribute("paint", new InstancedBufferAttribute(paint, 3));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }
  step(much: number) {
    this.mesh.visible = much > 0.01;
    (this.mesh.material.uniforms.much as { value: number }).value = much;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

const SPARKS = 420;
/** Two fountains of sparks at the front corners of the stage. */
export class Sparks {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;

  constructor(inked: boolean) {
    const g = new PlaneGeometry(1, 1);
    g.setAttribute(
      "seed",
      new InstancedBufferAttribute(
        new Float32Array(SPARKS * 4).map(() => Math.random()),
        4,
      ),
    );
    this.mesh = new InstancedMesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        uniforms: { t: { value: 0 }, much: { value: 0 }, inked: { value: inked ? 1 : 0 } },
        vertexShader: /* glsl */ `
attribute vec4 seed;
uniform float t, much;
varying vec2 vAt;
varying float vAge;
vec3 where(float a, float side) {
  float turn = seed.y * 6.283;
  vec3 v = vec3(cos(turn) * (0.15 + 0.85 * seed.z) * 0.9, 6.6 + seed.w * 3.4, sin(turn) * seed.z * 0.9);
  return vec3(side * 6.4, 1.1, -0.6) + v * a + vec3(0.0, -4.9 * a * a, 0.0);
}
void main() {
  float live = 0.75 + seed.w * 0.5;
  float a = fract(t / live + seed.x) * live;
  float side = step(0.5, fract(seed.x * 37.0)) * 2.0 - 1.0;
  // A short line along the way it flies.
  vec4 from = modelViewMatrix * vec4(where(max(0.0, a - 0.035), side), 1.0);
  vec4 to = modelViewMatrix * vec4(where(a, side), 1.0);
  vec2 along = normalize(to.xy - from.xy + 1e-5);
  vec4 at = mix(from, to, position.y + 0.5);
  at.xy += vec2(-along.y, along.x) * position.x * 0.055;
  vAt = position.xy * 2.0;
  vAge = a / live;
  gl_Position = projectionMatrix * at;
  if (much < seed.z * 0.9 + 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform float inked;
varying vec2 vAt;
varying float vAge;
void main() {
  float a = (1.0 - abs(vAt.x)) * (1.0 - vAge * vAge);
  if (inked > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, step(0.3, a)); return; }
  vec3 c = mix(vec3(1.0, 0.98, 0.86), vec3(1.0, 0.56, 0.12), smoothstep(0.1, 0.8, vAge));
  gl_FragColor = vec4(c, min(1.0, a * 1.8));
}`,
      }),
      SPARKS,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
  }
  step(t: number, much: number) {
    this.mesh.visible = much > 0.03;
    const u = this.mesh.material.uniforms as Record<string, { value: number }>;
    (u.t as { value: number }).value = t;
    (u.much as { value: number }).value = much;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

const PUFFS = 26;
/** Smoke that crawls over the edge of the stage, in the colours of the lamps. */
export class Smoke {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;

  constructor(inked: boolean) {
    const g = new PlaneGeometry(1, 1);
    g.setAttribute(
      "seed",
      new InstancedBufferAttribute(
        new Float32Array(PUFFS * 4).map(() => Math.random()),
        4,
      ),
    );
    this.mesh = new InstancedMesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          t: { value: 0 },
          much: { value: 0 },
          inked: { value: inked ? 1 : 0 },
          one: { value: new Color() },
          two: { value: new Color() },
        },
        vertexShader: /* glsl */ `
attribute vec4 seed;
uniform float t;
varying vec2 vAt;
varying float vSide, vAge, vSeed;
void main() {
  float a = fract(t * (0.10 + 0.06 * seed.w) + seed.x);
  float x = (float(gl_InstanceID) + 0.5) / ${PUFFS}.0 * 16.0 - 8.0;
  vec3 at = vec3(x + sin(t * 0.4 + seed.y * 6.3) * 0.7, 0.75 + a * 0.9 + seed.z * 0.3, 0.5 + a * 1.6);
  if (seed.y > 0.6) at = vec3(x * 0.85, 1.4 + a * 1.1, -11.6 - seed.z * 2.5);
  vec4 v = modelViewMatrix * vec4(at, 1.0);
  float turn = seed.z * 6.3 + t * 0.12;
  v.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * (2.2 + a * 2.2);
  vAt = position.xy * 2.0;
  vSide = x / 8.0;
  vAge = a;
  vSeed = seed.w;
  gl_Position = projectionMatrix * v;
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform float much, inked;
uniform vec3 one, two;
varying vec2 vAt;
varying float vSide, vAge, vSeed;
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  #define h(q) fract(sin(dot(q, vec2(41.3, 289.1))) * 45758.5)
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float r = length(vAt);
  float body = smoothstep(1.0, 0.1, r) * (0.35 + 0.95 * n(vAt * 2.3 + vSeed * 40.0) * n(vAt * 4.9 + vSeed * 90.0 + 3.0) * 2.0);
  float a = body * sin(3.1416 * vAge) * much;
  if (inked > 0.5) { gl_FragColor = vec4(1.0, 1.0, 1.0, a * 0.75); return; }
  vec3 c = mix(one, two, smoothstep(-0.6, 0.6, vSide)) * 0.75 + 0.12;
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb, a * 0.5);
}`,
      }),
      PUFFS,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 17;
  }
  step(t: number, much: number, one: Color, two: Color) {
    this.mesh.visible = much > 0.01;
    const u = this.mesh.material.uniforms as Record<string, { value: unknown }>;
    (u.t as { value: number }).value = t;
    (u.much as { value: number }).value = much;
    (u.one as { value: Color }).value.copy(one);
    (u.two as { value: Color }).value.copy(two);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
