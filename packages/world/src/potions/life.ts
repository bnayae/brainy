import * as T from "three";
import { CAULDRON, MOUTHS, roundAt } from "./eye";

const linear = (hex: string, to: T.Vector3) => {
  const c = new T.Color().setStyle(hex, T.LinearSRGBColorSpace);
  return to.set(c.r, c.g, c.b);
};
const rough = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

/** What runs out of pipes, each in its own colour, and the rings where it falls in. `thick`: half as wide as it runs, in metres. */
export class Pours {
  readonly group = new T.Group();
  /** How much runs from each, from 0 to 1. */
  readonly much: number[] = [0, 0, 0];
  readonly #runs: { u: Record<string, T.IUniform>; mesh: T.Mesh; ring: T.Mesh; now: number }[];
  readonly #own: { dispose(): void }[] = [];
  constructor(mouths: readonly (readonly [number, number, number])[] = MOUTHS, thick = 0.045) {
    const pipe = new T.CylinderGeometry(1, 1, 1, 10, 12, true).translate(0, -0.5, 0);
    const disc = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.#own.push(pipe, disc);
    this.#runs = mouths.map(([x, y, z]) => {
      const u = {
        colour: { value: new T.Vector3(1, 1, 1) },
        bright: { value: new T.Vector3(1, 1, 1) },
        time: { value: 0 },
        much: { value: 0 },
        thick: { value: thick },
      };
      const run = new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
uniform float time, much, thick;
varying vec2 at;
varying float side;
void main() {
  at = uv;
  float down = 1.0 - uv.y;
  float wide = thick * much * (1.0 - 0.3 * down + 0.12 * sin(down * 22.0 - time * 17.0));
  vec3 p = vec3(position.x * wide, position.y, position.z * wide);
  side = (modelViewMatrix * vec4(normal, 0.0)).x;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform vec3 colour, bright;
uniform float time;
varying vec2 at;
varying float side;
void main() {
  float streak = smoothstep(0.35, 0.2, abs(side + 0.25)) * (0.6 + 0.4 * sin(at.y * 30.0 + time * 24.0));
  vec3 c = mix(colour * mix(1.0, 0.62, smoothstep(0.1, 0.9, side)), bright, streak * 0.8);
  gl_FragColor = vec4(mix(c, vec3(0.06, 0.04, 0.09), smoothstep(0.86, 0.96, abs(side))), 0.96);
}`,
      });
      const splash = new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: /* glsl */ `
uniform vec3 colour, bright;
uniform float time, much;
varying vec2 q;
void main() {
  float r = length(q);
  float w = smoothstep(0.55, 0.95, sin(r * 24.0 - time * 11.0)) * smoothstep(1.0, 0.25, r) + smoothstep(0.24, 0.16, r);
  gl_FragColor = vec4(mix(colour, bright, 0.75), w * much * 0.85);
}`,
      });
      const mesh = new T.Mesh(pipe, run);
      mesh.position.set(x, y, z);
      const ring = new T.Mesh(disc, splash);
      ring.position.set(x, 0, z);
      ring.scale.setScalar(thick * 7.5);
      mesh.renderOrder = ring.renderOrder = 2;
      mesh.visible = ring.visible = false;
      this.group.add(mesh, ring);
      this.#own.push(run, splash);
      return { u, mesh, ring, now: 0 };
    });
  }
  colour(i: number, colour: string, bright: string) {
    const u = this.#runs[i]?.u;
    if (!u) return;
    linear(colour, u.colour?.value);
    linear(bright, u.bright?.value);
  }
  /** `level`: how high it stands where it falls in. */
  step(dt: number, level: number) {
    this.#runs.forEach((r, i) => {
      const to = this.much[i] ?? 0;
      r.now += (to - r.now) * (1 - Math.exp(-dt * 9));
      if (!to && r.now < 0.02) r.now = 0;
      r.mesh.visible = r.ring.visible = r.now > 0;
      if (r.u.much) r.u.much.value = r.now;
      if (r.u.time) r.u.time.value += dt;
      r.mesh.scale.y = r.mesh.position.y - level;
      r.ring.position.y = level + 0.01;
    });
  }
  dispose() {
    for (const o of this.#own) o.dispose();
  }
}

/** So many needles stand over what froze. */
const NEEDLES = 84;
/** How high they stand, in metres. */
const TALL = 1.5;

/** Needles of crystal that grow out of the cauldron, first where it was touched and then all the way to the glass. */
export class Needles {
  readonly mesh: T.InstancedMesh;
  readonly #u = {
    front: { value: 0 },
    touch: { value: new T.Vector3() },
    other: { value: new T.Vector3() },
    top: { value: 0 },
    lit: { value: 1 },
  };
  constructor(level: number) {
    this.#u.top.value = level;
    // Six sides, and a point that is cut askew, as such needles have.
    const g = new T.CylinderGeometry(0.55, 1, 1, 6, 1).translate(0, 0.5, 0).toNonIndexed();
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0.9) {
        p.setXYZ(i, p.getX(i) * 0.5, 1 + p.getX(i) * 0.12, p.getZ(i) * 0.5);
      }
    g.computeVertexNormals();
    const paint = new T.ShaderMaterial({
      uniforms: this.#u,
      vertexShader: /* glsl */ `
uniform float front, top;
uniform vec3 touch, other;
varying vec3 n;
varying float high, own, side;
void main() {
  side = uv.x * 6.0;
  vec3 foot = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  own = fract(foot.x * 17.3 + foot.z * 9.1);
  float grown = smoothstep(0.0, 0.5, front - min(distance(vec2(foot.x, top), touch.xy), other.z > 0.5 ? distance(vec2(foot.x, top), other.xy) : 99.0) - 0.12 * own);
  high = position.y;
  vec4 p = instanceMatrix * vec4(position.x * sqrt(grown), position.y * grown, position.z * sqrt(grown), 1.0);
  n = normalize(mat3(instanceMatrix) * (normal / vec3(1.0)));
  gl_Position = projectionMatrix * viewMatrix * p;
}`,
      fragmentShader: /* glsl */ `
uniform float lit;
varying vec3 n;
varying float high, own, side;
void main() {
  vec3 m = normalize(n);
  // Three flat tones, as a painter would lay them: the lamps before it, the evening behind it, and the shade between.
  float d = dot(m, normalize(vec3(-0.45, 0.35, 0.8)));
  vec3 c = mix(vec3(0.50, 0.66, 0.82), vec3(0.67, 0.83, 0.93), step(0.0, d));
  c = mix(c, vec3(0.87, 0.93, 0.97), step(0.55, d + 0.14 * own));
  c *= mix(vec3(0.72, 0.86, 0.97), vec3(1.0), smoothstep(0.0, 0.75, high));
  c += vec3(0.05, 0.03, 0.01) * smoothstep(0.3, 1.0, m.y);
  // A thin line of ink along each edge, and a lighter face beside it.
  float near = abs(fract(side + 0.5) - 0.5) / max(fwidth(side), 0.0001);
  c = mix(c, vec3(0.20, 0.30, 0.48), smoothstep(1.3, 0.4, near) * 0.6);
  gl_FragColor = vec4(c * lit, 1.0);
}`,
    });
    this.mesh = new T.InstancedMesh(g, paint, NEEDLES);
    const by = rough(29);
    const [m, q, e] = [new T.Matrix4(), new T.Quaternion(), new T.Euler()];
    const wide = roundAt(level) * 0.9;
    for (let i = 0; i < NEEDLES; i++) {
      const turn = i * 2.39996;
      const r = Math.sqrt((i + 0.5) / NEEDLES) * wide;
      const [x, z] = [Math.cos(turn) * r, Math.sin(turn) * r];
      // Those in the middle open like a flower. Those by the glass stay low, and bend in with it.
      const out = r / wide;
      const lean = (out < 0.62 ? 0.5 * out : -0.34 * out) + (by() - 0.5) * 0.16;
      e.set(Math.sin(turn) * lean, by() * 6, -Math.cos(turn) * lean);
      q.setFromEuler(e);
      const high = TALL * (0.62 + 0.38 * by()) * Math.max(0.2, 1 - 1.02 * out);
      const thick = (0.1 + 0.05 * by()) * (1.1 - 0.4 * out);
      m.compose(
        new T.Vector3(CAULDRON.x + x, level - 0.06, CAULDRON.z + z),
        q,
        new T.Vector3(thick, high, thick),
      );
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }
  /** `front`: how far it froze from where it was touched, in metres. */
  step(front: number, touch: T.Vector3, other: T.Vector3) {
    this.#u.front.value = front;
    this.#u.touch.value.copy(touch);
    this.#u.other.value.copy(other);
    this.mesh.visible = front > 0.02;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
    this.mesh.dispose();
  }
}
