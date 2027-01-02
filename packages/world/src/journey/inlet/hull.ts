import * as T from "three";

/** So many cuts there are along it, and points on each side of one. */
const LONG = 64;
const ROUND = 14;
/** Half of its length is 1. How thick its sides are, next to that. */
const THICK = 0.026;

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/**
 * A canoe out of one trunk, as it is at `s`, from the stern (-1) to the bow (1): half as wide as its rim is, how high the rim
 * is there, and its keel. `open`: as narrow as it was carved, 0, or opened by the steam, 1. Opened, its sides lie outwards, so
 * that the rim gets lower in the middle, and the two ends stand higher than the rest.
 */
export function cut(s: number, open: number): { half: number; rim: number; keel: number } {
  const a = Math.abs(s);
  const full = (1 - a ** 2.7) ** 0.72;
  const half = full * (0.125 + open * 0.15);
  const end = s > 0 ? 0.12 : 0.07;
  const rim = 0.3 + 0.012 * (1 - a) - open * 0.055 * full + open * end * smooth(0.35, 1, a) + 0.03 * a ** 6;
  const keel = 0.02 + 0.075 * open * a ** 3 + 0.05 * a ** 9;
  return { half, rim, keel };
}
/** One side after the other, outside from rim to rim and back inside. */
function points(open: number): Float32Array {
  const out: number[] = [];
  for (let i = 0; i <= LONG; i++) {
    const s = (i / LONG) * 2 - 1;
    const { half, rim, keel } = cut(s, open);
    for (const inner of [0, 1]) {
      const w = Math.max(0, half - inner * THICK);
      const low = Math.min(rim - 0.01, keel + inner * THICK * 1.5);
      for (let j = 0; j <= ROUND * 2; j++) {
        const q = (inner ? 1 - j / (ROUND * 2) : j / (ROUND * 2)) * 2 - 1;
        const t = (q * Math.PI) / 2;
        // Round below, and with nearly upright sides as long as it is narrow.
        const y = rim - (rim - low) * Math.abs(Math.cos(t)) ** (0.8 + open * 0.25);
        const z = w * Math.sign(q) * Math.abs(Math.sin(t)) ** (0.72 + open * 0.2);
        // The bow reaches out over the water, the more the higher it is.
        const up = (y - low) / (rim - low);
        out.push(s * 0.94 + Math.sign(s) * Math.abs(s) ** 8 * (0.02 + 0.06 * up + 0.05 * open * up), y, z);
      }
    }
  }
  return new Float32Array(out);
}
/** Its form as it was carved, and beside it that of the open one (`to`, `side`), so that it can go from one to the other. */
export function hull(): T.BufferGeometry {
  const many = (ROUND * 2 + 1) * 2;
  const index: number[] = [];
  for (let i = 0; i < LONG; i++)
    for (let j = 0; j < many; j++) {
      const k = (j + 1) % many;
      const [a, b, c, d] = [i * many + j, i * many + k, (i + 1) * many + j, (i + 1) * many + k];
      index.push(a, c, b, b, c, d);
    }
  const [was, now] = [0, 1].map((open) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(points(open), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }) as [T.BufferGeometry, T.BufferGeometry];
  was.setAttribute("to", now.getAttribute("position"));
  was.setAttribute("side", now.getAttribute("normal"));
  const uv = new Float32Array((LONG + 1) * many * 2);
  const inner = new Float32Array((LONG + 1) * many);
  for (let i = 0; i <= LONG; i++)
    for (let j = 0; j < many; j++) {
      const n = i * many + j;
      uv[n * 2] = (i / LONG) * 2.6;
      uv[n * 2 + 1] = (j / (ROUND * 2)) * 1.05;
      inner[n] = j > ROUND * 2 ? 1 : 0;
    }
  was.setAttribute("uv", new T.BufferAttribute(uv, 2));
  was.setAttribute("inner", new T.BufferAttribute(inner, 1));
  return was;
}
const vertexShader = `attribute vec3 to,side;attribute float inner;uniform float open;varying vec3 n,eye;varying vec2 u;varying float in_,high,up;
void main(){u=uv;in_=inner;vec3 q=mix(position,to,open);high=q.y;n=normalize(mat3(modelMatrix)*mix(normal,side,open));vec4 p=modelMatrix*vec4(q,1.);up=p.y;eye=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const fragmentShader = `uniform vec3 sun,dim;uniform sampler2D map;uniform float wet,water;varying vec3 n,eye;varying vec2 u;varying float in_,high,up;
void main(){if(up<water)discard;vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);float k=smoothstep(-.14,.3,dot(N,sun));vec3 wood=texture2D(map,u).rgb;
 wood=mix(wood*vec3(1.22,1.16,1.05),wood,step(.5,1.-in_));
 vec3 c=wood*mix(vec3(.52,.4,.55),vec3(1.14,1.08,1.),k);c*=1.-in_*.42*(1.-smoothstep(.08,.3,high));
 c*=mix(vec3(1.),vec3(.72,.66,.66),wet*in_);
 c+=.1*smoothstep(.3,.62,pow(max(0.,dot(N,normalize(sun+normalize(eye)))),24.))*(1.+wet);
 gl_FragColor=vec4(c*dim,1.);
 #include <colorspace_fragment>
}`;
const inkVertex =
  "attribute vec3 to,side;uniform float open,thick;varying float up;void main(){vec4 p=modelMatrix*vec4(mix(position,to,open),1.);up=p.y;p.xyz+=normalize(mat3(modelMatrix)*mix(normal,side,open))*thick;gl_Position=projectionMatrix*viewMatrix*p;}";
const inkFragment =
  "uniform float water;varying float up;void main(){if(up<water)discard;gl_FragColor=vec4(.011,.008,.013,1.);\n#include <colorspace_fragment>\n}";

/** The canoe, half as long as 1. `set` opens it. */
export class Hull {
  readonly group = new T.Group();
  readonly #uniforms: Record<"open" | "wet" | "water", { value: number }>;
  readonly #own: { dispose(): void }[] = [];
  constructor(map: T.Texture, sun: T.Vector3, dim: T.Color) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.needsUpdate = true;
    const g = hull();
    this.#uniforms = { open: { value: 0 }, wet: { value: 0 }, water: { value: -9 } };
    const wood = new T.ShaderMaterial({
      uniforms: { ...this.#uniforms, map: { value: map }, sun: { value: sun }, dim: { value: dim } },
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
    });
    const ink = new T.ShaderMaterial({
      uniforms: { ...this.#uniforms, thick: { value: 0.012 } },
      vertexShader: inkVertex,
      fragmentShader: inkFragment,
      side: T.BackSide,
    });
    for (const m of [new T.Mesh(g, wood), new T.Mesh(g, ink)]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    this.#own.push(g, wood, ink);
  }
  /** `water`: what is lower than that in the world isn't seen, because it lies under the water. */
  set(now: Partial<Record<"open" | "wet" | "water", number>>) {
    for (const [k, v] of Object.entries(now)) this.#uniforms[k as "open"].value = v;
  }
  dispose() {
    for (const o of this.#own) o.dispose();
  }
}
