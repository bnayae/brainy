import {
  CanvasTexture,
  Color,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
} from "three";

const ROWS = 5;
const EACH = 26;
/** Three people side by side in one picture. */
const KINDS = 3;

/** Someone from behind, with their hands up. */
function person(c: CanvasRenderingContext2D, kind: number, inked: boolean) {
  const [body, line] = inked ? ["#ffffff", "#111111"] : ["#ffffff", ""];
  c.fillStyle = body;
  c.strokeStyle = line;
  c.lineWidth = 5;
  c.lineCap = "round";
  c.lineJoin = "round";
  const shape = (draw: () => void) => {
    c.beginPath();
    draw();
    c.fill();
    if (inked) c.stroke();
  };
  const arm = (x: number, ex: number, ey: number, hx: number, hy: number) => {
    for (const [w, color] of inked
      ? ([
          [25, line],
          [15, body],
        ] as const)
      : ([[19, body]] as const)) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, 150);
      c.lineTo(ex, ey);
      c.lineTo(hx, hy);
      c.stroke();
    }
    c.strokeStyle = line;
    c.lineWidth = 5;
    shape(() => c.arc(hx, hy - 6, 11, 0, 7));
  };
  if (kind === 0) {
    arm(40, 22, 98, 34, 40);
    arm(88, 106, 98, 96, 36);
  } else if (kind === 1) arm(88, 108, 92, 92, 24);
  else arm(40, 20, 104, 30, 52);
  shape(() => {
    c.moveTo(24, 260);
    c.quadraticCurveTo(24, 142, 46, 136);
    c.lineTo(82, 136);
    c.quadraticCurveTo(104, 142, 104, 260);
  });
  shape(() => c.ellipse(64, 104, 23, 28, 0, 0, 7));
  if (kind === 1) shape(() => c.ellipse(64, 76, 10, 9, 0, 0, 7));
  // A phone with its light on.
  if (kind === 1) {
    c.fillStyle = inked ? "#111111" : "#ff0000";
    c.fillRect(83, 2, 18, 13);
  }
}

/** The people in front of the stage, from behind. They jump with the music, and stand still when there is none. */
export class Crowd {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  #map: CanvasTexture;

  constructor(inked: boolean, light: string) {
    const canvas = document.createElement("canvas");
    canvas.width = 128 * KINDS;
    canvas.height = 256;
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    for (let k = 0; k < KINDS; k++) {
      c.save();
      c.translate(128 * k, 0);
      person(c, k, inked);
      c.restore();
    }
    this.#map = new CanvasTexture(canvas);
    this.#map.colorSpace = SRGBColorSpace;
    const n = ROWS * EACH;
    this.mesh = new InstancedMesh(
      new PlaneGeometry(1.05, 2.1).translate(0, 1.05, 0),
      new ShaderMaterial({
        transparent: true,
        uniforms: {
          map: { value: this.#map },
          time: { value: 0 },
          jump: { value: 0 },
          glow: { value: 0 },
          inked: { value: inked ? 1 : 0 },
          color: { value: new Color(light) },
        },
        vertexShader: /* glsl */ `
uniform float time, jump;
varying vec2 vUv;
varying float vRow, vSeed;
void main() {
  float id = float(gl_InstanceID);
  float seed = fract(sin(id * 12.9898) * 43758.5453);
  float kind = floor(fract(seed * 7.31) * ${KINDS}.0);
  vSeed = seed;
  vRow = floor(id / ${EACH}.0) / ${ROWS}.0;
  vUv = vec2((uv.x + kind) / ${KINDS}.0, uv.y);
  vec3 p = position;
  float beat = abs(sin(time * 3.14159 + (seed - 0.5) * 0.9));
  p.y += jump * beat * (0.16 + 0.22 * fract(seed * 3.7));
  p.x += jump * 0.08 * uv.y * sin(time * 1.57 + seed * 6.0);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform sampler2D map;
uniform vec3 color;
uniform float inked, glow, time;
varying vec2 vUv;
varying float vRow, vSeed;
void main() {
  vec4 t = texture2D(map, vUv);
  if (t.a < 0.5) discard;
  if (inked > 0.5) { gl_FragColor = vec4(t.rgb, 1.0); return; }
  float phone = step(0.5, t.r) * step(t.g, 0.2) * step(0.35, vSeed);
  // Dark from behind, with the light of the stage around the edges.
  float edge = 1.0 - smoothstep(0.55, 1.0, texture2D(map, vUv + vec2(0.0, 0.03)).a);
  vec3 cloth = mix(vec3(0.030, 0.024, 0.070), vec3(0.065, 0.040, 0.120), vSeed) * (1.0 + vRow);
  vec3 c = cloth + color * (0.16 + glow * 0.9) * edge + color * glow * 0.10;
  c = mix(c, vec3(1.0, 0.97, 0.9), phone);
  gl_FragColor = sRGBTransferOETF(vec4(c, 1.0));
}`,
      }),
      n,
    );
    const m = new Matrix4();
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i < EACH; i++) {
        const k = r * EACH + i;
        const random = (s: number) => {
          const v = Math.sin(k * 78.233 + s) * 43758.5453;
          return v - Math.floor(v);
        };
        const size = 0.92 + random(1) * 0.2;
        m.makeScale(size, size, size).setPosition(
          (i - EACH / 2 + 0.5) * 0.92 + (r % 2) * 0.46 + (random(2) - 0.5) * 0.3,
          0,
          9 + r * 0.95 + random(3) * 0.35,
        );
        this.mesh.setMatrixAt(k, m);
      }
    this.mesh.frustumCulled = false;
  }
  /** `beats` counts the beats of the music, and `much` is how loud it is, from 0 to 1. */
  step(beats: number, much: number, glow: Color) {
    const u = this.mesh.material.uniforms as Record<string, { value: unknown }>;
    (u.time as { value: number }).value = beats;
    (u.jump as { value: number }).value = much;
    (u.glow as { value: number }).value = much;
    (u.color as { value: Color }).value.copy(glow);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.#map.dispose();
    this.mesh.dispose();
  }
}
