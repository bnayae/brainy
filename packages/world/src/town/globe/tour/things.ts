import * as T from "three";
import { SUN } from "../ball";
import { knotsOf } from "./data";
import { cloth, flags } from "./flags";

/** What stands in a landscape for a while. Everything here is measured in steps of the picture, and its scale makes metres of them. */
export interface Thing {
  readonly group: T.Group;
  step(time: number): void;
  dispose(): void;
}
/** A colour just as it is written. */
const plainly = (colour: string) => new T.Color().setStyle(colour, T.LinearSRGBColorSpace);
const litVertex =
  "varying vec2 v;varying vec3 n,p;varying float h;void main(){v=uv;h=position.y;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
/** Painted like the landscape: one colour in the sun, a cooler one in the shade, and a dark line where it turns away. */
const lit = `float K=smoothstep(-.25,.45,dot(normalize(n),sun));float E=smoothstep(.12,.34,abs(dot(normalize(n),normalize(cameraPosition-p))));
 c=mix(c*vec3(.60,.56,.72),c*vec3(1.06,1.03,.97),K);c=mix(c*.34,c,E);`;
/** `turns`: so many threads go round it, as in a cord. */
const painted = (colour: string, second = colour, turns = 0) =>
  new T.ShaderMaterial({
    uniforms: { a: { value: plainly(colour) }, b: { value: plainly(second) }, sun: { value: SUN } },
    vertexShader: litVertex,
    fragmentShader: `precision highp float;varying vec2 v;varying vec3 n,p;uniform vec3 a,b,sun;
void main(){vec3 c=${turns ? `mix(b,a,smoothstep(.16,.30,abs(fract(v.x*${turns.toFixed(1)}+v.y*2.)-.5)))` : "a"};${lit}gl_FragColor=vec4(c,1.);}`,
  });
const drop = (o: T.Object3D) => {
  o.removeFromParent();
  o.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    m.geometry.dispose();
    m.material.dispose();
  });
};

/** A flag on a pole, in the wind. It hangs from its own top: the cloth is one step wide, and the pole goes down from there. */
export class Flag implements Thing {
  readonly group = new T.Group();
  readonly high: number;
  readonly #time = { value: 0 };
  /** Only when it was made here. */
  readonly #own: T.Texture | null;
  readonly #pole: T.Mesh;

  constructor(id: string, picture?: T.Texture) {
    const flag = flags[id];
    if (!flag) throw new Error(`No flag for ${id}`);
    const { wide, paint } = flag;
    this.high = 1 / wide;
    this.#own = paint ? cloth({ wide, paint }) : null;
    const sheet = new T.Mesh(
      new T.PlaneGeometry(1, this.high, 36, 6).translate(0.5, -this.high / 2, 0),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { t: { value: this.#own ?? picture }, time: this.#time },
        vertexShader: `uniform float time;varying vec2 v;varying float s;
void main(){v=uv;vec3 q=position;float a=q.x*8.-time*3.2+uv.y*.7,k=smoothstep(0.,.35,q.x);q.y+=(sin(a)*.030*(.3+q.x)+q.x*q.x*-.035)*k;q.z+=cos(a)*.06*k;s=cos(a)*k;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
        fragmentShader: `precision highp float;varying vec2 v;varying float s;uniform sampler2D t;
void main(){vec3 c=texture2D(t,v).rgb*(1.+s*.17);vec2 e=min(v,1.-v);c=mix(c*.30,c,smoothstep(.002,.013,min(e.x,e.y*${this.high.toFixed(3)})));gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.#pole = new T.Mesh(
      new T.CylinderGeometry(0.02, 0.024, 1, 10).translate(0, -0.5, 0),
      painted("#d8a765", "#a9743f", 0),
    );
    this.#pole.position.set(-0.015, 0.06, 0);
    const knob = new T.Mesh(new T.SphereGeometry(0.042, 14, 10), painted("#f0bd4d"));
    knob.position.set(-0.015, 0.08, 0);
    this.group.add(sheet, this.#pole, knob);
  }
  /** How long the pole is, in steps of the cloth. */
  set long(l: number) {
    this.#pole.scale.y = l;
  }
  step(time: number) {
    this.#time.value = time;
  }
  dispose() {
    this.#own?.dispose();
    drop(this.group);
  }
}

/** How high somebody of the crowd stands, in metres: like a child. */
const TALL = 1.46;
/** How they stand beside each other, in metres. */
export const APART = 0.62;
/** So many stand in one row. */
const ROW = 5;
/** How far one row stands behind the other, and how much higher, in metres. */
const DEEP = 0.7;
const STEP = 0.5;
/**
 * So many people, each for ten million. Of the last one only a part is filled. They stand in rows to the left as in a choir:
 * who stands behind stands on a step, so that one can count them all.
 */
export class People {
  readonly group = new T.Group();
  readonly #all: T.Group[];
  readonly #steps: T.Mesh[] = [];

  constructor(parts: readonly number[], colour: string) {
    const r = TALL;
    const body = new T.LatheGeometry(
      [
        [0, 0],
        [0.115, 0],
        [0.135, 0.015],
        [0.14, 0.05],
        [0.142, 0.2],
        [0.16, 0.36],
        [0.19, 0.48],
        [0.188, 0.545],
        [0.155, 0.595],
        [0.075, 0.625],
        [0.06, 0.665],
        [0, 0.67],
      ].map(([x = 0, y = 0]) => new T.Vector2(x * r, y * r)),
      24,
    );
    const head = new T.SphereGeometry(0.155 * r, 22, 16).translate(0, 0.79 * r, 0);
    const shade = new T.CircleGeometry(0.34 * r, 24).rotateX(-Math.PI / 2);
    this.#all = parts.map((part, i) => {
      const one = new T.Group();
      const m = new T.ShaderMaterial({
        transparent: part < 1,
        uniforms: {
          a: { value: plainly(colour) },
          sun: { value: SUN },
          full: { value: part < 1 ? part * 0.94 * TALL : 9 },
        },
        vertexShader: litVertex,
        fragmentShader: `precision highp float;varying vec3 n,p;varying float h;uniform vec3 a,sun;uniform float full;
void main(){vec3 c=a;${lit}c*=mix(.62,1.,smoothstep(-.9,.5,dot(normalize(n),normalize(vec3(-.5,.75,.45)))))*mix(.80,1.,smoothstep(0.,.5,h));float e=1.-abs(dot(normalize(n),normalize(cameraPosition-p)));float in_=smoothstep(full+.012,full-.012,h);gl_FragColor=vec4(mix(vec3(1.),c,in_),mix(.16+.75*smoothstep(.45,.85,e),1.,in_));}`,
      });
      const under = new T.Mesh(
        shade,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader: litVertex,
          fragmentShader:
            "varying vec2 v;void main(){gl_FragColor=vec4(.10,.08,.16,.5*smoothstep(.5,.15,length(v-.5)));}",
        }),
      );
      under.position.y = 0.02;
      one.add(under, new T.Mesh(body, m), new T.Mesh(head, m));
      const row = Math.floor(i / ROW);
      one.position.set(-(i % ROW) * APART, row * STEP, -row * DEEP);
      this.group.add(one);
      return one;
    });
    for (let row = 1; row * ROW < parts.length; row++) {
      const high = row * STEP;
      const step = new T.Mesh(
        new T.BoxGeometry((ROW + 0.25) * APART, high, DEEP).translate(0, high / 2, 0),
        new T.ShaderMaterial({
          vertexShader: litVertex,
          // Wood with a dark line at every edge, and the light from above.
          fragmentShader: `precision highp float;varying vec2 v;varying vec3 n;void main(){vec2 m=vec2(${((ROW + 0.25) * APART).toFixed(2)},n.y>.5?${DEEP.toFixed(2)}:${high.toFixed(2)}),e=min(v,1.-v)*m;vec3 c=mix(vec3(.66,.46,.28),vec3(.86,.67,.44),step(.5,n.y))*(.94+.06*sin(v.y*m.y*34.));gl_FragColor=vec4(mix(c*.34,c,smoothstep(.012,.035,min(e.x,e.y))),1.);}`,
        }),
      );
      step.position.set((-(ROW - 1) * APART) / 2, 0, -row * DEEP);
      this.#steps.push(step);
      this.group.add(step);
    }
  }
  /** How many stand in the first row. */
  get first() {
    return Math.min(ROW, this.#all.length);
  }
  /** They come up one after the other. From 0 to 1. */
  set there(k: number) {
    this.group.visible = k > 0.001;
    const n = this.#all.length;
    for (const step of this.#steps) step.scale.y = Math.max(1e-3, Math.min(1, k * 2));
    this.#all.forEach((one, i) => {
      const q = T.MathUtils.clamp(k * (1 + n * 0.25) - i * 0.25, 0, 1);
      const s = Math.max(1e-3, q < 1 ? q * (1.25 - 0.25 * q) : 1);
      one.scale.set(s, s, s);
    });
  }
  dispose() {
    drop(this.group);
  }
}

const rope = (points: T.Vector3[], r: number, m: T.Material, n = 40) =>
  new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), n, r, 9), m);
/**
 * A long rope between two poles, and what tells about one time each hangs from it: `wide` steps from pole to pole. What it
 * is belongs to the country.
 */
abstract class Line implements Thing {
  readonly group = new T.Group();
  /** How far down it goes. */
  readonly long: number;
  readonly #poles = new T.Group();
  readonly #hang: { at: number; group: T.Group }[] = [];
  readonly #wide: number;

  constructor(wide: number, long: number, foot: number) {
    this.long = long;
    this.#wide = wide;
    this.group.add(
      rope(
        Array.from({ length: 13 }, (_, i) => new T.Vector3((i / 12 - 0.5) * wide, this.low(i / 12), 0)),
        3.6,
        painted("#f0e2c0", "#a98451", 34),
        60,
      ),
    );
    const wood = painted("#c9975c");
    for (const side of [-1, 1]) {
      const pole = new T.Mesh(
        new T.CylinderGeometry(3.6, 4.4, foot + 18, 12).translate(0, -(foot + 18) / 2 + 18, 0),
        wood,
      );
      pole.position.x = (side * wide) / 2;
      this.#poles.add(pole);
    }
    this.group.add(this.#poles);
  }
  /** How high the rope is at a part of its way. */
  protected low(at: number) {
    return -Math.sin(at * Math.PI) * this.#wide * 0.055;
  }
  /** Hangs something on it, from 0 on the left to 1. */
  protected hang(at: number): T.Group {
    const group = new T.Group();
    group.position.set((at - 0.5) * this.#wide, this.low(at), 0);
    this.#hang.push({ at, group });
    this.group.add(group);
    return group;
  }
  /** The poles come only when it is hung up. */
  set hung(k: number) {
    this.#poles.visible = k > 0.02;
    this.#poles.scale.set(1, Math.max(0.01, k), 1);
  }
  /** Where one of them begins, in its own steps. */
  begins(i: number): [x: number, y: number] {
    const at = this.#hang[i]?.at ?? 0;
    return [(at - 0.5) * this.#wide, this.low(at)];
  }
  step(time: number) {
    this.#hang.forEach(({ group }, i) => {
      group.rotation.z = Math.sin(time * 0.9 + i * 1.7) * 0.012;
    });
  }
  dispose() {
    drop(this.group);
  }
}

/** One cord of it: where it hangs on the long one, from 0 to 1, how long it is, its two colours, and the number tied into it. */
export interface Cord {
  at: number;
  long: number;
  colour: string;
  second: string;
  knots?: number;
}
const ROWS = 4;
/**
 * A quipu: a long cord between two poles, and cords with knots that hang from it. The Inca tied numbers like that: the
 * thousands on top, under them the hundreds, the tens and the ones.
 */
export class Quipu extends Line {
  constructor(wide: number, long: number, foot: number, cords: readonly Cord[]) {
    super(wide, long, foot);
    const knot = new T.TorusGeometry(3.5, 2.5, 8, 16).rotateX(Math.PI / 2);
    const row = long / (ROWS + 0.4);
    for (const c of cords) {
      const g = this.hang(c.at);
      const l = long * c.long;
      const r = c.knots ? 2.9 : 1.9;
      const m = painted(c.colour, c.second, Math.round(l / 7));
      const plain = painted(c.colour, c.second);
      const way = (y: number) => Math.sin(y / 23 + c.at * 9) * 1.6 * Math.min(1, y / 30);
      g.add(
        rope(
          Array.from({ length: 12 }, (_, i) => new T.Vector3(way((i / 11) * l), (-i / 11) * l, 0)),
          r,
          m,
        ),
      );
      const tie = (y: number, k = 1) => {
        const t = new T.Mesh(knot, plain);
        t.position.set(way(y), -y, 0);
        t.rotation.z = 0.22;
        t.scale.setScalar(k);
        g.add(t);
      };
      tie(0, 1.25);
      if (c.knots) {
        const n = knotsOf(c.knots);
        n.forEach((many, i) => {
          const top = (ROWS - n.length + i + 0.34) * row;
          const step = Math.min(5.4, (row * 0.86) / 9);
          for (let q = 0; q < many; q++) tie(top + q * step, 0.96);
        });
      } else tie(l * 0.6, 0.72);
    }
  }
}

/** How wide a sheet is for its height: 256 to 448 in the picture that holds them all, side by side. */
const SHEET = 4 / 7;
/** How far under the rope a sheet begins. */
const LOOP = 7;
/** Painted sheets on two loops each: papyrus in Egypt, scrolls in Japan. The oldest one is the first in the picture. */
export class Sheets extends Line {
  readonly #time = { value: 0 };
  constructor(wide: number, long: number, foot: number, at: readonly number[], picture?: T.Texture) {
    super(wide, long, foot);
    const high = long - LOOP;
    const w = high * SHEET;
    const thread = painted("#e9d3a2", "#a98451");
    at.forEach((a, i) => {
      const g = this.hang(a);
      const sheet = new T.Mesh(
        new T.PlaneGeometry(w, high, 4, 14).translate(0, -high / 2 - LOOP, 0),
        new T.ShaderMaterial({
          side: T.DoubleSide,
          transparent: true,
          uniforms: { t: { value: picture ?? null }, time: this.#time },
          // Its foot goes a little to and fro, and it turns the light with it.
          vertexShader: `uniform float time;varying vec2 v;varying float s;
void main(){v=vec2((uv.x+${i.toFixed(1)})/${at.length.toFixed(1)},uv.y);float a=1.-uv.y,w=time*1.1+${(i * 1.9).toFixed(1)}-a*1.6;vec3 q=position;q.z+=sin(w)*a*a*9.;s=cos(w)*a;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
          fragmentShader:
            "precision highp float;varying vec2 v;varying float s;uniform sampler2D t;void main(){vec4 c=texture2D(t,v);if(c.a<.06)discard;gl_FragColor=vec4(c.rgb*(1.+s*.07),c.a);}",
        }),
      );
      g.add(sheet);
      for (const side of [-1, 1]) {
        const loop = new T.Mesh(new T.TorusGeometry(5.4, 1.3, 7, 20).scale(0.62, 1.25, 1), thread);
        loop.position.set(side * w * 0.36, -3.4, 0.5);
        g.add(loop);
      }
    });
  }
  override step(time: number) {
    super.step(time);
    this.#time.value = time;
  }
}

/** A light on what one can touch now. One step wide. */
export class Glow {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #on = { value: 0 };
  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { on: this.#on },
        vertexShader:
          "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 v;uniform float on;void main(){float d=length(v);gl_FragColor=vec4(vec3(1.,.90,.62)*on*(.55*smoothstep(1.,0.,d)*smoothstep(1.,.2,d)),1.);}",
      }),
    );
    this.mesh.renderOrder = 6;
  }
  set on(k: number) {
    this.#on.value = k;
    this.mesh.visible = k > 0.01;
  }
  dispose() {
    drop(this.mesh);
  }
}
