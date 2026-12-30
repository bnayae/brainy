import { type Color, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, type Texture } from "three";

const ROWS = 6;
const EACH = 22;
/** How many people there are in the picture: each from behind, standing below and with a hand up above (model/crowd.ts). */
const KINDS = 5;
/** How wide and high one of them is with the empty space around, in metres. */
const [WIDE, HIGH] = [1.36, 2.56];

/** The people in front of the stage, from behind. They jump with the music, and stand and look when there is none. */
export class Crowd {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;

  constructor(inked: boolean) {
    const n = ROWS * EACH;
    this.mesh = new InstancedMesh(
      new PlaneGeometry(WIDE, HIGH).translate(0, HIGH / 2 - 0.05, 0),
      new ShaderMaterial({
        transparent: true,
        uniforms: {
          map: { value: null },
          time: { value: 0 },
          jump: { value: 0 },
          inked: { value: inked ? 1 : 0 },
          one: { value: null },
          two: { value: null },
        },
        vertexShader: /* glsl */ `
#include <common>
uniform float time, jump;
varying vec2 vUv, vTexel;
varying float vSeed, vSide, vAway;
void main() {
  float id = float(gl_InstanceID);
  float seed = fract(sin(id * 12.9898) * 43758.5453);
  float kind = mod(id * 3.0 + floor(id / ${EACH}.0), ${KINDS}.0);
  float flip = step(0.5, fract(seed * 5.7));
  float up = step(0.1 + 0.5 * fract(seed * 9.1), jump);
  vSeed = seed;
  vUv = vec2((mix(uv.x, 1.0 - uv.x, flip) + kind) / ${KINDS}.0, (mix(0.004, 0.996, uv.y) + 1.0 - up) * 0.5);
  vec3 p = position;
  float beat = abs(sin(time * PI + (seed - 0.5) * 0.9));
  p.y += jump * beat * (0.12 + 0.2 * fract(seed * 3.7));
  p.x += (0.02 + jump * 0.07) * uv.y * sin(time * PI * 0.5 + seed * 6.0);
  vec4 at = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  vSide = (instanceMatrix[3].x) / 9.0;
  // Who is too close to be drawn well makes room for the one who looks.
  vAway = -(modelViewMatrix * instanceMatrix * vec4(0.0, 1.2, 0.0, 1.0)).z;
  gl_Position = projectionMatrix * at;
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform sampler2D map;
uniform vec3 one, two;
uniform float inked, jump;
varying vec2 vUv;
varying float vSeed, vSide, vAway;
void main() {
  vec4 t = texture2D(map, vUv);
  float there = step(4.4, vAway);
  if (t.a * there < 0.3) discard;
  if (inked > 0.5) { gl_FragColor = vec4(mix(vec3(1.0), t.rgb, 0.8), t.a * there); return; }
  // They stand in the dark, each in other clothes, and the stage lights the edge of their hair and hands.
  vec3 c = pow(t.rgb, vec3(2.2));
  float gray = dot(c, vec3(0.3, 0.6, 0.1));
  vec3 cloth = 0.5 + 0.5 * cos(6.283 * (vSeed + vec3(0.0, 0.33, 0.67)));
  c = mix(c, gray * (0.5 + cloth), 0.55);
  float top = smoothstep(0.35, 0.95, fract(vUv.y * 2.0));
  c *= mix(vec3(0.10, 0.075, 0.18), vec3(0.34, 0.27, 0.46), top);
  float edge = smoothstep(0.35, 0.95, t.a - texture2D(map, vUv + vec2(0.0, 0.012)).a);
  vec3 lamp = mix(one, two, smoothstep(-0.7, 0.7, vSide));
  c += lamp * (edge * (0.25 + 0.9 * jump) + gray * top * (0.10 + 0.5 * jump));
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb, t.a * there);
}`,
      }),
      n,
    );
    const m = new Matrix4();
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i < EACH; i++) {
        // The far row first, so whoever is closer is drawn over it.
        const k = r * EACH + i;
        const random = (s: number) => {
          const v = Math.sin(k * 78.233 + s) * 43758.5453;
          return v - Math.floor(v);
        };
        const size = 0.96 + random(1) * 0.16;
        m.makeScale(size, size, size).setPosition(
          (i - EACH / 2 + 0.5) * 1.02 + (r % 2) * 0.5 + (random(2) - 0.5) * 0.3,
          0,
          9.1 + r * 1.1 + random(3) * 0.4,
        );
        this.mesh.setMatrixAt(k, m);
      }
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.visible = false;
  }
  /** Their picture. Without it there is nobody. */
  dress(map: Texture | null) {
    (this.mesh.material.uniforms.map as { value: Texture | null }).value = map;
    this.mesh.visible = !!map;
  }
  /** `beats` counts the beats of the music, and `much` is how loud it is, from 0 to 1. */
  step(beats: number, much: number, one: Color, two: Color) {
    const u = this.mesh.material.uniforms as Record<string, { value: unknown }>;
    (u.time as { value: number }).value = beats;
    (u.jump as { value: number }).value = much;
    (u.one as { value: Color }).value = one;
    (u.two as { value: Color }).value = two;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material.uniforms.map as { value: Texture | null }).value?.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
