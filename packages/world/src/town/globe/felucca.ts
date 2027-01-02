import * as T from "three";
import { SUN } from "./ball";

/**
 * A felucca, the sailing boat of the Nile. She sails a long and narrow round, so that she turns round at its ends as a boat
 * does. The wind leans her over and fills her sail, and when it comes from her other side the sail goes over too.
 * She is as long as 1: ahead is x, up is y, and z is her right side. The water is at 0.
 */
type P = readonly [x: number, y: number, z: number];
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const TURN = Math.PI * 2;

/** What a corner belongs to: wood in planks, plain things, and the sail. */
const WOOD = 0;
const PLAIN = 1;
const SAIL = 2;
/** Where her mast stands. Yard, sail and boom turn around it. */
const MAST = 0.17;
const TACK: P = [0.45, 0.25, 0];
const PEAK: P = [-0.31, 1.47, 0];
const CLEW: P = [-0.47, 0.36, 0];
const FOOT: P = [0.36, 0.2, 0];

/** Half of how broad she is, and how high her side is, from her stern (0) to her bow (1). */
const broad = (u: number) =>
  u < 0.5
    ? mix(0.075, 0.13, Math.sin((u / 0.5) * (Math.PI / 2)))
    : 0.13 * (1 - ((u - 0.5) / 0.5) ** 2.3) + 0.004;
const side = (u: number) => 0.082 + (u > 0.5 ? 0.085 * ((u - 0.5) * 2) ** 2 : 0.022 * (1 - u * 2) ** 2);

class Shape {
  readonly at: number[] = [];
  readonly edge: number[] = [];
  readonly paint: number[] = [];
  /** Along and across, what it is, and whether it turns with the yard. */
  readonly skin: number[] = [];
  readonly index: number[] = [];
  /** A skin of `m` times `n` corners. */
  net(m: number, n: number, point: (a: number, b: number) => P, color: string, kind: number, rig = 0) {
    const g = new T.BufferGeometry();
    const at: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) at.push(...point(i / m, j / n));
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++) {
        const a = i * (n + 1) + j;
        index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const from = this.at.length / 3;
    const c = new T.Color().setStyle(color, T.NoColorSpace);
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) this.skin.push(i / m, j / n, kind, rig);
    for (let i = 0; i < at.length / 3; i++) this.paint.push(c.r, c.g, c.b);
    this.at.push(...at);
    this.edge.push(...(g.getAttribute("normal").array as Float32Array));
    for (const i of index) this.index.push(from + i);
    g.dispose();
  }
  /** A pole from one point to another. */
  pole(a: P, b: P, thick: number, color: string, rig = 0) {
    const from = new T.Vector3(...a);
    const way = new T.Vector3(...b).sub(from);
    const u = new T.Vector3(0, 0, 1).cross(way).normalize();
    const v = new T.Vector3().crossVectors(way, u).normalize();
    const point = (i: number, j: number): P => {
      const p = from.clone().addScaledVector(way, i);
      const r = thick * (1 - 0.35 * i);
      p.addScaledVector(u, Math.cos(-j * TURN) * r).addScaledVector(v, Math.sin(-j * TURN) * r);
      return [p.x, p.y, p.z];
    };
    this.net(1, 6, point, color, PLAIN, rig);
  }
}

function build() {
  const s = new Shape();
  const wood = "#a9835a";
  const dark = "#7c5238";
  for (const z of [1, -1]) {
    // Her side, from the keel to the edge.
    s.net(
      18,
      7,
      (u, v) => [
        u - 0.5 + 0.035 * v * u,
        mix(-0.05 + 0.05 * u ** 6, side(u), v ** 1.25),
        z * broad(u) * Math.sin(Math.min(1, v * 1.15) * (Math.PI / 2)) ** 0.7,
      ],
      wood,
      WOOD,
    );
    // The edge, and what is inside.
    s.net(
      18,
      2,
      (u, v) => [u - 0.5 + 0.035 * u, side(u) + 0.006, z * Math.max(0, broad(u) - v * 0.024 + 0.006)],
      "#c9a273",
      PLAIN,
    );
    s.net(
      18,
      1,
      (u, v) => [u - 0.5 + 0.03 * u, side(u) - 0.038 * v, z * Math.max(0, broad(u) - 0.018) * (1 - v)],
      "#8d6a48",
      PLAIN,
    );
  }
  s.net(
    1,
    4,
    (v, w) => [-0.5, mix(-0.05, side(0), v), mix(-1, 1, w) * broad(0) * (0.3 + 0.7 * v)],
    wood,
    WOOD,
  );
  s.net(1, 1, (a, b) => [-0.5 - 0.055 * a, mix(-0.05, 0.1, b), 0], dark, PLAIN);
  // A roof for shade, on four posts.
  for (const x of [-0.35, -0.07])
    for (const z of [0.075, -0.075]) s.pole([x, 0.05, z], [x, 0.215, z], 0.0075, dark);
  for (const y of [0, 1])
    s.net(
      4,
      6,
      (a, b) => [
        mix(-0.385, -0.035, a),
        0.212 + 0.02 * Math.sin(b * Math.PI) + 0.012 * y,
        mix(-0.1, 0.1, y ? b : 1 - b),
      ],
      "#d9c193",
      PLAIN,
    );
  s.pole([MAST, 0, 0], [MAST, 0.93, 0], 0.016, "#8f5f41");
  s.pole(TACK, PEAK, 0.0135, "#8a5048", 1);
  s.pole(FOOT, CLEW, 0.011, "#8a5048", 1);
  // The sail hangs from the yard, and its free edge curves in.
  const between = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k), 0];
  s.net(
    12,
    12,
    (a, b) => {
      const foot = between(FOOT, CLEW, a * 0.985);
      const top = between(TACK, PEAK, a * 0.985);
      const p = between(foot, top, b);
      return [p[0] + 0.05 * Math.sin(b * Math.PI) * a ** 4, p[1], 0];
    },
    "#f2ead3",
    SAIL,
    1,
  );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(s.at, 3));
  g.setAttribute("edge", new T.Float32BufferAttribute(s.edge, 3));
  g.setAttribute("paint", new T.Float32BufferAttribute(s.paint, 3));
  g.setAttribute("skin", new T.Float32BufferAttribute(s.skin, 4));
  g.setIndex(s.index);
  return g;
}

// The wind: over to the lee side goes the sail, and there it fills.
const moves = `uniform float lee,time,thick,mirror;attribute vec3 edge,paint;attribute vec4 skin;varying vec3 p,c;varying vec4 k;
vec4 stands(){vec3 q=position+edge*thick;c=paint;k=skin;
if(skin.w>.5){float s=step(1.5,skin.z);float fill=sin(3.1416*skin.y)*sin(3.1416*(.12+.8*skin.x));float soft=(1.-abs(lee))*sin(skin.y*9.+time*7.)*.03;
q.z+=s*fill*(lee*.15+soft);float a=-lee*.42;vec2 o=vec2(q.x-${MAST},q.z);q.x=${MAST}+o.x*cos(a)+o.y*sin(a);q.z=-o.x*sin(a)+o.y*cos(a);}
vec4 w=modelMatrix*vec4(q,1.);p=w.xyz;return w;}`;
const look = `precision highp float;varying vec3 p,c;varying vec4 k;uniform vec3 sun,air,water;uniform float haze,mirror;
void main(){vec3 n=normalize(cross(dFdx(p),dFdy(p)));if(!gl_FrontFacing&&k.z<1.5)n=-n;float d=dot(n,sun);vec3 o=c;
if(k.z<.5){float a=fract(k.y*6.);o*=1.-.34*smoothstep(.13,.0,min(a,1.-a));o*=.93+.1*sin(k.x*70.+floor(k.y*6.)*9.);o=mix(o,o*vec3(.72,.62,.6),smoothstep(.34,.2,k.y));}
if(k.z>1.5){float a=fract(k.x*7.);o*=1.-.13*smoothstep(.07,.0,min(a,1.-a));float e=min(min(k.x,1.-k.x)*1.3,min(k.y,1.-k.y));o=mix(o*vec3(.5,.42,.42),o,smoothstep(.004,.022,e));d=abs(d)*.75+.1;}
o*=mix(vec3(.66,.62,.72),vec3(1.06,1.02,.94),smoothstep(-.15,.5,d));o=mix(o,air,haze);
float seen=1.;if(mirror>.5){o=mix(o,water,.45);seen=.3;}gl_FragColor=vec4(o,seen);}`;

/** How she sails. All lengths in lengths of her own, and the time for a round in seconds. */
export interface Sailing {
  wide: number;
  deep: number;
  seconds: number;
}

/** Where she is at that time, where her bow points, how full the wind blows from one side to the other, and how she lies. */
export function sailing({ wide, deep, seconds }: Sailing, time: number) {
  const a = (time / seconds) * TURN;
  const x = Math.sin(a) * wide;
  const z = -Math.cos(a) * deep;
  // Her bow is where she goes to. It swings a little, as at a helm.
  const way = Math.atan2(-Math.sin(a) * deep, Math.cos(a) * wide) + 0.05 * Math.sin(time * 0.43);
  // The wind comes over the far bank towards us, and a little from the left.
  const across = -Math.sin(way) * 0.25 + Math.cos(way) * 0.97;
  const gust = 0.85 + 0.15 * Math.sin(time * 0.37 + 1) * Math.sin(time * 0.91);
  const lee = Math.tanh(across * 2.6) * gust;
  return {
    at: [x, 0.006 * Math.sin(time * 1.3), z] as P,
    way,
    lee,
    leans: 0.17 * lee + 0.022 * Math.sin(time * 0.95),
    nods: 0.016 * Math.sin(time * 1.25 + 0.6),
  };
}

export class Felucca {
  /** It stands where her round has its middle, at the water. */
  readonly group = new T.Group();
  readonly #boat = new T.Group();
  readonly #geo = build();
  readonly #mats: T.ShaderMaterial[] = [];
  readonly #lee = { value: 0 };
  readonly #time = { value: 0 };
  readonly #sails: Sailing;

  constructor(o: Sailing & { air: string; water: string; haze: number; ink: number }) {
    this.#sails = o;
    const colour = (c: string) => ({ value: new T.Color().setStyle(c, T.NoColorSpace) });
    const shared = {
      lee: this.#lee,
      time: this.#time,
      sun: { value: SUN },
      air: colour(o.air),
      water: colour(o.water),
      haze: { value: o.haze },
    };
    const add = (into: T.Object3D, m: T.ShaderMaterialParameters, mirror: number, thick: number) => {
      const mat = new T.ShaderMaterial({
        uniforms: { ...shared, mirror: { value: mirror }, thick: { value: thick } },
        vertexShader: `${moves}void main(){vec4 w=stands();${mirror ? "w.x+=sin(w.y*26.+time*1.7)*.05*abs(position.y);" : ""}gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: look,
        side: T.DoubleSide,
        ...m,
      });
      this.#mats.push(mat);
      const mesh = new T.Mesh(this.#geo, mat);
      mesh.frustumCulled = false;
      into.add(mesh);
      return mesh;
    };
    add(this.#boat, {}, 0, 0);
    // Her line of ink. The sail has its own, because it's thin.
    add(
      this.#boat,
      {
        side: T.BackSide,
        fragmentShader:
          "precision highp float;varying vec4 k;void main(){if(k.z>1.5)discard;gl_FragColor=vec4(.25,.16,.17,1.);}",
      },
      0,
      o.ink,
    );
    this.#boat.rotation.order = "YZX";
    const mirror = new T.Group();
    mirror.scale.y = -0.8;
    this.#mirror = mirror;
    add(mirror, { transparent: true }, 1, 0);
    mirror.rotation.order = "YZX";
    this.group.add(mirror, this.#boat);
  }
  readonly #mirror: T.Group;
  step(time: number) {
    const s = sailing(this.#sails, time);
    this.#lee.value = s.lee;
    this.#time.value = time;
    for (const g of [this.#boat, this.#mirror]) {
      g.position.set(s.at[0], g === this.#boat ? s.at[1] : -s.at[1], s.at[2]);
      g.rotation.set(s.leans, s.way, s.nods);
    }
  }
  dispose() {
    this.#geo.dispose();
    for (const m of this.#mats) m.dispose();
  }
}
