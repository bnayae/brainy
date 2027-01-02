import * as T from "three";
import { Pictures } from "../street/place/place";
import { BACK, RIGHT } from "../town/globe/eye";
import type { Walk } from "../town/walk";
import { Alive, aliveFiles } from "./alive";
import type { Mark } from "./globe";
import { pictures } from "./place";

export type Rides = keyof typeof pictures;
type Point = readonly [x: number, y: number];
/**
 * How a painting is looked at. All of it is measured in parts of the painting, from its left and from its top: where its
 * lines run together, where somebody stands at first, the deck they walk on, and how high they are there.
 */
interface Painted {
  /** How wide it is next to its height. */
  shape: number;
  /** Where all lines of it meet. */
  ends: Point;
  foot: Point;
  /** How much of its height somebody is who stands there. */
  high: number;
  deck: readonly Point[];
  /** What moves past: one goes towards it, or away from it, and only inside of this. */
  flows: readonly Point[];
  /** What stands on the deck in front of it, and doesn't go by: a bell, or a lantern. */
  stays: readonly [left: number, top: number, right: number, bottom: number];
}
/** Which way what is outside goes, and how much. */
const WAY: Record<Rides, number> = { ship: 1, train: -1 };
const paintings: Record<Rides, { tall: Painted; wide: Painted }> = {
  ship: {
    tall: {
      shape: 1166 / 2072,
      ends: [0.5, 0.5],
      foot: [0.58, 0.83],
      high: 0.215,
      deck: [
        [0.5, 0.66],
        [0.68, 0.72],
        [0.78, 0.82],
        [1, 0.9],
        [1, 1],
        [0, 1],
        [0, 0.9],
        [0.22, 0.8],
        [0.32, 0.72],
      ],
      flows: [
        [0, 0.507],
        [1, 0.507],
        [1, 0.668],
        [0.8, 0.615],
        [0.5, 0.572],
        [0.2, 0.615],
        [0, 0.668],
      ],
      stays: [0.045, 0.585, 0.18, 0.78],
    },
    wide: {
      shape: 2353 / 1008,
      ends: [0.5, 0.41],
      foot: [0.56, 0.9],
      high: 0.37,
      deck: [
        [0.5, 0.66],
        [0.62, 0.74],
        [0.72, 0.86],
        [0.78, 1],
        [0.2, 1],
        [0.28, 0.84],
        [0.38, 0.72],
      ],
      flows: [
        [0, 0.42],
        [1, 0.42],
        [1, 0.7],
        [0.74, 0.58],
        [0.5, 0.5],
        [0.26, 0.58],
        [0, 0.7],
      ],
      stays: [0.105, 0.53, 0.19, 1],
    },
  },
  train: {
    tall: {
      shape: 1166 / 2072,
      ends: [0.52, 0.455],
      foot: [0.5, 0.84],
      high: 0.215,
      deck: [
        [0.24, 0.745],
        [0.76, 0.745],
        [1, 0.94],
        [1, 1],
        [0, 1],
        [0, 0.94],
      ],
      flows: [
        [0, 0.44],
        [0.4, 0.47],
        [0.62, 0.455],
        [1, 0.42],
        [1, 0.63],
        [0.86, 0.612],
        [0.14, 0.612],
        [0, 0.64],
      ],
      stays: [0.85, 0.53, 0.95, 0.68],
    },
    wide: {
      shape: 2353 / 1008,
      ends: [0.52, 0.41],
      foot: [0.47, 0.965],
      high: 0.45,
      deck: [
        [0.33, 0.87],
        [0.67, 0.87],
        [0.72, 1.02],
        [0.28, 1.02],
      ],
      flows: [
        [0, 0.36],
        [0.45, 0.43],
        [0.6, 0.42],
        [1, 0.34],
        [1, 0.72],
        [0.74, 0.6],
        [0.26, 0.6],
        [0, 0.74],
      ],
      stays: [0.775, 0.44, 0.845, 0.72],
    },
  },
};
/** How tall whoever plays is, in metres, and how far one sees up and down in a whole painting: the same for all of them. */
const TALL = 1.72;
const LENS = 1.05;
const WALL = 0.5;
const SIDE = 128;

/** Soft, so that what moves joins what stands still. */
function soft(points: readonly Point[], [left, top, right, bottom]: Painted["stays"]): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = SIDE;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.fillStyle = "#000";
  x.fillRect(0, 0, SIDE, SIDE);
  // Smaller and smaller inside, and each a little brighter: the same as a blur, and it is there on every phone.
  const mid = points.reduce<[number, number]>(
    ([a, b], [p, q]) => [a + p / points.length, b + q / points.length],
    [0, 0],
  );
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const k = 1 - (i / steps) * 0.2;
    x.fillStyle = `rgba(255,255,255,${1 / (steps - i + 1)})`;
    x.beginPath();
    for (const [p, q] of points)
      x.lineTo((mid[0] + (p - mid[0]) * k) * SIDE, (mid[1] + (q - mid[1]) * k) * SIDE);
    x.fill();
  }
  for (let i = 4; i >= 0; i--) {
    const k = i * 0.005;
    x.fillStyle = `rgba(0,0,0,${i ? 0.35 : 1})`;
    x.fillRect(
      (left - k) * SIDE,
      (top - k) * SIDE,
      (right - left + 2 * k) * SIDE,
      (bottom - top + 2 * k) * SIDE,
    );
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.NoColorSpace;
  return map;
}

const fragmentShader = `precision highp float;varying vec2 v;uniform sampler2D map,flows;uniform vec4 cut;uniform vec2 ends,page;uniform float time,way,snow,wind,show;
float luck(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// One flake in each cell. Those of the last layers are near, so they are big, quick and soft.
float falls(vec2 p){float s=0.;for(int i=0;i<5;i++){float k=float(i),n=15.-k*2.6;
 vec2 q=p*n+vec2(time*(.25+k*.12)+sin(time*.5+k)*.3,-time*(1.1+k*.42)*(1.+k*.05)+k*7.3),c=floor(q),f=fract(q)-.5;
 vec2 o=vec2(luck(c+k),luck(c+k+9.1))*.7-.35;float r=.07+.05*luck(c+k+3.7)+k*.012;s+=(1.-smoothstep(r*(.35-.05*k),r,length(f-o)))*(.95-k*.09)*step(.28,luck(c+k+5.3));}return min(1.,s);}
// Long thin gusts that bend as they go, in the sky and low over the water. Each is there for a while, and then another one.
float blows(vec2 p){float s=0.;for(int i=0;i<12;i++){float k=float(i),go=time*(.34+.05*mod(k,3.))+k*.37,n=floor(go),f=fract(go);
 float y=.2+.44*luck(vec2(k,n)),x0=(-.3+1.3*f+.3*luck(vec2(n,k)))*page.x,d=p.x-x0,len=(.16+.2*luck(vec2(k+4.,n)))*min(1.,page.x);
 float bend=.016*sin(d*17.+k)+.05*smoothstep(0.,len,d)*(luck(vec2(n+2.,k))-.5);
 s+=(1.-smoothstep(.0006,.0032,abs(p.y-y-bend)))*smoothstep(-len,0.,d)*(1.-smoothstep(0.,len,d))*sin(f*3.14159);}return min(1.,s);}
vec3 at(vec2 p){return texture2D(map,vec2(p.x,1.-p.y)).rgb;}
void main(){vec2 p=cut.xy+vec2(v.x,1.-v.y)*cut.zw;vec3 c=at(p);
 float m=texture2D(flows,vec2(p.x,1.-p.y)).r;
 if(m>.004&&way!=0.){
  // Everything goes along the lines of the painting, faster the nearer it is. Two of it take turns, so that nothing jumps.
  vec2 d=p-ends;vec3 s=vec3(0.);
  for(int i=0;i<2;i++){float t=fract(time*.42+float(i)*.5),w=1.-abs(t*2.-1.);s+=at(p-d*way*(t-.5)*.11*m)*w;}
  c=mix(c,s,min(1.,m*3.));}
 vec2 r=vec2(v.x*page.x/page.y,1.-v.y);
 if(snow>0.){c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*.8+vec3(.17,.19,.23),.42);c=mix(c,vec3(1.),falls(r)*.92);}
 if(wind>0.)c=mix(c,vec3(1.),blows(r)*.72);
 gl_FragColor=vec4(c,1.);}`;

/** A ride in one of the paintings: one walks on its deck, and what is outside goes by. */
export class Ride {
  readonly scene = new T.Scene();
  readonly eye = new T.PerspectiveCamera();
  readonly #pictures: Pictures;
  readonly #kept = new Map<string, T.Texture>();
  readonly #masks = new Map<string, T.Texture>();
  readonly #u = {
    map: { value: null as T.Texture | null },
    flows: { value: null as T.Texture | null },
    cut: { value: new T.Vector4(0, 0, 1, 1) },
    ends: { value: new T.Vector2() },
    time: { value: 0 },
    way: { value: 0 },
    page: { value: new T.Vector2(1, 1) },
    snow: { value: 0 },
    wind: { value: 0 },
  };
  readonly #plate: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  /** What lives outside, and what it is made of. */
  readonly #living = new Map<string, T.Texture>();
  #alive: Alive | null = null;
  #time = 0;
  #by: Rides | null = null;
  #start: [x: number, z: number] = [0, 0];

  constructor(signal: AbortSignal) {
    this.#pictures = new Pictures(signal);
    this.#plate = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: this.#u,
        vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: fragmentShader.replace(",show;", ";"),
      }),
    );
    this.#plate.frustumCulled = false;
    this.#plate.renderOrder = -9;
    this.scene.add(this.#plate);
    this.eye.matrixAutoUpdate = true;
  }
  static files = () => [
    ...Object.values(pictures).flatMap((p) => [p.tall, p.wide]),
    ...new Set(Object.values(aliveFiles).flat()),
  ];
  /** Brings a painting. Whoever turns the phone round gets the other one when it is here. */
  async bring(by: Rides, tall: boolean): Promise<void> {
    const which = tall ? "tall" : "wide";
    const key = `${by} ${which}`;
    if (this.#kept.has(key)) return;
    await Promise.all(
      aliveFiles[by].map(async (f) => this.#living.set(f, await this.#pictures.get(f, 2048))),
    );
    const map = await this.#pictures.get(pictures[by][which], 2048, undefined, T.NoColorSpace);
    map.generateMipmaps = false;
    map.minFilter = T.LinearFilter;
    this.#kept.set(key, map);
  }
  has(by: Rides, tall: boolean) {
    return this.#kept.has(`${by} ${tall ? "tall" : "wide"}`);
  }
  get textures() {
    return [...this.#kept.values()];
  }
  /** One is on it from here on, and where one stood before is where one stands on its deck. */
  begin(by: Rides, x: number, z: number, weather?: Mark) {
    if (this.#by !== by || !this.#alive) {
      this.#alive?.dispose();
      this.#alive = new Alive(by, this.#living, Math.atan2(BACK.x, BACK.z));
      this.scene.add(this.#alive.group);
    }
    this.#by = by;
    // Nobody flies in the snow.
    this.#alive.group.visible = weather !== "snow";
    this.#u.snow.value = weather === "snow" ? 1 : 0;
    this.#u.wind.value = weather === "wind" ? 1 : 0;
    this.#start = [x, z];
  }
  /** What stops one on the deck, as the street knows it: a wall along each of its sides, and the edges of the picture. */
  walls(aspect: number): Pick<Walk, "boxes" | "room"> {
    const p = this.#painted(aspect);
    const [x, z] = this.#start;
    if (!p) return { boxes: [], room: [x - 9, x + 9, z - 9, z + 9] };
    const [left, , wide] = this.#cut(p, aspect);
    const inside = (v: number) => Math.min(left + wide * 0.93, Math.max(left + wide * 0.07, v));
    const deck = p.deck.map(([a, b]) => this.#floor(p, [inside(a), b]));
    const boxes = deck.flatMap((a, i): Walk["boxes"] => {
      const b = deck[(i + 1) % deck.length] as [number, number];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (long < 0.02) return [];
      const turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      // The wall stands outside of the line. The corners go round the deck as the hands of a clock do.
      const out = [(a[1] - b[1]) / long, (b[0] - a[0]) / long] as const;
      const mid = [(a[0] + b[0]) / 2 - out[0] * WALL, (a[1] + b[1]) / 2 - out[1] * WALL] as const;
      return [[mid[0], mid[1], turn, long / 2 + WALL, WALL]];
    });
    return { boxes, room: [x - 40, x + 40, z - 40, z + 40] };
  }
  #painted(aspect: number): Painted | null {
    return this.#by && paintings[this.#by][aspect < 1 ? "tall" : "wide"];
  }
  /** How high the eye is, and how deep in the picture a point of the floor lies there. */
  #deep(p: Painted, y: number): { high: number; deep: number } {
    const high = (TALL * (p.foot[1] - p.ends[1])) / p.high;
    return { high, deep: (LENS * high) / Math.max(0.02, y - p.ends[1]) };
  }
  /** Where a point of the painted deck is on the ground of the street. */
  #floor(p: Painted, [x, y]: Point): [x: number, z: number] {
    const here = this.#deep(p, y).deep;
    const first = this.#deep(p, p.foot[1]).deep;
    const aside = (a: number, deep: number) => ((a - p.ends[0]) * p.shape * deep) / LENS;
    const right = aside(x, here) - aside(p.foot[0], first);
    const near = first - here;
    const [a, b] = this.#start;
    return [a + RIGHT.x * right + BACK.x * near, b + RIGHT.z * right + BACK.z * near];
  }
  /** Which part of the painting fills the screen: from the left, from the top, and how wide and high. */
  #cut(p: Painted, aspect: number): [number, number, number, number] {
    const wide = Math.min(1, aspect / p.shape);
    const high = Math.min(1, p.shape / aspect);
    // Nobody loses the deck: what is too much goes from the sky.
    return [Math.min(1 - wide, Math.max(0, p.ends[0] - wide / 2)), 1 - high, wide, high];
  }
  /** Draws the painting, and whoever is in it. */
  draw(gl: T.WebGLRenderer, aspect: number, time: number, calm: boolean, guests: readonly T.Object3D[]) {
    const p = this.#painted(aspect);
    const by = this.#by;
    if (!p || !by) return;
    const key = `${by} ${aspect < 1 ? "tall" : "wide"}`;
    const map = this.#kept.get(key);
    if (!map) return;
    const cut = this.#cut(p, aspect);
    let flows = this.#masks.get(key);
    if (!flows) {
      flows = soft(p.flows, p.stays);
      this.#masks.set(key, flows);
    }
    const u = this.#u;
    u.map.value = map;
    u.flows.value = flows;
    // The sea lifts the whole ship a little, and a train shakes.
    const lifts = calm ? 0 : by === "ship" ? 0.0035 * Math.sin(time * 1.1) : 0.0008 * Math.sin(time * 9);
    u.cut.value.set(
      cut[0],
      cut[1] * 1 + Math.min(0, lifts - 0.0035) * (cut[1] > 0.004 ? 1 : 0),
      cut[2],
      cut[3],
    );
    u.ends.value.set(...p.ends);
    u.time.value = time;
    u.page.value.set(aspect, 1);
    u.way.value = calm ? 0 : WAY[by];

    const { high, deep } = this.#deep(p, p.foot[1]);
    const aside = ((p.foot[0] - p.ends[0]) * p.shape * deep) / LENS;
    const eye = this.eye;
    eye.position
      .set(this.#start[0], high, this.#start[1])
      .addScaledVector(BACK, deep)
      .addScaledVector(RIGHT, -aside);
    eye.rotation.set(0, Math.atan2(BACK.x, BACK.z), 0);
    eye.updateMatrixWorld(true);
    // Seen from the side and from above without turning the eye, as the painting is.
    const [near, far] = [0.3, 60];
    const ex = (p.ends[0] - cut[0]) / cut[2];
    const ey = (p.ends[1] - cut[1]) / cut[3];
    const fx = (2 * LENS) / (p.shape * cut[2]);
    const fy = (2 * LENS) / cut[3];
    // biome-ignore format: a matrix
    eye.projectionMatrix.set(
      fx, 0, 1 - 2 * ex, 0,
      0, fy, 2 * ey - 1, 0,
      0, 0, -(far + near) / (far - near), (-2 * far * near) / (far - near),
      0, 0, -1, 0,
    );
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    this.#alive?.group.position.copy(eye.position);
    const gone = Math.min(0.1, Math.max(0, time - this.#time));
    this.#time = time;
    this.#alive?.step(gone, time, calm, { tall: aspect < 1, shape: p.shape, ends: p.ends, lens: LENS });
    const homes = guests.map((o) => o.parent);
    this.scene.add(...guests);
    gl.render(this.scene, eye);
    guests.forEach((o, i) => {
      homes[i]?.add(o);
    });
  }
  dispose() {
    this.#alive?.dispose();
    this.#pictures.dispose();
    for (const m of this.#masks.values()) m.dispose();
    this.#plate.geometry.dispose();
    this.#plate.material.dispose();
  }
}
