import * as T from "three";

type Point = readonly [number, number, number];
/** Small bulbs on cables over the street: from, to, how low they hang, and how many there are. */
const CABLES: readonly (readonly [Point, Point, number, number])[] = [
  [[-6.9, 12.2, -3.5], [6.9, 13.6, -7.5], 1.7, 15],
  [[-7.2, 11.2, -14], [6.9, 12.6, -11.5], 1.5, 14],
];
/** A bulb with the light around it, in metres. */
const WIDE = 0.95;

/** They hang over the street also while there is no power: then they are grey glass. Each bulb is drawn by the graphics card, with its cap, a
 * line of ink around the glass and the light around it, so it is sharp from near and from far, and costs no triangles. */
export class Strings {
  readonly group = new T.Group();
  readonly halo: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u = { h: { value: 1 }, on: { value: 0 } };

  constructor() {
    const bulbs: T.Vector3[] = [];
    const ropes = new T.MeshBasicMaterial({ color: "#12121c" });
    for (const [a, b, sag, count] of CABLES) {
      const at = (t: number) =>
        new T.Vector3(...a)
          .lerp(new T.Vector3(...b), t)
          .setY(a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t));
      const line = new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
      this.group.add(new T.Mesh(new T.TubeGeometry(line, 24, 0.024, 3), ropes));
      for (let i = 1; i < count; i++) bulbs.push(at(i / count).add(new T.Vector3(0, -0.2, 0)));
    }
    this.halo = new T.Points(
      new T.BufferGeometry().setFromPoints(bulbs),
      new T.ShaderMaterial({
        uniforms: this.#u,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: `uniform float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=h*projectionMatrix[1][1]*.5*${WIDE.toFixed(2)}/max(.1,-p.z);gl_Position=projectionMatrix*p;}`,
        fragmentShader: `precision highp float;uniform float on;void main(){vec2 p=(gl_PointCoord-.5)*${WIDE.toFixed(2)};p.y=-p.y;float w=fwidth(p.x);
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
  /** `high`: how many real pixels high the picture is. */
  set(much: number, high: number) {
    this.#u.on.value = much;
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
