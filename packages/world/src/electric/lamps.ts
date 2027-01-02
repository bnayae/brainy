import * as T from "three";
import type { PlaceScene } from "../town/scene";
import { BULB, LAMPS, RISE } from "./way";

/** The lamp from the side: how high, and how far from its middle, in metres. It was measured on the painting. */
const SIDE: readonly (readonly [high: number, r: number])[] = [
  [0, 0.278],
  [0.2, 0.28],
  [0.62, 0.172],
  [1.08, 0.105],
  [4.28, 0.088],
  [4.62, 0.25],
  [4.95, 0.302],
  [5.12, 0.28],
  [5.3, 0.305],
  [5.72, 0.442],
  [5.9, 0.498],
  [6.2, 0.525],
  [6.48, 0.445],
  [6.62, 0.345],
  [6.81, 0.07],
  [6.825, 0],
];
/** From every side two of these are exactly at its edges, because it turns with whoever looks. */
const ROUND = 12;
/** What was measured is too few for the glass: its edge is a curve through it. */
const EDGE: readonly (readonly [high: number, r: number])[] = (() => {
  const foot = SIDE.findIndex(([h]) => h === 5.3);
  const glass = SIDE.slice(foot);
  const curve = new T.CatmullRomCurve3(glass.map(([h, r]) => new T.Vector3(r, h, 0)));
  const n = (glass.length - 1) * 4;
  return [
    ...SIDE.slice(0, foot),
    ...Array.from({ length: n + 1 }, (_, i) => {
      const p = curve.getPoint(i / n);
      return [p.y, Math.max(0, p.x)] as const;
    }),
  ];
})();
/** On the picture of the street (design/2027-01-02-electric-street/rects.json): the foot of the unlit lamp, how much a metre is there,
 * and how far beside it the lit one is. */
const PICTURE = [2048, 1984] as const;
const METRE = 210 * 0.68;
const FOOT = [(1676 + 130 * 0.68) / PICTURE[0], 1 - (432 + 1452 * 0.68) / PICTURE[1]] as const;
const LIT = (1860 - 1676) / PICTURE[0];
const f = (v: number) => v.toFixed(6);

/** The street lamps: one shape for all of them, drawn in one go. Its painting always looks at whoever looks, so its line is its edge. */
export class Lamps {
  readonly mesh: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly halo: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #on: T.InstancedBufferAttribute;
  readonly #shine: T.BufferAttribute;
  readonly #high = { value: 1 };

  constructor(scene: PlaceScene, picture: T.Texture | undefined) {
    const g = new T.BufferGeometry();
    const at = EDGE.flatMap(([h, r]) =>
      Array.from({ length: ROUND }, (_, i) => {
        const t = (i / ROUND) * 2 * Math.PI;
        return [r * Math.cos(t), h, r * Math.sin(t)];
      }).flat(),
    );
    const index: number[] = [];
    for (let k = 1; k < EDGE.length; k++)
      for (let i = 0; i < ROUND; i++) {
        const [a, b] = [(k - 1) * ROUND + i, (k - 1) * ROUND + ((i + 1) % ROUND)];
        index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND);
      }
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setIndex(index);
    this.#on = new T.InstancedBufferAttribute(new Float32Array(LAMPS.length), 1);
    g.setAttribute("on", this.#on);
    const m = scene.painted(picture, { single: true });
    m.defines = { STEADY: 1 };
    m.vertexShader = `attribute float on;varying vec3 vP;varying vec2 vU;varying float vS,vL,vH;void main(){vec2 o=modelMatrix[3].xz+instanceMatrix[3].xz,d=normalize(cameraPosition.xz-o);vec4 w=modelMatrix*instanceMatrix*vec4(position.x*vec2(d.y,-d.x)+position.z*d,position.y,1.).xzyw;vP=w.xyz;vS=1.;vL=on;vH=position.y;
vU=vec2(${f(FOOT[0])}+dot(w.xz-o,vec2(d.y,-d.x))*${f((METRE / PICTURE[0]) * 0.985)},${f(FOOT[1])}+position.y*${f(METRE / PICTURE[1])});gl_Position=projectionMatrix*viewMatrix*w;}`;
    // The glass of a lit one gives light, and so the night doesn't make it darker.
    m.fragmentShader = m.fragmentShader
      .replace("void main(){", "varying float vL,vH;void main(){")
      .replace(
        "vec4 t=texture2D(map,vU);",
        `vec4 t=mix(texture2D(map,vU),texture2D(map,vU+vec2(${f(LIT)},0.)),vL);`,
      )
      .replace(
        /}$/,
        "gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(pow(t.rgb,vec3(1.5))*vec3(1.06,.98,.86),vec3(1.,.98,.86),smoothstep(.50,.78,t.b)),vL*smoothstep(5.08,5.14,vH));}",
      );
    this.mesh = new T.InstancedMesh(g, m, LAMPS.length);
    LAMPS.forEach(({ x, z }, i) => {
      this.mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(x, RISE - 0.01, z));
    });
    this.mesh.frustumCulled = false;

    const points = new T.BufferGeometry();
    points.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        LAMPS.flatMap(({ x, z }) => [x, RISE + BULB, z]),
        3,
      ),
    );
    this.#shine = new T.Float32BufferAttribute(new Float32Array(LAMPS.length), 1);
    points.setAttribute("much", this.#shine);
    this.halo = new T.Points(
      points,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { h: this.#high },
        vertexShader:
          "uniform float h;attribute float much;varying float m;void main(){m=much;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=much>.001?min(h*projectionMatrix[1][1]*2.1/max(.1,-p.z),h):0.;p.z+=min(.7,-p.z*.1);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "varying float m;void main(){float r=length(gl_PointCoord-.5)*2.,k=max(0.,1.-r);gl_FragColor=vec4(vec3(1.,.56,.22)*pow(k,1.7)*.42*smoothstep(.16,.50,r)*m,1.);}",
      }),
    );
    this.halo.frustumCulled = false;
    this.halo.renderOrder = 5;
  }
  /** How much each of them gives light, from 0 to 1. */
  set(much: readonly number[], high: number) {
    this.#high.value = high;
    much.forEach((v, i) => {
      this.#on.setX(i, Math.min(1, v));
      this.#shine.setX(i, v);
    });
    this.#on.needsUpdate = true;
    this.#shine.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
    this.halo.geometry.dispose();
    this.halo.material.dispose();
  }
}
