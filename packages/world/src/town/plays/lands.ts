import * as T from "three";
import type { Shot, Stage } from "../live";
import type { Hue } from "./paint";
import type { Takes } from "./play";
import { bright, drawn, flat, Many } from "./things";

/** Where each tenth of the way from the equator to the pole lies in the street. */
export const zOf = (lat: number) => 21 - (lat / 90) * 42;
/** The circles of the way are chosen from, so they are drawn here. */
export const landsTakes: Takes = Object.fromEntries(
  [0, 15, 30, 45, 60, 75, 90].map((lat) => [`lat-${lat}`, () => true]),
);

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
const sunny: Spot = { at: [5.2, -3.4], side: -0.64, round: 1.5, near: 3.5, eye: 2.3 };
const hilly: Spot = { at: [-6.3, 15.2], side: 1.47, round: 2.7, near: 4.1, eye: 2.1 };
const ahead = ({ side }: Spot) => [-Math.sin(side), -Math.cos(side)] as const;
/** The three circles before it, side by side for whoever looks at it. */
const before = (s: Spot, wide: number) => {
  const [x, z] = ahead(s);
  const mid = [s.at[0] - x * s.near, s.at[1] - z * s.near] as const;
  return [-1, 0, 1].map((i) => [mid[0] - z * i * wide, mid[1] + x * i * wide] as const);
};
const spotShot = (s: Spot, upright: boolean): Shot => {
  const [x, z] = ahead(s);
  const back = s.near + (upright ? 9.6 : 7.6);
  return {
    from: [s.at[0] - x * back, upright ? 6 : 3.7, s.at[1] - z * back],
    to: [s.at[0], s.eye, s.at[1]],
    fov: upright ? 62 : 50,
  };
};
/** How far towards the gate the camera may stand. */
const GATE = 23.5;
const WIDE = 2.02;
export const SUN = { side: sunny.side, at: sunny.at, circles: before(sunny, WIDE) };
export const HILL = { side: hilly.side, at: hilly.at, circles: before(hilly, WIDE) };
/** The circles of a question that is asked where one stands, a few steps on. At the pole it ends, so there they lie before it. */
export const hereOf = (lat: number) => {
  const z = zOf(lat) - (lat > 80 ? -3.4 : 3.4);
  return [-1, 0, 1].map((i) => [i * WIDE, z] as const);
};

// ---- Plants

/** Which painting of the street each of them wears, and how high it grows. */
const GROWS = {
  banana: ["banana1", 2.5],
  palm: ["palm", 4.4],
  oak: ["tree1", 3.9],
  fir: ["fir", 3.5],
} as const;
export type Grown = keyof typeof GROWS;
const KINDS = Object.keys(GROWS) as Grown[];
/** One is held, and each place has one on either side of the way. */
const MOST = 9;
/** How far from the middle of the way. */
const BESIDE = 2.15;
/** What a plant looks like where it can't live: dry, or frozen. It gives light of that colour, and bends. */
export const withered = { dry: [1, 0.62, 0.26], frozen: [0.74, 0.9, 1.15] } as const satisfies Record<
  string,
  Hue
>;

/** A flat plant of the street. It turns to whoever looks, and bends as far as it has withered. */
function plants(stage: Stage, name: string, most: number): Many {
  const [u0, v0, u1, v1, wide] = stage.data.boxes[name] ?? [0, 0, 1, 1, 1];
  const shape = flat(wide, 1).translate(0, 0.5, 0);
  const uv = shape.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  const paint = stage.scene.painted(stage.tex.props, { holes: true });
  paint.vertexShader = paint.vertexShader.replace(
    "vec4 w=modelMatrix*vec4(position,1.);",
    "vec3 o=instanceMatrix[3].xyz;float q=length(instanceMatrix[1].xyz);vec2 d=normalize(cameraPosition.xz-o.xz+1e-4);float a=(position.x+lit.w*.2*position.y*position.y)*q;vec4 w=vec4(o+vec3(d.y*a,position.y*q*(1.-.12*lit.w),-d.x*a),1.);",
  );
  return new Many(stage, shape, paint, most);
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
const BEAM = 0.36;
const LONG = 3.4;

/** What is seen in the lands. */
export interface LandsShown {
  /** What the player carries, as long as it looks for its place. */
  held: Grown | null;
  /** The sun shines on the earth. */
  sun: boolean;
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
  readonly #plants: Record<Grown, Many>;
  readonly #woods: Many[];
  readonly #pot: Many;
  readonly #shine: Many;
  readonly #ball: Many;
  readonly #foot: Many;
  readonly #beams = new T.Group();
  readonly #hill: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #maps: T.Texture[];
  readonly #calm: boolean;
  /** What stands where: by place and side, which kind and which one of them. */
  readonly #stands = new Map<string, { kind: Grown; i: number }>();
  /** What withers soon. */
  #dying: { kind: Grown; i: number; hue: Hue; left: number } | null = null;
  #held: Grown | null = null;
  #hands = 0;
  #time = 0;
  #snow = TOP;
  #goal = TOP;
  #sun = 0;
  readonly #post = [sunny.at[0], sunny.at[1], sunny.round] as [number, number, number];

  constructor(stage: Stage, light: boolean) {
    this.#stage = stage;
    this.#calm = stage.calm;
    const many = (kind: Grown) => plants(stage, GROWS[kind][0], MOST);
    this.#plants = { banana: many("banana"), palm: many("palm"), oak: many("oak"), fir: many("fir") };

    const clay = drawn(256, 64, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      for (const [k, hue] of [
        [0, "#8a4a2c"],
        [0.25, "#8a4a2c"],
        [0.42, "#d98a56"],
        [0.6, "#c87444"],
        [1, "#7c4026"],
      ] as const)
        g.addColorStop(k, hue);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#3a2018";
      c.fillRect(0, h * 0.3, w, 4);
      c.fillRect(0, 0, w, 3);
    });
    const pot = new T.CylinderGeometry(0.3, 0.21, 0.44, 20, 1, false, -Math.PI);
    const n = pot.getAttribute("position").count;
    pot.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(n).fill(1), 1));
    this.#pot = new Many(stage, pot, stage.scene.painted(clay), 1);
    const shine = drawn(128, 128, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 8, w / 2, w / 2, w / 2);
      g.addColorStop(0, "rgba(200,150,255,.8)");
      g.addColorStop(0.4, "rgba(150,80,255,.36)");
      g.addColorStop(1, "rgba(130,60,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
    this.#shine = new Many(stage, flat(1.9, 1.1), bright(shine), 1);
    this.#shine.mesh.renderOrder = 7;
    this.#maps = [clay, shine];

    this.#ball = Many.of(stage, "globe-ball", 1);
    this.#foot = Many.of(stage, "globe-foot", 1);
    this.#beams.visible = false;
    this.#rays();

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
    this.#woods = this.#wood();

    this.group.add(
      this.#hill,
      ...[...Object.values(this.#plants), ...this.#woods, this.#pot, this.#ball, this.#foot].map(
        (m) => m.mesh,
      ),
    );
    this.glows.add(this.#beams, this.#shine.mesh);
    const { posts } = stage.data.walk;
    if (!posts.some(([x, z]) => x === hilly.at[0] && z === hilly.at[1]))
      posts.push([...hilly.at, hilly.round]);
  }

  /** Small trees on the slopes: palms at the foot, and others higher up, as far as trees grow. */
  #wood(): Many[] {
    let seed = 11;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const some = (name: string, most: number, low: number, high: number, tall: number) => {
      const all = plants(this.#stage, name, most);
      for (let i = 0; i < most; i++) {
        const km = low + random() * (high - low);
        const at = pointAt(random() * Math.PI * 2, km);
        if (!at) continue;
        all.put(i, {
          x: hilly.at[0] + at[0],
          y: km * KM - 0.05,
          z: hilly.at[1] + at[1],
          size: tall * (0.75 + random() * 0.5),
        });
      }
      all.step(0);
      return all;
    };
    return [
      some("palm", 16, 0.05, 0.45, 0.95),
      some("tree1", 46, 0.5, 2.2, 0.6),
      some("banana1", 12, 0.05, 0.35, 0.5),
    ];
  }

  /** Two beams as wide as each other: what each of them lights, and how much of the earth that is. */
  #rays() {
    const [x, z] = ahead(sunny);
    const right = new T.Vector3(-z, 0, x);
    const axis = new T.Vector3(0, 0.917, 0).addScaledVector(right, 0.399).normalize();
    // At the equinox it shines straight on the equator. It comes from the left, and a little from behind whoever looks.
    const from = right
      .clone()
      .negate()
      .addScaledVector(new T.Vector3(-x, 0, -z), 0.9);
    from.addScaledVector(axis, -from.dot(axis)).normalize();
    const R = BALL.r * SMALL;
    const middle = new T.Vector3(sunny.at[0], BALL.y * SMALL, sunny.at[1]);
    for (const lat of [0, 60]) {
      const a = (lat * Math.PI) / 180;
      const hit = from
        .clone()
        .multiplyScalar(Math.cos(a) * R)
        .addScaledVector(axis, Math.sin(a) * R);
      const spot = new T.Mesh(
        new T.SphereGeometry(R * 1.025, 72, 48),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { h: { value: hit }, d: { value: from } },
          vertexShader:
            "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: `varying vec3 p;uniform vec3 h,d;void main(){vec3 q=p-h;float r=length(q-d*dot(q,d)),e=fwidth(r);if(dot(p,d)<0.)discard;float a=1.-smoothstep(${BEAM.toFixed(3)}-e,${BEAM.toFixed(3)},r),b=smoothstep(${(BEAM - 0.055).toFixed(3)}-e,${(BEAM - 0.055).toFixed(3)},r);gl_FragColor=vec4(mix(vec3(1.,.82,.34),vec3(1.,1.,.94),b),a*mix(.82,1.,b));}`,
        }),
      );
      spot.position.copy(middle);
      spot.renderOrder = 6;
      const beam = new T.Mesh(
        new T.CylinderGeometry(BEAM, BEAM, LONG, 32, 1, true).rotateX(Math.PI / 2),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          vertexShader:
            "varying float k;void main(){k=position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: `varying float k;void main(){gl_FragColor=vec4(1.,.86,.42,.34*(1.-smoothstep(.2,1.7,k)));}`,
        }),
      );
      beam.position
        .copy(middle)
        .add(hit)
        .addScaledVector(from, LONG / 2);
      beam.lookAt(beam.position.clone().add(from));
      beam.renderOrder = 7;
      this.#beams.add(spot, beam);
      const name = middle
        .clone()
        .addScaledVector(hit, 1.12)
        .addScaledVector(from, 0.9)
        .add(new T.Vector3(0, lat ? 0.62 : -0.62, 0));
      this.names.push([name.x, name.y, name.z]);
    }
  }
  /** Where the names of the two beams stand: of the equator, and of 60 degrees. */
  readonly names: [x: number, y: number, z: number][] = [];
  /** Where a height is written, to the right of the mountain for whoever looks at it. */
  static height(km: number): [x: number, y: number, z: number] {
    const [x, z] = ahead(hilly);
    const at = pointAt(hilly.side + Math.PI / 2, km) ?? [0, 0];
    const out = Math.hypot(...at) + 0.95;
    return [hilly.at[0] - z * out, km * KM + 0.05, hilly.at[1] + x * out];
  }

  show({ held, sun, lines, pick, snow }: LandsShown) {
    this.#held = held;
    for (const kind of KINDS) if (kind !== held) this.#plants[kind].put(0, null);
    this.#pot.put(0, null);
    this.#shine.put(0, null);
    const { posts } = this.#stage.data.walk;
    const i = posts.indexOf(this.#post);
    if (sun && i < 0) posts.push(this.#post);
    if (!sun && i >= 0) posts.splice(i, 1);
    const at = sun ? { x: sunny.at[0], y: 0, z: sunny.at[1], turn: sunny.side, size: SMALL } : null;
    this.#ball.send(0, at, { long: 0.7 });
    this.#foot.send(0, at, { long: 0.7 });
    this.#sun = sun ? 1 : 0;
    const u = this.#hill.material.uniforms;
    if (u.lines) u.lines.value = [0, 1, 2].map((k) => lines[k] ?? 0);
    if (u.pick) u.pick.value = pick;
    this.#goal = snow;
  }
  /** It is planted beside the way. Null: what withered there goes. */
  plant(lat: number, kind: Grown, hue: Hue | null) {
    this.clear();
    const [right, left] = [`${lat}/1`, `${lat}/-1`];
    const many = this.#plants[kind];
    const was = this.#stands.get(right);
    // What grows there already makes room on the other side, but not where a gate stands behind it.
    if (was && lat === 45) this.#drop(right);
    else if (was) {
      const other = this.#stands.get(left);
      if (other) this.#drop(left);
      const old = this.#plants[was.kind];
      old.send(was.i, { ...old.goal(was.i), x: -BESIDE }, { long: 0.7, high: 0.5 });
      this.#stands.delete(right);
      this.#stands.set(left, was);
    }
    const used = new Set([...this.#stands.values()].filter((s) => s.kind === kind).map((s) => s.i));
    const free = Array.from({ length: MOST - 1 }, (_, k) => k + 1).find((k) => !used.has(k)) ?? MOST - 1;
    const size = GROWS[kind][1];
    many.glow(free, null);
    many.put(free, { x: BESIDE, y: 0, z: zOf(lat) - 0.9, size: size * 0.3 });
    many.send(free, { x: BESIDE, y: 0, z: zOf(lat) - 0.9, size: hue ? size * 0.72 : size }, { long: 0.8 });
    this.#stands.set(right, { kind, i: free });
    if (hue) this.#dying = { kind, i: free, hue, left: 0.9 };
  }
  /** What withered goes. */
  clear() {
    if (!this.#dying) return;
    const { kind, i } = this.#dying;
    for (const [key, s] of this.#stands) if (s.kind === kind && s.i === i) this.#drop(key);
    this.#dying = null;
  }
  #drop(key: string) {
    const s = this.#stands.get(key);
    if (!s) return;
    this.#plants[s.kind].send(s.i, null, { long: 0.4 });
    this.#stands.delete(key);
  }
  /** `sent`: what one holds is on its way, and the hands are empty. */
  step(dt: number, { x, z }: { x: number; z: number }, on: boolean, sent: boolean) {
    this.#time += dt;
    const fast = this.#calm ? 1 : 1 - Math.exp(-dt * 8);
    this.#hands += ((this.#held && on && !sent ? 1 : 0) - this.#hands) * fast;
    if (this.#held) {
      const k = this.#hands;
      const y = 0.62 + (this.#calm ? 0 : Math.sin(this.#time * 2.2) * 0.05);
      const at = k > 0.02 ? { x: x + 1, y, z: z - 0.15, size: k } : null;
      this.#pot.put(0, at && { ...at, y: y + 0.22 });
      this.#shine.put(0, at && { ...at, z: z + 0.2 });
      const tall = GROWS[this.#held][1];
      this.#plants[this.#held].put(0, at && { ...at, y: y + 0.38, size: k * (0.9 + tall * 0.13) });
    }
    if (this.#dying) {
      const was = this.#dying.left;
      this.#dying.left -= dt;
      if (was > 0 && this.#dying.left <= 0)
        this.#plants[this.#dying.kind].glow(this.#dying.i, this.#dying.hue, 0.85);
    }
    // The snow comes down from the top to its height, and no further.
    this.#snow += (this.#goal - this.#snow) * (this.#calm ? 1 : 1 - Math.exp(-dt * 1.6));
    const { snow } = this.#hill.material.uniforms;
    if (snow) snow.value = this.#snow;
    this.#beams.visible = !!this.#sun && this.#ball.goal(0).size > 0;
    for (const m of [...Object.values(this.#plants), this.#pot, this.#shine, this.#ball, this.#foot])
      m.step(dt);
  }
  /** Where what is planted goes to. */
  static aim(lat: number): [x: number, y: number, z: number] {
    return [BESIDE, 0.9, zOf(lat) - 0.9];
  }
  /** Along with whoever walks from place to place. */
  static way(x: number, z: number, upright: boolean): Shot {
    const [back, high, on] = upright ? [8.6, 6.4, 9.5] : [6.2, 3.5, 9];
    // At the equator the gate stands behind whoever plays, and the camera stays before it.
    const k = Math.min(1, (GATE - z) / back);
    const to = (upright ? 1.1 : 1.5) - (1 - k) * 1.1;
    return {
      from: [x * 0.6 + (upright ? 0 : 0.3), high * Math.sqrt(k), z + back * k],
      to: [x * 0.45 + (upright ? 0 : 0.5), to, z - on * k],
      fov: upright ? 62 : 50,
    };
  }
  static here(lat: number, x: number, upright: boolean): Shot {
    const z = hereOf(lat)[1]?.[1] ?? 0;
    return upright
      ? { from: [x * 0.1, 6, z + 9.8], to: [0, 1.2, z - 6], fov: 62 }
      : { from: [x * 0.2, 3.8, z + 7.8], to: [x * 0.1, 1.3, z - 8], fov: 50 };
  }
  static sun(upright: boolean): Shot {
    return spotShot(sunny, upright);
  }
  static hill(upright: boolean): Shot {
    return spotShot(hilly, upright);
  }
  dispose() {
    for (const m of [
      ...Object.values(this.#plants),
      ...this.#woods,
      this.#pot,
      this.#shine,
      this.#ball,
      this.#foot,
    ])
      m.dispose();
    for (const o of [this.#hill, ...(this.#beams.children as T.Mesh[])]) {
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    }
    for (const t of this.#maps) t.dispose();
  }
}
/** A mountain without snow. */
export const BARE = TOP + 1;
