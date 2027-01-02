import * as T from "three";
import { CAULDRON } from "./eye";

const MANY = 46;
/** Sparks of what is in the cauldron, which rise from it and go out, and dust in the light of the lamps. */
export class Motes {
  readonly mesh: T.Points;
  readonly #u = {
    time: { value: 0 },
    colour: { value: new T.Vector3(1, 1, 1) },
    much: { value: 1 },
    dot: { value: 3 },
  };
  constructor() {
    const g = new T.BufferGeometry();
    const at = new Float32Array(MANY * 3);
    const own = new Float32Array(MANY * 3);
    let s = 11;
    const by = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < MANY; i++) {
      const dust = i % 3 === 0;
      const [turn, r] = [by() * 6.28, Math.sqrt(by()) * 0.8];
      at.set(
        dust
          ? [(by() - 0.5) * 7, 1 + by() * 4.5, -4 + by() * 4]
          : [CAULDRON.x + r * Math.cos(turn), CAULDRON.rim - 0.3, CAULDRON.z + r * Math.sin(turn)],
        i * 3,
      );
      own.set([by(), 0.5 + by(), dust ? 1 : 0], i * 3);
    }
    g.setAttribute("position", new T.BufferAttribute(at, 3));
    g.setAttribute("own", new T.BufferAttribute(own, 3));
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: this.#u,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: /* glsl */ `
attribute vec3 own;
uniform float time, dot_;
varying float seen, dust;
void main() {
  dust = own.z;
  float t = fract(own.x + time * (0.05 + 0.07 * own.y) * (1.0 - 0.6 * dust));
  vec3 p = position;
  p.y += t * mix(2.1, 0.5, dust);
  p.x += 0.16 * sin(t * 9.0 + own.x * 40.0);
  p.z += 0.1 * cos(t * 7.0 + own.x * 30.0);
  seen = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.45, t) * mix(1.0, 0.35, dust);
  vec4 q = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * q;
  gl_PointSize = dot_ * own.y * mix(0.05, 0.04, dust) / -q.z;
}`.replaceAll("dot_", "much_"),
        fragmentShader: /* glsl */ `
uniform vec3 colour;
uniform float much;
varying float seen, dust;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = (smoothstep(1.0, 0.0, d) * 0.5 + smoothstep(0.4, 0.2, d)) * seen;
  gl_FragColor = vec4(mix(colour * 0.7 + 0.3, vec3(1.0, 0.82, 0.55), dust) * a * mix(much, 1.0, dust), 1.0);
}`,
      }),
    );
    (this.mesh.material as T.ShaderMaterial).uniforms.much_ = this.#u.dot;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
  }
  /** `high`: how many real pixels a metre has at a distance of one metre. */
  step(dt: number, colour: T.Vector3, much: number, high: number) {
    this.#u.time.value += dt;
    this.#u.colour.value.copy(colour);
    this.#u.much.value = Math.min(1, much * 0.4);
    this.#u.dot.value = high;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
  }
}
