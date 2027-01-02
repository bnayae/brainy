import * as T from "three";
import { soft } from "./paint";

/** Places along one of them, its head included. */
export const LONG = 22;
/** The last three places are its head: where they are along it, and how wide. */
const HEAD = 0.09;
export const along = (u: number, head = HEAD) => {
  const k = u * (LONG - 1);
  if (k <= LONG - 3) return (k / (LONG - 3)) * (1 - head);
  return k < LONG - 1 ? 1 - head + 1e-4 : 1;
};
const widths = (k: number) => (k < LONG - 2 ? 0.45 + 0.55 * (k / LONG) : k === LONG - 2 ? 3.4 : 0);
const [d, e, n] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];

/** Thin lines with a head, which always look at us: the wind, and what pushes. All of them are drawn in one go. */
export class Ribbons {
  /** Whoever draws one writes it in here first: its places, whether it is white (0), gold (1) or light blue (-1), and how much one sees. */
  static readonly line = Array.from({ length: LONG }, () => new T.Vector3());
  static readonly gold = new Float32Array(LONG);
  static readonly seen = new Float32Array(LONG);
  readonly mesh: T.Mesh;
  /** How much of all of them is seen, from 0 to 1. */
  readonly much = { value: 1 };
  readonly #pos: T.BufferAttribute;
  readonly #look: T.BufferAttribute;

  constructor(count: number) {
    const g = new T.BufferGeometry();
    this.#pos = new T.BufferAttribute(new Float32Array(count * LONG * 6), 3);
    this.#look = new T.BufferAttribute(new Float32Array(count * LONG * 4), 2);
    for (const a of [this.#pos, this.#look]) a.setUsage(T.DynamicDrawUsage);
    const index: number[] = [];
    for (let k = 0; k < count; k++)
      for (let i = 0; i + 1 < LONG; i++) index.push(...[0, 1, 2, 1, 3, 2].map((j) => (k * LONG + i) * 2 + j));
    g.setAttribute("position", this.#pos);
    g.setAttribute("look", this.#look);
    g.setIndex(index);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { much: this.much },
        vertexShader:
          "attribute vec2 look;varying vec2 vL;void main(){vL=look;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform float much;varying vec2 vL;void main(){vec3 c=mix(vec3(.93,.97,1.),vec3(1.,.80,.30),clamp(vL.y,0.,1.));if(vL.y<0.)c=vec3(.56,.86,1.);gl_FragColor=vec4(c,vL.x*much);}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }
  put(i: number, eye: T.Vector3, wide: number) {
    const { line, gold, seen } = Ribbons;
    for (let k = 0; k < LONG; k++) {
      const p = line[k] as T.Vector3;
      const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(LONG - 1, k + 1)]] as [T.Vector3, T.Vector3];
      d.copy(b).sub(a);
      e.copy(p).sub(eye);
      const far = e.length();
      n.crossVectors(d, e).normalize();
      const size = (0.006 + 0.0021 * far) * wide * widths(k);
      const j = (i * LONG + k) * 2;
      this.#pos.setXYZ(j, p.x + n.x * size, p.y + n.y * size, p.z + n.z * size);
      this.#pos.setXYZ(j + 1, p.x - n.x * size, p.y - n.y * size, p.z - n.z * size);
      const much = (seen[k] as number) * soft(1.6, 4, far);
      this.#look.setXY(j, much, gold[k] as number);
      this.#look.setXY(j + 1, much, gold[k] as number);
    }
  }
  done() {
    this.#pos.needsUpdate = true;
    this.#look.needsUpdate = true;
  }
}
