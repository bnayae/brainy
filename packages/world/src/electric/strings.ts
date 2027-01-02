import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HALF, mid } from "./way";

type Point = readonly [number, number, number];
/** A cable between two hooks: from, to, how low it hangs, and into how many parts its bulbs divide it. */
type Cable = readonly [Point, Point, number, number];
/** Over the street. Each of them has three ways of its own to the same source, and so one of them shines without the others. */
export const OVER: readonly (readonly Cable[])[] = [
  [[[-6.9, 12.2, -3.5], [6.9, 13.6, -7.5], 1.7, 16]],
  [[[-7.2, 11.2, -14], [6.9, 12.6, -11.5], 1.5, 16]],
];
export const WAYS = 3;
/** Along a house, from hook to hook: on which side of the street, from where to where along it, and how high. */
const along = (side: -1 | 1, from: number, to: number, y: number): Cable[] => {
  const n = Math.max(1, Math.round(Math.abs(to - from) / 3));
  const hook = (i: number): Point => {
    const z = from + ((to - from) * i) / n;
    return [mid(z) + side * (HALF - 0.16), y, z];
  };
  return Array.from({ length: n }, (_, i): Cable => [hook(i), hook(i + 1), 0.34, 5]);
};
/** In a row along the houses, one house after another to the last one, in the order in which they light up. */
export const HOUSES: readonly (readonly Cable[])[] = [
  along(-1, 2.6, -4.9, 5.2),
  along(-1, -5.5, -11.7, 5.35),
  along(1, 4.3, -5.9, 5.75),
  along(1, -7.6, -13.7, 5.75),
  along(-1, -12.1, -17.9, 5.35),
  along(-1, 11.5, 3.2, 5.2),
];
/** Under the awning of the cafe. They hang on one dimmer, and shine as strong as it lets them. */
export const CAFE: readonly (readonly Cable[])[] = [
  [
    [[-4.42, 3.16, -5.5], [-4.42, 3.16, -7.6], 0.26, 5],
    [[-4.42, 3.16, -7.6], [-4.55, 3.16, -9.7], 0.26, 5],
    [[-4.55, 3.16, -9.7], [-4.75, 3.16, -11.8], 0.26, 5],
  ],
];
/** A bulb with the light around it, in metres. */
const WIDE = 0.95;

/** They hang also while there is no power: then they are grey glass. Each bulb is drawn by the graphics card, with its cap, a
 * line of ink around the glass and the light around it, so it is sharp from near and from far, and costs no triangles. */
export class Strings {
  readonly group = new T.Group();
  readonly halo: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u = { h: { value: 1 } };
  readonly #on: T.BufferAttribute;
  /** To which of the groups each bulb belongs. */
  readonly #of: readonly number[];

  /** `ways`: into how many parts the bulbs of a group are divided, which light up one after another. */
  constructor(groups: readonly (readonly Cable[])[], ways = 1) {
    const bulbs: T.Vector3[] = [];
    const of: number[] = [];
    const ropes: T.BufferGeometry[] = [];
    groups.forEach((cables, k) => {
      for (const [a, b, sag, count] of cables) {
        const at = (t: number) =>
          new T.Vector3(...a)
            .lerp(new T.Vector3(...b), t)
            .setY(a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t));
        const line = new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
        ropes.push(new T.TubeGeometry(line, sag > 1 ? 24 : 10, 0.024, 3));
        for (let i = 1; i < count; i++) {
          bulbs.push(at(i / count).add(new T.Vector3(0, -0.2, 0)));
          of.push(k * ways + Math.floor(((i - 1) / (count - 1)) * ways));
        }
      }
    });
    this.#of = of;
    this.#on = new T.Float32BufferAttribute(new Float32Array(of.length), 1);
    this.group.add(new T.Mesh(mergeGeometries(ropes), new T.MeshBasicMaterial({ color: "#12121c" })));
    for (const g of ropes) g.dispose();
    this.halo = new T.Points(
      new T.BufferGeometry().setFromPoints(bulbs).setAttribute("lit", this.#on),
      new T.ShaderMaterial({
        uniforms: this.#u,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: `uniform float h;attribute float lit;varying float on;void main(){on=lit;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=h*projectionMatrix[1][1]*.5*${WIDE.toFixed(2)}/max(.1,-p.z);gl_Position=projectionMatrix*p;}`,
        fragmentShader: `precision highp float;varying float on;void main(){vec2 p=(gl_PointCoord-.5)*${WIDE.toFixed(2)};p.y=-p.y;float w=fwidth(p.x);
// The glass is round below and narrow where the cap holds it.
float d=length(vec2(p.x/(1.-.34*smoothstep(-.02,.13,p.y)),p.y))-.105,cap=max(abs(p.x)-.050,abs(p.y-.155)-.050);
float glass=smoothstep(w,-w,d),line=smoothstep(.016+w,.016-w,d),hat=smoothstep(w,-w,cap);
vec3 lit=mix(vec3(1.,.97,.80),vec3(.97,.72,.30),smoothstep(.015,.105,length(p+vec2(0.,.012)))),off=mix(vec3(.52,.58,.70),vec3(.30,.35,.47),smoothstep(-.06,.09,length(p+vec2(.03,-.03))-.03));
vec3 c=mix(vec3(.10,.085,.10),mix(off,lit,on),glass);c=mix(c,mix(vec3(.10,.10,.13),vec3(.34,.27,.20),step(p.x,.0)*.7),hat);float a=max(line,hat),r=length(p)/${(WIDE / 2).toFixed(3)},k=max(0.,1.-r);
gl_FragColor=vec4(mix(vec3(1.,.66,.28)*(pow(k,2.6)*.62)*on,c,a),a);}`,
      }),
    );
    this.halo.frustumCulled = false;
    this.halo.renderOrder = 5;
    this.group.add(this.halo);
  }
  /** How much each group of them gives light. `high`: how many real pixels high the picture is. */
  set(much: readonly number[], high: number) {
    this.#of.forEach((k, i) => {
      this.#on.setX(i, much[k] ?? 0);
    });
    this.#on.needsUpdate = true;
    this.#u.h.value = high;
  }
  dispose() {
    for (const o of this.group.children)
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
      }
  }
}
