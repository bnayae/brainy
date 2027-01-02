import * as T from "three";
import { CAULDRON } from "./eye";
import { Pours } from "./life";
import type { Brew } from "./painting";

/** One's own bottles go round on a track before the cauldron. The one in front stands under the tap. */
const ROUND = 1.38;
const FOOT = 0.225;
const HIGH = 0.4;
/** From one bottle to the next, in radians. */
const NEXT = 0.33;
const TAP: readonly [number, number, number] = [CAULDRON.x, 0.64, CAULDRON.z + ROUND];
/** So full is a bottle that is full, as a part of how high it is. */
const FULL = 0.62;

const linear = (hex: string, to: T.Vector3) => {
  const c = new T.Color().setStyle(hex, T.LinearSRGBColorSpace);
  return to.set(c.r, c.g, c.b);
};
interface Flask {
  mesh: T.Mesh;
  u: {
    colour: { value: T.Vector3 };
    bright: { value: T.Vector3 };
    level: { value: number };
    lit: { value: number };
  };
  /** How full it gets. */
  to: number;
  /** How much what is in it shines by itself. */
  own: number;
}

/** The small bottles that one fills. */
export class Flasks {
  readonly group = new T.Group();
  readonly #all: Flask[] = [];
  readonly #tap = new Pours([TAP], 0.022);
  readonly #shape: T.BufferGeometry;
  /** Which of them stands under the tap, and how far the track has turned to it. */
  #front = 0;
  #at = 0;
  #glow = 0;
  constructor(many: number) {
    const P: [number, number][] = [[0.001, 0], [0.24, 0.01], [0.36, 0.1], [0.4, 0.26], [0.34, 0.42], [0.2, 0.56], [0.12, 0.66], [0.115, 0.92], [0.16, 0.96], [0.15, 1]]; // biome-ignore format: its outline
    const line = new T.SplineCurve(P.map(([x, y]) => new T.Vector2(x, y))).getPoints(34);
    this.#shape = new T.LatheGeometry(line, 28);
    for (let i = 0; i < many; i++) {
      const u = {
        colour: { value: new T.Vector3(1, 1, 1) },
        bright: { value: new T.Vector3(1, 1, 1) },
        level: { value: 0 },
        lit: { value: 0 },
      };
      const mesh = new T.Mesh(
        this.#shape,
        new T.ShaderMaterial({
          uniforms: u,
          transparent: true,
          depthWrite: false,
          vertexShader: /* glsl */ `
varying vec3 n, v;
varying float high;
void main() {
  high = position.y;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  n = normalize(normalMatrix * normal);
  v = normalize(-p.xyz);
  gl_Position = projectionMatrix * p;
}`,
          fragmentShader: /* glsl */ `
uniform vec3 colour, bright;
uniform float level, lit;
varying vec3 n, v;
varying float high;
void main() {
  float f = dot(normalize(n), v), side = normalize(n).x;
  float wet = smoothstep(0.012, -0.012, high - level) * step(0.01, level);
  // Lit from the left and above, darker where it turns away, and a bright line where it ends.
  vec3 c = colour * mix(0.62, 1.0, smoothstep(0.35, 0.05, side)) * mix(0.7, 1.0, smoothstep(0.3, 0.44, f));
  c = mix(c, bright, smoothstep(0.05, 0.02, abs(high - level + 0.03)) * 0.75);
  c += bright * lit * 0.5;
  float streak = smoothstep(0.09, 0.05, abs(side + 0.5)) * smoothstep(0.1, 0.16, high) * smoothstep(0.52, 0.46, high);
  c = mix(c, vec3(1.0, 0.98, 0.94), streak * 0.85);
  // Also where it is so narrow that the line would fall between two dots.
  float thin = fwidth(f);
  float ink = smoothstep(0.3 + 1.3 * thin, 0.16 + 0.5 * thin, f);
  float glass = 0.16 + 0.5 * streak;
  vec3 all = mix(mix(vec3(0.82, 0.9, 1.0), c, wet), vec3(0.06, 0.04, 0.09), ink);
  gl_FragColor = vec4(all, max(mix(glass, 1.0, wet), ink * 0.92));
}`,
        }),
      );
      mesh.scale.setScalar(HIGH);
      this.group.add(mesh);
      this.#all.push({ mesh, u, to: 0, own: 0 });
    }
    this.group.add(this.#tap.group);
    this.step(0, true);
  }
  /** These are full, and the next one stands under the tap. */
  show(brews: readonly Brew[], now = false) {
    this.#all.forEach((f, i) => {
      const b = brews[i];
      f.to = b ? FULL : 0;
      if (b) this.#paint(f, b);
      if (now || !b) f.u.level.value = f.to;
    });
    this.#front = Math.min(brews.length, this.#all.length - 1);
    if (now) this.#at = this.#front;
  }
  #paint(f: Flask, b: Brew) {
    linear(b.colour, f.u.colour.value);
    linear(b.bright, f.u.bright.value);
    f.own = Math.max(0, Math.min(0.6, (b.light - 1.5) * 0.5));
  }
  /** Fills the one under the tap. */
  fill(b: Brew) {
    const f = this.#all[this.#front];
    if (!f) return;
    this.#paint(f, b);
    f.to = FULL;
    this.#glow = 1;
    this.#tap.colour(0, b.colour, b.bright);
  }
  /** Where the one under the tap is, in the room. */
  get under(): readonly [number, number, number] {
    return [TAP[0], FOOT + HIGH * 0.5, TAP[2]];
  }
  step(dt: number, calm: boolean) {
    this.#at += (this.#front - this.#at) * (calm || !dt ? 1 : 1 - Math.exp(-dt * 4));
    let runs = false;
    this.#all.forEach((f, i) => {
      const turn = (i - this.#at) * -NEXT;
      f.mesh.position.set(CAULDRON.x + ROUND * Math.sin(turn), FOOT, CAULDRON.z + ROUND * Math.cos(turn));
      const { level } = f.u;
      if (level.value < f.to) {
        level.value = Math.min(f.to, level.value + dt * 0.42);
        runs ||= i === this.#front;
      }
      f.u.lit.value = Math.max(f.own, i === this.#front ? this.#glow : 0);
    });
    if (!runs) this.#glow = Math.max(0, this.#glow - dt * 0.6);
    const now = this.#all[this.#front];
    this.#tap.much[0] = runs ? 1 : 0;
    this.#tap.step(dt, FOOT + HIGH * (now?.u.level.value ?? 0));
  }
  dispose() {
    this.#tap.dispose();
    this.#shape.dispose();
    for (const f of this.#all) (f.mesh.material as T.Material).dispose();
  }
}
