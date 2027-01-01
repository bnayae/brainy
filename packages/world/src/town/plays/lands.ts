import * as T from "three";
import type { Shot, Stage } from "../live";
import { HERBS, type Herb, herbBox, herbs } from "./herbs";
import type { Hue } from "./paint";
import type { Takes } from "./play";
import { bright, drawn, flat, Many, type Stand } from "./things";

/** Where each tenth of the way from the equator to the pole lies in the street. */
export const zOf = (lat: number) => 21 - (lat / 90) * 42;
/** The balloons of the street, and how high they are when they are gone. */
const BALLOONS = [
  { x: 7, y: 0, z: -6.4, turn: 0.3 },
  { x: -7.6, y: 0, z: -15.6, turn: 1.2 },
] as const;
const GONE = 46;
/** The circles of the way are chosen from, so they are drawn here. */
export const landsTakes: Takes = {
  ...Object.fromEntries([0, 15, 30, 45, 60, 75, 90].map((lat) => [`lat-${lat}`, () => true])),
  balloon: () => true,
};

/** Where one looks at something beside the way: where it stands, which way one looks, and how wide it is for who walks. */
interface Spot {
  at: readonly [x: number, z: number];
  /** As the camera of the street counts it. */
  side: number;
  round: number;
  /** How far before it the circles lie, and how high one looks. */
  near: number;
  eye: number;
}
const sunny: Spot = { at: [5.2, -3.4], side: -0.64, round: 1.8, near: 3.7, eye: 2.3 };
const hilly: Spot = { at: [-6.3, 15.2], side: 1.47, round: 2.7, near: 4.1, eye: 2.1 };
const ahead = ({ side }: Spot) => [-Math.sin(side), -Math.cos(side)] as const;
/** The three circles before it, side by side for whoever looks at it. */
const before = (s: Spot, wide: number) => {
  const [x, z] = ahead(s);
  const mid = [s.at[0] - x * s.near, s.at[1] - z * s.near] as const;
  return [-1, 0, 1].map((i) => [mid[0] - z * i * wide, mid[1] + x * i * wide] as const);
};
/** `high`: from above one sees better what lies near the pole. */
const spotShot = (s: Spot, upright: boolean, high = 0, aside = 0): Shot => {
  const [x, z] = ahead(s);
  const back = s.near + (upright ? 12.4 : 8.2);
  return {
    from: [s.at[0] - x * back - z * aside, (upright ? 6.9 : 3.7) + high, s.at[1] - z * back + x * aside],
    to: [s.at[0], s.eye, s.at[1]],
    fov: upright ? 62 : 50,
  };
};
/** How far towards the gate the camera may stand. */
const GATE = 23.5;
const WIDE = 2.02;
export const SUN = { side: sunny.side, at: sunny.at, circles: before(sunny, WIDE) };
export const HILL = { side: hilly.side, at: hilly.at, circles: before(hilly, WIDE) };
/** At the desert the board of the flights stands so near on the left that they lie further to the right. */
const asideOf = (lat: number) => (lat === 30 ? 0.75 : 0);
/** The circles of a question that is asked where one stands, a few steps on. At the pole it ends, so there they lie before it. */
export const hereOf = (lat: number) => {
  const z = zOf(lat) - (lat > 80 ? -3.4 : 3.4);
  return [-1, 0, 1].map((i) => [asideOf(lat) + i * WIDE, z] as const);
};

// ---- Plants

/** The plants that are asked about: which painting of the street each of them wears, and how high it grows. */
const GROWS = {
  banana: ["banana1", 2.5],
  palm: ["palm", 4.4],
  oak: ["tree1", 3.9],
  fir: ["fir", 3.5],
} as const;
export type Grown = keyof typeof GROWS;
const KINDS = Object.keys(GROWS) as Grown[];
type Lat = 0 | 15 | 30 | 45 | 60 | 75 | 90;
/** How far from the middle of the way the one that is asked about comes up. */
const BESIDE = 2.4;
/** And how far on: behind the answers, so that it hides none of them. */
const ON = 4.9;
/** What a plant looks like where it can't live: dry, or frozen. It gives light of that colour, and bends. */
export const withered = { dry: [1, 0.62, 0.26], frozen: [0.74, 0.9, 1.15] } as const satisfies Record<
  string,
  Hue
>;
/**
 * What opens around whoever stops at a place: which plant, how far beside the way, how far on, and how high. On a phone
 * held upright one sees little of what is beside the way, so they stand near it, and a few steps on.
 */
type Plot = readonly [plant: string, x: number, on: number, high: number];
/** Between the third and the fifth step on, the answers lie across the way, and nothing may cover them. */
const GROVES: Readonly<Record<Lat, readonly Plot[]>> = {
  0: [
    ["fern1", 2.6, -0.3, 1.1],
    ["fern2", -2.7, -0.2, 1.1],
    ["banana1", 3.5, 1.2, 3],
    ["banana2", -4, 1.2, 2.9],
    ["fern2", 4, 2.9, 1.2],
    ["banana2", 3.6, 3.9, 3.2],
    ["banana1", -4.1, 3.6, 3.1],
    ["tree1", 4.8, 2.8, 5.4],
    ["fern1", -2.2, 5.1, 1],
    ["banana1", -2.9, 5.8, 2.6],
    ["banana2", 2.7, 5.5, 2.6],
    ["fern2", 2.2, 4.9, 1],
    ["tree2", 5.6, 5, 5.4],
  ],
  15: [
    ["grass", 2.4, 1.1, 1.15],
    ["grass", -2.4, 1.3, 1.05],
    ["acacia", 3.5, 3.4, 4],
    ["grass", 3.4, 2.2, 1.35],
    ["grass", 2.5, 5, 1],
    ["acacia", 5.6, 5.3, 3.9],
    ["grass", 4.5, 1.6, 1.3],
    ["grass", -2.5, 5.1, 1],
  ],
  30: [
    ["cactus", 3.7, 2.2, 3],
    ["agave", 2.35, 1, 1],
    ["agave", -2.4, 1.2, 1.15],
    ["cactus", -2.7, 5.2, 2.5],
    ["grass", 3, 4.9, 0.8],
    ["cactus", 4.6, 4.2, 3.4],
    ["agave", 3.9, 1.5, 1.2],
    ["agave", 2.4, 5.6, 0.9],
    ["palm", 5.2, 2.6, 4.6],
  ],
  45: [
    ["meadow", 2.35, 1, 1.15],
    ["meadow", -2.35, 1.2, 1.2],
    ["tree1", 3.9, 3, 4],
    ["tree2", -3.9, 3.2, 4.2],
    ["meadow", 2.4, 5.1, 1],
    ["tree2", 4.8, 4.8, 4.6],
    ["meadow", 3.5, 1.5, 1.2],
    ["tree1", -2.8, 5.6, 3.6],
    ["meadow", -2.3, 4.9, 1],
  ],
  60: [
    ["fir", 3.5, 2, 3.7],
    ["fir", -3.8, 2.4, 4],
    ["shrub", 2.3, 0.9, 0.95],
    ["fir", 4, 3.8, 4.6],
    ["fir", -4.3, 4.2, 4.4],
    ["moss", -2.3, 1, 0.9],
    ["fir", 2.7, 5.2, 3.2],
    ["fir", -2.7, 5.4, 3.4],
  ],
  75: [
    ["moss", 2.3, 1, 1.05],
    ["cotton", -2.4, 1.2, 1.3],
    ["shrub", 3.5, 2.1, 1.1],
    ["cotton", 3, 3.9, 1.2],
    ["shrub", -3.7, 3, 1.1],
    ["moss", -2.4, 5, 0.95],
    ["moss", 2.4, 5, 0.9],
    ["cotton", 4.2, 1.7, 1.2],
    ["cotton", -2.9, 5.6, 1.1],
  ],
  // Nothing stands on the ice, and that is what one sees there.
  90: [],
};
const OPENS = Object.entries(GROVES).flatMap(([lat, all]) => all.map((plot) => ({ lat: +lat as Lat, plot })));
const isHerb = (plant: string): plant is Herb => (HERBS as readonly string[]).includes(plant);

/** Flat plants out of one painting. Each turns to whoever looks, and bends as far as it has withered. */
function plants(
  stage: Stage,
  tex: T.Texture | undefined,
  boxes: readonly (readonly number[] | undefined)[],
): Many {
  const shape = flat(1, 1).translate(0, 0.5, 0);
  const at = new Float32Array(boxes.flatMap((b) => [...(b ?? [0, 0, 1, 1]).slice(0, 4)]));
  shape.setAttribute("box", new T.InstancedBufferAttribute(at, 4));
  const wide = new Float32Array(boxes.map((b) => b?.[4] ?? 1));
  shape.setAttribute("wide", new T.InstancedBufferAttribute(wide, 1));
  const paint = stage.scene.painted(tex, { holes: true });
  paint.vertexShader = paint.vertexShader
    .replace("void main(){", "attribute vec4 box;attribute float wide;void main(){")
    .replace("vU=uv;", "vU=mix(box.xy,box.zw,uv);")
    .replace(
      "vec4 w=modelMatrix*vec4(position,1.);",
      "vec3 o=instanceMatrix[3].xyz;float q=length(instanceMatrix[1].xyz);vec2 d=normalize(cameraPosition.xz-o.xz+1e-4);float a=(position.x*wide+lit.w*.2*position.y*position.y)*q;vec4 w=vec4(o+vec3(d.y*a,position.y*q*(1.-.12*lit.w),-d.x*a),1.);",
    );
  return new Many(stage, shape, paint, boxes.length);
}
/** A plant in a circle, as it stands in the street. */
export const pictureOf =
  (stage: Stage, plant: Grown) =>
  (c: CanvasRenderingContext2D, size: number): void => {
    const [u0, v0, u1, v1, wide] = stage.data.boxes[GROWS[plant][0]] ?? [0, 0, 1, 1, 1];
    const from = stage.tex.props?.image as HTMLImageElement | undefined;
    if (!from) return;
    const [W, H] = [from.width, from.height];
    const high = size * (wide > 0.9 ? 0.5 : 0.62);
    const w = high * wide;
    // The painting is kept as the graphics chip wants it: from the bottom up.
    const up = stage.tex.props?.flipY === false;
    const [top, tall] = up ? [v0 * H, (v1 - v0) * H] : [(1 - v1) * H, (v1 - v0) * H];
    c.save();
    c.translate(size / 2, size * 0.52);
    if (up) c.scale(1, -1);
    c.drawImage(from, u0 * W, top, (u1 - u0) * W, tall, -w / 2, -high / 2, w, high);
    c.restore();
  };

// ---- The mountain

/** One kilometre of it, in metres of the street. */
const KM = 0.78;
const TOP = 6.2;
const ROUND = 2.9;
/** Small trees on the slopes: palms at the foot, and others higher up, as far as trees grow. */
function wood(): (readonly [plant: string, to: Stand])[] {
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const some = (name: string, most: number, low: number, high: number, tall: number) =>
    Array.from({ length: most }, () => {
      const km = low + random() * (high - low);
      const [x, z] = pointAt(random() * Math.PI * 2, km) ?? [0, 0];
      const size = tall * (0.75 + random() * 0.5);
      return [name, { x: hilly.at[0] + x, y: km * KM - 0.05, z: hilly.at[1] + z, size }] as const;
    });
  return [
    ...some("palm", 16, 0.05, 0.45, 0.95),
    ...some("tree1", 46, 0.5, 2.2, 0.6),
    ...some("banana1", 12, 0.05, 0.35, 0.5),
  ];
}
const hash = (a: number, b: number) => {
  const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return q - Math.floor(q);
};
function wave(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const soft = (t: number) => t * t * (3 - 2 * t);
  const [u, v] = [soft(x - i), soft(y - j)];
  const a = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  return a * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
function ridges(x: number, y: number) {
  let [sum, much, often, rest] = [0, 0.55, 1, 1];
  for (let i = 0; i < 4; i++) {
    const r = (1 - Math.abs(wave(x * often + i * 17, y * often + i * 9) * 2 - 1)) ** 2 * rest;
    sum += r * much;
    rest = Math.min(1, r * 1.6);
    much *= 0.5;
    often *= 2.05;
  }
  return sum;
}
/** How high it is at a point, in kilometres. */
function highAt(x: number, z: number): number {
  const [a, b] = [x * 1.9, z * 1.9];
  const X = a + (wave(a * 0.7 + 5, b * 0.7) - 0.5) * 1.3;
  const Z = b + (wave(a * 0.7, b * 0.7 + 8) - 0.5) * 1.3;
  const peak = (cx: number, cz: number, r: number, h: number, p: number) => {
    const t = Math.max(0, 1 - Math.hypot(X - cx, Z - cz) / r);
    return h * (0.82 * t ** p + 0.18 * t);
  };
  const m = Math.max(
    peak(0, 0, 5.5, TOP, 1.28),
    peak(-0.6, 2.3, 3, 3.1, 1.2),
    peak(0.5, -2.3, 3, 2.7, 1.2),
    peak(-2.2, -0.7, 2.9, 2.6, 1.2),
  );
  const rough = (ridges(a * 0.62 + 3.1, b * 0.62 + 1.7) - 0.42) * 1.4;
  return Math.max(0, m + rough * Math.min(1, m / 0.75) * Math.min(1, 0.35 + (TOP - m) / 2.7));
}
/** The first point from outside that is so high, on the side of `turn`. */
function pointAt(turn: number, km: number): [x: number, z: number] | null {
  for (let r = ROUND; r > 0.02; r -= 0.03) {
    const [x, z] = [Math.sin(turn) * r, Math.cos(turn) * r];
    if (highAt(x, z) >= km) return [x, z];
  }
  return null;
}
function hill(light: boolean): T.BufferGeometry {
  const [rings, round] = light ? [34, 88] : [46, 120];
  const at: number[] = [0, highAt(0, 0) * KM, 0];
  const index: number[] = [];
  for (let i = 1; i <= rings; i++)
    for (let k = 0; k < round; k++) {
      const r = (i / rings) * ROUND;
      const a = (k / round) * Math.PI * 2;
      const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
      at.push(x, i === rings ? -0.05 : highAt(x, z) * KM, z);
      const [p, q] = [1 + (i - 1) * round + k, 1 + (i - 1) * round + ((k + 1) % round)];
      if (i === 1) index.push(0, p, q);
      else index.push(p - round, p, q, p - round, q, q - round);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(at.length / 3).fill(1), 1));
  g.setIndex(index);
  return g;
}
/** It wears the ground of the street: green at its foot, then grass, bare rock, and snow above a height that can change. */
const SLOPES = `vec3 q=vP-foot;float k=q.y/${KM.toFixed(2)},w=k+(vn(q.xz*2.6+q.y*2.)-.5)*.62+(vn(q.xz*9.+q.y*7.)-.5)*.24;
 vec2 m=vec2((q.x+q.z*.35)*.9,(q.y-q.z*.55)*.3+(q.x-q.z)*.05);
 #define CLIME(a,p) texture2D(map,vec2(((a)*2.5+.12+2.26*abs(fract((p).x)*2.-1.))/15.,.02+.96*abs(fract((p).y)*2.-1.))).rgb
 vec3 low=CLIME(0.,m*1.4)*vec3(.80,1.06,.78),mid=CLIME(2.,m)*mix(vec3(.66,.80,.72),vec3(.98,.94,.94),clamp((w-1.)/1.8,0.,1.)),r=CLIME(1.,m.yx*vec2(2.6,.5)+.3);
 float e=dot(r,vec3(.5,.3,.2));vec3 rock=vec3(.52,.49,.55)*(.34+1.02*e)*(.86+.30*vn(vec2(q.x+q.z,q.y)*vec2(4.,1.4)));
 vec4 t=vec4(mix(low,mid,smoothstep(.55,.95,w)),1.);t.rgb=mix(t.rgb,rock,smoothstep(2.35,2.65,w));
 t.rgb=mix(t.rgb,vec3(.94,.965,1.),smoothstep(-.08,.08,w-snow));
 float dash=step(.42,fract(atan(q.x,q.z)*7.));for(int i=0;i<3;i++){float d=abs(k-lines[i])/max(fwidth(k),1e-4);t.rgb=mix(t.rgb,i==pick?vec3(1.,.86,.5):vec3(1.,.985,.94),(1.-smoothstep(1.3,2.3,d))*dash*step(.01,lines[i]));}`;

// ---- The sun on the earth

const BALL = { y: 4, r: 2.5 };
/** How large the painted globe is where the sun shines on it. */
const SMALL = 0.84;
const R = BALL.r * SMALL;
const BEAM = 0.42;
const LONG = 6;
/** The beam goes from the equator to here and back, as long as it is asked about. */
const FAR = 60;
/** How long it is on its way there, and how long it stays. */
const GOES = 1.5;
const STAYS = 1.3;

/**
 * The earth in space: dark behind it, the sun at its side, and half of it in the light. One beam goes out of the sun. It
 * is always as wide, and what it lights grows as it comes nearer to the pole.
 */
class Space {
  readonly group = new T.Group();
  readonly names: [x: number, y: number, z: number][] = [];
  /** Where the sun is, and the axis of the earth, as one sees them from before the globe. */
  readonly #from = new T.Vector3();
  readonly #axis = new T.Vector3();
  readonly #hit = new T.Vector3();
  readonly #light = { value: 1 };
  readonly #trace = { value: 0 };
  readonly #ray = new T.Group();
  readonly #maps: T.Texture[];
  readonly #calm: boolean;
  #sun: LandsShown["sun"] = null;
  #time = 0;
  #lat = 0;

  constructor(calm: boolean) {
    this.#calm = calm;
    this.group.visible = false;
    const [x, z] = ahead(sunny);
    const right = new T.Vector3(-z, 0, x);
    const look = new T.Vector3(x, 0, z);
    const axis = this.#axis.set(0, 0.95, 0).addScaledVector(right, 0.31).normalize();
    // At the equinox it shines straight on the equator. It comes from the left, and a little from behind whoever looks.
    const from = this.#from.copy(right).negate().addScaledVector(look, -0.62);
    from.addScaledVector(axis, -from.dot(axis)).normalize();
    const middle = this.group.position.set(sunny.at[0], BALL.y * SMALL, sunny.at[1]);

    const night = drawn(512, 384, (c, w, h) => {
      let n = 5;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      c.fillStyle = "#0a1230";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 150; i++) {
        c.fillStyle = `rgba(255,255,255,${0.25 + random() * 0.7})`;
        c.beginPath();
        c.arc(random() * w, random() * h, 0.5 + random() * 1.1, 0, 7);
        c.fill();
      }
      // It has no edge: it goes over into the street.
      c.globalCompositeOperation = "destination-in";
      c.scale(w / 2, h / 2);
      const g = c.createRadialGradient(1, 1, 0.45, 1, 1, 1);
      g.addColorStop(0, "rgba(0,0,0,.98)");
      g.addColorStop(0.5, "rgba(0,0,0,.93)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 2, 2);
      // Towards the ground it clears.
      const low = c.createLinearGradient(0, 1.66, 0, 1.96);
      low.addColorStop(0, "#000");
      low.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = low;
      c.fillRect(0, 0, 2, 2);
    });
    const sun = drawn(256, 256, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      for (const [k, hue] of [
        [0, "#fffdf0"],
        [0.42, "#fff0b0"],
        [0.55, "#ffcf58"],
        [0.6, "rgba(255,190,70,.5)"],
        [1, "rgba(255,170,50,0)"],
      ] as const)
        g.addColorStop(k, hue);
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
    this.#maps = [night, sun];
    const plane = (wide: number, high: number, map: T.Texture, order: number) => {
      const m = new T.Mesh(flat(wide, high), bright(map));
      m.rotation.y = sunny.side;
      m.renderOrder = order;
      this.group.add(m);
      return m.position;
    };
    // So near behind the earth that nothing of the street hangs before it.
    plane(22, 15, night, 3).copy(look).multiplyScalar(0.3).y = 4;
    plane(7, 7, sun, 8)
      .copy(from)
      .multiplyScalar(LONG + 0.5);

    const ball = (wide: number, order: number, uniforms: Record<string, T.IUniform>, paint: string) => {
      const m = new T.Mesh(
        new T.SphereGeometry(wide, 64, 40),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { d: { value: from }, ...uniforms },
          vertexShader:
            "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: `varying vec3 p;uniform vec3 d;${paint}`,
        }),
      );
      m.renderOrder = order;
      this.group.add(m);
    };
    // Half of the earth is always in the light, and the less it is turned to the sun, the weaker the light is.
    ball(
      R * 1.012,
      5,
      {},
      "void main(){float c=dot(normalize(p),d);gl_FragColor=vec4(.02,.04,.13,mix(.86,.55*(1.-pow(max(c,0.),.6)),smoothstep(-.1,.1,c)));}",
    );
    const [wide, edge] = [BEAM.toFixed(3), (BEAM - 0.05).toFixed(3)];
    ball(
      R * 1.03,
      6,
      {
        h: { value: this.#hit },
        o: { value: from.clone().multiplyScalar(R) },
        k: this.#light,
        trace: this.#trace,
      },
      `uniform vec3 h,o;uniform float k,trace;float away(vec3 q){return length(q-d*dot(q,d));}
      void main(){if(dot(p,d)<0.)discard;float r=away(p-h),e=fwidth(r),a=1.-smoothstep(${wide}-e,${wide},r),b=smoothstep(${edge}-e,${edge},r);
      float l=trace*(1.-a)*(1.-smoothstep(.016,.016+e,abs(away(p-o)-${(BEAM - 0.02).toFixed(3)})));
      gl_FragColor=mix(vec4(mix(vec3(1.,.84,.38),vec3(1.,1.,.94),b),a*mix(.25+.65*k,1.,b)),vec4(1.,1.,1.,.85),l);}`,
    );
    const beam = new T.Mesh(
      new T.CylinderGeometry(BEAM, BEAM, LONG, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, LONG / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        fragmentShader: "void main(){gl_FragColor=vec4(1.,.86,.42,.3);}",
      }),
    );
    beam.renderOrder = 7;
    beam.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), from);
    this.#ray.add(beam);
    this.group.add(this.#ray);
    this.#shines(0);
    for (const lat of [0, FAR]) {
      // Beside the earth, on the side of the sun, where the beam comes in.
      const at = this.#point(lat)
        .multiplyScalar(1.1)
        .addScaledVector(from, lat ? 1.9 : 1.3)
        .add(middle);
      this.names.push([at.x, at.y - (lat ? 0.5 : 0.72), at.z]);
    }
  }
  /** The middle of what the beam lights at a latitude. */
  #point(lat: number) {
    const a = (lat * Math.PI) / 180;
    return this.#from
      .clone()
      .multiplyScalar(Math.cos(a) * R)
      .addScaledVector(this.#axis, Math.sin(a) * R);
  }
  #shines(lat: number) {
    this.#lat = lat;
    this.#hit.copy(this.#point(lat));
    this.#light.value = Math.cos((lat * Math.PI) / 180);
    this.#trace.value = Math.min(1, Math.max(0, lat / 20 - 0.5));
    this.#ray.position.copy(this.#hit);
  }
  show(sun: LandsShown["sun"]) {
    if (sun === this.#sun) return;
    if (this.#sun === null) this.#shines(0);
    this.#sun = sun;
    this.#time = 0;
    this.group.visible = sun !== null;
  }
  step(dt: number) {
    const to = this.#sun;
    if (to === null) return;
    this.#time += dt;
    if (to !== "sweep")
      return this.#shines(this.#calm ? to : this.#lat + (to - this.#lat) * (1 - Math.exp(-dt * 4.5)));
    if (this.#calm) return this.#shines(FAR);
    const t = this.#time % (2 * (GOES + STAYS));
    const k = t < GOES + STAYS ? (t - STAYS) / GOES : 1 - (t - 2 * STAYS - GOES) / GOES;
    const q = Math.min(1, Math.max(0, k));
    this.#shines(FAR * q * q * (3 - 2 * q));
  }
  dispose() {
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    });
    for (const m of this.#maps) m.dispose();
  }
}

/** What is seen in the lands. */
export interface LandsShown {
  /** The sun shines on the earth, and its beam goes to this latitude. `sweep`: to the north and back, again and again. */
  sun: number | "sweep" | null;
  /** The heights that are asked about, in kilometres, and which of them was chosen. */
  lines: readonly number[];
  pick: number;
  /** From which height on there is snow. */
  snow: number;
}

/** What grows in the street of countries, a mountain, and the sun on the earth. */
export class Countries {
  readonly group = new T.Group();
  readonly glows = new T.Group();
  readonly #stage: Stage;
  /** What the street has in its own painting: what opens, the four that are asked about, and the woods of the mountain. */
  readonly #plants: Many;
  /** What is painted for it here. */
  readonly #herbs: Many;
  /** Which ones open at which place. */
  readonly #groves: { lat: Lat; many: Many; i: number; to: Stand }[] = [];
  /** The first of the four that are asked about. */
  readonly #asked: number;
  readonly #ball: Many;
  readonly #foot: Many;
  readonly #balloon: Many;
  readonly #sky: Space;
  readonly #hill: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #sheet: T.Texture;
  readonly #calm: boolean;
  #answers: number | null = null;
  /** Where the one that is asked about stands. */
  #stands: { x: number; z: number } | null = null;
  readonly #open = new Set<Lat>();
  /** What withers soon. */
  #dying: { i: number; hue: Hue; left: number } | null = null;
  #snow = TOP;
  #goal = TOP;
  readonly #post = [sunny.at[0], sunny.at[1], sunny.round] as [number, number, number];

  constructor(stage: Stage, light: boolean) {
    this.#stage = stage;
    this.#calm = stage.calm;
    const own = OPENS.filter(({ plot: [plant] }) => !isHerb(plant));
    const made = OPENS.filter(({ plot: [plant] }) => isHerb(plant));
    const woods = wood();
    const { boxes } = stage.data;
    this.#asked = own.length;
    this.#plants = plants(stage, stage.tex.props, [
      ...own.map(({ plot: [plant] }) => boxes[plant]),
      ...KINDS.map((kind) => boxes[GROWS[kind][0]]),
      ...woods.map(([plant]) => boxes[plant]),
    ]);
    this.#sheet = herbs();
    this.#herbs = plants(
      stage,
      this.#sheet,
      made.map(({ plot: [plant] }) => herbBox(isHerb(plant) ? plant : "grass")),
    );
    for (const [many, all] of [
      [this.#plants, own],
      [this.#herbs, made],
    ] as const)
      all.forEach(({ lat, plot: [, x, on, size] }, i) => {
        this.#groves.push({ lat, many, i, to: { x, y: 0, z: zOf(lat) - on, size } });
      });
    woods.forEach(([, to], i) => void this.#plants.put(this.#asked + KINDS.length + i, to));

    this.#ball = Many.of(stage, "globe-ball", 1);
    this.#foot = Many.of(stage, "globe-foot", 1);
    this.#balloon = Many.of(stage, "balloon", BALLOONS.length);
    BALLOONS.forEach((b, i) => void this.#balloon.put(i, { ...b, y: GONE }));
    this.#sky = new Space(stage.calm);

    const paint = stage.scene.painted(stage.tex.climes, { single: true });
    Object.assign(paint.uniforms, {
      foot: { value: new T.Vector3(hilly.at[0], 0, hilly.at[1]) },
      snow: { value: TOP },
      lines: { value: [0, 0, 0] },
      pick: { value: -1 },
    });
    paint.fragmentShader = paint.fragmentShader
      .replace(
        "void main(){",
        "uniform vec3 foot;uniform float snow;uniform float lines[3];uniform int pick;void main(){",
      )
      .replace("vec4 t=texture2D(map,vU);", SLOPES);
    this.#hill = new T.Mesh(hill(light), paint);
    this.#hill.position.set(hilly.at[0], 0, hilly.at[1]);

    this.group.add(
      this.#hill,
      ...[this.#plants, this.#herbs, this.#ball, this.#foot, this.#balloon].map((m) => m.mesh),
    );
    this.glows.add(this.#sky.group);
    const { posts } = stage.data.walk;
    if (!posts.some(([x, z]) => x === hilly.at[0] && z === hilly.at[1]))
      posts.push([...hilly.at, hilly.round]);
  }

  /** Where the two latitudes of the beam are written. */
  get names() {
    return this.#sky.names;
  }
  /** Where a height is written, to the right of the mountain for whoever looks at it. */
  static height(km: number): [x: number, y: number, z: number] {
    const [x, z] = ahead(hilly);
    const at = pointAt(hilly.side + Math.PI / 2, km) ?? [0, 0];
    const out = Math.hypot(...at) + 0.95;
    // A little before the mountain, so that no tree on its edge covers it.
    return [hilly.at[0] - z * out - x * 1.3, km * KM + 0.05, hilly.at[1] + x * out - z * 1.3];
  }

  show({ sun, lines, pick, snow }: LandsShown) {
    const { posts } = this.#stage.data.walk;
    const i = posts.indexOf(this.#post);
    const there = sun !== null;
    if (there && i < 0) posts.push(this.#post);
    if (!there && i >= 0) posts.splice(i, 1);
    const at = there ? { x: sunny.at[0], y: 0, z: sunny.at[1], turn: sunny.side, size: SMALL } : null;
    this.#ball.send(0, at, { long: 0.7 });
    this.#foot.send(0, at, { long: 0.7 });
    this.#sky.show(sun);
    const u = this.#hill.material.uniforms;
    if (u.lines) u.lines.value = [0, 1, 2].map((k) => lines[k] ?? 0);
    if (u.pick) u.pick.value = pick;
    this.#goal = snow;
  }
  /** The beam goes to a latitude. */
  shine(lat: number) {
    this.#sky.show(lat);
  }
  /** What grows at a place comes up around whoever stops there, and stays. */
  open(lat: number) {
    const at = lat as Lat;
    if (this.#open.has(at)) return;
    this.#open.add(at);
    this.#groves
      .filter((g) => g.lat === at)
      .sort((a, b) => b.to.z - a.to.z)
      .forEach(({ many, i, to }, k) => void many.send(i, to, { after: k * 0.08, long: 0.7 }));
  }
  /** All of it goes, for the next question. */
  close() {
    this.clear();
    this.#open.clear();
    for (const { many, i } of this.#groves) many.send(i, null, { long: 0.5 });
  }
  /** The balloons are down only for whoever is somewhere else in the street. Nothing hangs over what is asked here. */
  balloons(down: boolean) {
    BALLOONS.forEach((b, i) => {
      this.#balloon.send(i, { ...b, y: down ? 0 : GONE }, { long: down ? 4 : 1.6 });
    });
  }
  /** As long as answers lie across the way at a place, nothing stands before them and the words under them. Null: nowhere. */
  answers(lat: number | null) {
    this.#answers = lat;
    this.#tidy();
  }
  /** What is open stands there, but not before the answers, and not where the one that is asked about stands. */
  #tidy() {
    for (const g of this.#groves) {
      if (!this.#open.has(g.lat)) continue;
      const { x, z } = g.to;
      const before = g.lat === this.#answers && zOf(g.lat) - z < 1.8 && Math.abs(x) < 3.1;
      const there = this.#stands;
      const near = there && Math.hypot(x - there.x, (z - there.z) * 0.8) < 1.2;
      g.many.send(g.i, before || near ? null : g.to, { long: 0.5 });
    }
  }
  /** The one that is asked about comes up where somebody stands, and may wither there. */
  plant(lat: number, kind: Grown, hue: Hue | null) {
    this.clear();
    const i = this.#asked + KINDS.indexOf(kind);
    const size = GROWS[kind][1] * (hue ? 0.8 : 1);
    const [x, , z] = Countries.aim(lat, !hue);
    const at = { x, y: 0, z };
    this.#stands = at;
    this.#tidy();
    this.#plants.glow(i, null);
    this.#plants.put(i, { ...at, size: size * 0.3 });
    this.#plants.send(i, { ...at, size: hue ? size * 0.72 : size }, { long: 0.8 });
    if (hue) this.#dying = { i, hue, left: 0.9 };
  }
  /** The one that was asked about goes. */
  clear() {
    for (let k = 0; k < KINDS.length; k++) this.#plants.send(this.#asked + k, null, { long: 0.4 });
    this.#dying = null;
    if (!this.#stands) return;
    this.#stands = null;
    this.#tidy();
  }
  step(dt: number) {
    if (this.#dying) {
      const was = this.#dying.left;
      this.#dying.left -= dt;
      if (was > 0 && this.#dying.left <= 0) this.#plants.glow(this.#dying.i, this.#dying.hue, 0.85);
    }
    this.#sky.step(dt);
    // The snow comes down from the top to its height, and no further.
    this.#snow += (this.#goal - this.#snow) * (this.#calm ? 1 : 1 - Math.exp(-dt * 1.6));
    const { snow } = this.#hill.material.uniforms;
    if (snow) snow.value = this.#snow;
    for (const m of [this.#plants, this.#herbs, this.#ball, this.#foot, this.#balloon]) m.step(dt);
  }
  /** Where what is planted goes to. `lives`: it stays there when the next thing is asked. Else one sees from close by what becomes of it. */
  static aim(lat: number, lives: boolean): [x: number, y: number, z: number] {
    return [BESIDE, 0.9, zOf(lat) - (lives ? ON : 0.9)];
  }
  /** Along with whoever walks from place to place. */
  static way(x: number, z: number, upright: boolean): Shot {
    const [back, high, on] = upright ? [10.2, 7.4, 9] : [6.6, 3.9, 9];
    // At the equator the gate stands behind whoever plays. The camera stays before it, and looks from higher up.
    const near = 1 - Math.min(1, (GATE - z) / back);
    return {
      from: [x * 0.6, high + near * (upright ? 4.2 : 5), z + back * (1 - near)],
      to: [x * 0.45, (upright ? 0.9 : 1.5) - near * 1.4, z - on + near * (upright ? 5.6 : 8.6)],
      fov: upright ? 62 : 50,
    };
  }
  static here(lat: number, x: number, upright: boolean): Shot {
    const z = hereOf(lat)[1]?.[1] ?? 0;
    const [back, high, on] = upright ? [12.4, 7, 6] : [8.7, 4.2, 8];
    const near = 1 - Math.min(1, (GATE - z) / back);
    return {
      from: [
        asideOf(lat) + (upright ? 0 : x * 0.2),
        high + near * (upright ? 6.5 : 8),
        z + back * (1 - near),
      ],
      to: [
        asideOf(lat) + (upright ? 0 : x * 0.1),
        1.2 - near * (upright ? 1.6 : 1),
        z - on + near * (upright ? 8 : 15),
      ],
      fov: upright ? 62 : 50,
    };
  }
  static sun(upright: boolean): Shot {
    return spotShot(sunny, upright, upright ? 3.6 : 2.6, upright ? 2 : 0);
  }
  static hill(upright: boolean): Shot {
    return spotShot(hilly, upright);
  }
  dispose() {
    for (const m of [this.#plants, this.#herbs, this.#ball, this.#foot, this.#balloon]) m.dispose();
    this.#sky.dispose();
    this.#hill.geometry.dispose();
    this.#hill.material.dispose();
    this.#sheet.dispose();
  }
}
/** A mountain without snow. */
export const BARE = TOP + 1;
