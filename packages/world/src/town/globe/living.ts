import type * as T from "three";

/** A place in the box around an animal, in parts of it: from its left, and from its top. */
type At = readonly [x: number, y: number];

/** How something moves by itself. All of them go between -1 and 1. */
export type Habit =
  /** It looks somewhere, stays there, and looks somewhere else: about so often, and the turn itself takes so long, in seconds. */
  | { looks: number; takes: number }
  /** It swings to and fro, and never quite the same: how long one swing is, and how far behind the part before it, in seconds. */
  | { swings: number; after?: number }
  /** It does something quick, such as gnawing, and rests: so many times a second, a round of so many seconds, and how much of it. */
  | { times: number; round: number; part: number };

/**
 * One joint: what is around `to`, as far as `size` goes, moves around `at`. Close to the middle all of it goes along, and
 * towards the edge less and less, so the skin stretches and nothing tears.
 */
export interface Joint {
  at: At;
  to: At;
  size: At;
  does: Habit;
  /** So far it turns, in radians. */
  turns?: number;
  /** So far it moves. */
  goes?: At;
  /** So much larger it gets, as a chest does. */
  grows?: number;
  /** Only what is in the middle moves, and the outline stays: a face that turns to another side. */
  face?: true;
  /** Joints with the same number do it together, such as jaws and hands. */
  with?: number;
}

/** An animal in a painting. */
export interface Creature {
  /** The box around it, in parts of the painting: left, top, right and bottom. */
  in: readonly [left: number, top: number, right: number, bottom: number];
  /**
   * It is cut out of the painting (model/living.py), so that only it moves and what is behind it stays: all of it, or only what is
   * along a line, such as a tail before a leg. Without this the painting bends around it, which is enough for what is small.
   */
  cut?: true | { line: readonly At[]; thick: number };
  /** From the body outwards: what comes later moves along with what came before it. */
  joints: readonly Joint[];
  /** Its eyes, each with half of its size. They shut as eyes do: the skin over and under them comes together. */
  eyes?: readonly { at: At; size: At }[];
  /** How long it is between two blinks, in seconds, and how long one takes. */
  blinks?: readonly [every: number, takes: number];
}

const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
const soft = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/** Where a habit is at this time, from -1 to 1. Each `seed` has its own way. */
export function habit(h: Habit, time: number, seed: number): number {
  if ("looks" in h) {
    // One look has a slot of its own, and begins somewhere in the first part of it.
    const n = Math.floor(time / h.looks);
    const goal = (k: number) => {
      const to = rnd(k * 3.7 + seed) * 2 - 1;
      return rnd(k + seed * 31) < 0.25 ? 0 : Math.sign(to) * (0.4 + 0.6 * Math.abs(to));
    };
    const from = rnd(n * 1.9 + seed * 7) * Math.max(0, h.looks - h.takes) * 0.6;
    return goal(n - 1) + (goal(n) - goal(n - 1)) * soft((time - n * h.looks - from) / h.takes);
  }
  if ("swings" in h) {
    const t = time - (h.after ?? 0) + seed * 1.7;
    const strong = 0.66 + 0.34 * Math.sin(t / (h.swings * 1.37) + seed);
    return Math.sin((t / h.swings) * 2 * Math.PI) * strong;
  }
  const t = time + seed * h.round * 0.37;
  const n = Math.floor(t / h.round);
  const in_ = t / h.round - n;
  const long = h.part * (0.6 + 0.4 * rnd(n + seed));
  const on = soft(in_ / 0.06) * soft((long - in_) / 0.08);
  return Math.sin(t * h.times * 2 * Math.PI) * on;
}

/** How far the lids are down, from 0 to 1. */
export function blink([every, takes]: readonly [number, number], time: number, seed: number): number {
  const n = Math.floor(time / every);
  const from = (0.1 + 0.7 * rnd(n + seed * 13)) * every;
  const t = (time - n * every - from) / takes;
  return t <= 0 || t >= 1 ? 0 : Math.min(1, 1.5 * Math.sin(t * Math.PI));
}

const f = (v: number) => v.toFixed(5);
const v2 = (x: number, y: number) => `vec2(${f(x)},${f(y)})`;

/** How far around its box an animal can still move, in parts of the box. model/living.py cuts the same. */
const MARGIN = 0.1;

/**
 * Animals in a painting, which move in it: the painting itself bends at their joints. `wide` is how many times as wide as high
 * the whole painting is, and `part` what is shown of it. What is asked for the colour at `q` goes through `alive(q)`, and that colour
 * then through `among`, which puts what is behind the animals where they aren't any more.
 */
export class Living {
  readonly uniforms: { joints: T.IUniform<Float32Array>; lids: T.IUniform<Float32Array> };
  readonly head: string;
  /** Whether it needs the picture with what is behind them, `cuts`. */
  readonly cut: boolean;
  /** Each with its number in the whole painting, so that it does the same in every part of it. */
  readonly #all: readonly (readonly [Creature, number])[];
  readonly #wide: number;

  constructor(painted: readonly Creature[], wide: number, [from, to]: readonly [number, number] = [0, 1]) {
    const all = painted
      .map((c, i) => [c, i] as const)
      .filter(
        ([
          {
            in: [l, , r],
          },
        ]) => r > from && l < to,
      );
    this.#all = all;
    this.#wide = wide;
    this.cut = all.some(([c]) => c.cut);
    const joints = all.reduce((n, [c]) => n + c.joints.length, 0);
    this.uniforms = {
      joints: { value: new Float32Array(Math.max(1, joints) * 4) },
      lids: { value: new Float32Array(Math.max(1, all.length)) },
    };
    const rows = painted.filter((c) => c.cut);
    // Upright, a picture begins at its foot, and here all is counted from its top, in heights of the painting.
    let j = 0;
    const bodies: string[] = [];
    const cuts: string[] = [];
    for (const [i, [c]] of all.entries()) {
      const { in: [l, t, r, b], joints: own, eyes = [] } = c; // biome-ignore format: one line
      const [w, h] = [(r - l) * wide, b - t];
      const place = ([x, y]: At) => v2(l * wide + x * w, t + y * h);
      const size = ([x, y]: At) => v2(x * w, y * h);
      const begins = j;
      // Backwards: first what the whole body did is taken back, and then what the head did on it.
      const back = own.map(
        (o, k) =>
          `p=back(p,${place(o.at)},${place(o.to)},${size(o.size)},joints[${begins + k}],${o.face ? 1 : 0}.);`,
      );
      j += own.length;
      const shut = eyes.map(
        (e) => `p=shut(p,${place(e.at)},${size([e.size[0] * 1.3, e.size[1] * 2])},lids[${i}]);`,
      );
      const [x0, y0, x1, y1] = [l * wide - w * MARGIN, t - h * MARGIN, r * wide + w * MARGIN, b + h * MARGIN];
      const inside = `p.x>${f(x0)}&&p.x<${f(x1)}&&p.y>${f(y0)}&&p.y<${f(y1)}`;
      bodies.push(`if(${inside}){${back.join("")}${shut.join("")}}`);
      if (c.cut)
        cuts.push(
          `if(${inside}){vec2 o=${v2(x0, y0)},s=${v2(x1 - x0, y1 - y0)};c=parts(c,(p-o)/s,(to-o)/s,${rows.indexOf(c)}.,q0,gx,gy);}`,
        );
    }
    this.head = `uniform vec4 joints[${Math.max(1, joints)}];uniform float lids[${Math.max(1, all.length)}];
vec2 in_(vec2 q){return vec2(q.x*${f(wide)},1.-q.y);}vec2 out_(vec2 p){return vec2(p.x/${f(wide)},1.-p.y);}
vec2 back(vec2 p,vec2 at,vec2 to,vec2 size,vec4 m,float face){float d=length((p-to)/size);if(d>=1.)return p;float w=mix(1.-smoothstep(.62,1.,d),(1.-d*d)*(1.-d*d),face);float a=-m.x*w;vec2 o=p-m.yz*w-at;o=vec2(o.x*cos(a)-o.y*sin(a),o.x*sin(a)+o.y*cos(a));return at+o/(1.+m.w*w);}
vec2 shut(vec2 p,vec2 at,vec2 size,float k){vec2 e=(p-at)/size;float y=abs(e.y);if(k<=0.||y>=1.||abs(e.x)>=1.)return p;float h=.5-.43*k*(1.-smoothstep(.6,1.,abs(e.x)));y=y<h?y*.5/h:.5+(y-h)*.5/(1.-h);return vec2(p.x,at.y+sign(e.y)*y*size.y);}
vec2 alive(vec2 q){vec2 p=in_(q);${bodies.join("")}return out_(p);}
${
  this.cut
    ? `uniform sampler2D cuts;vec3 tile(vec2 k,float row,float col){k=clamp(k,.004,.996);return textureLod(cuts,vec2((col+k.x)*.5,1.-(row+k.y)/${f(rows.length)}),0.).rgb;}
vec4 parts(vec4 c,vec2 k,vec2 to,float row,vec2 q,vec2 gx,vec2 gy){vec3 m=tile(k,row,1.);vec4 b=mix(textureGrad(t,q,gx,gy),vec4(tile(k,row,0.),m.b),m.g);return mix(b,c,tile(to,row,1.).r);}
vec4 among(vec4 c,vec2 q0,vec2 q,vec2 gx,vec2 gy){vec2 p=in_(q0),to=in_(q);${cuts.join("")}return c;}`
    : "vec4 among(vec4 c,vec2 q0,vec2 q,vec2 gx,vec2 gy){return c;}"
}`;
  }

  step(time: number) {
    const { joints, lids } = this.uniforms;
    let j = 0;
    for (const [i, [c, n]] of this.#all.entries()) {
      const [l, t, r, b] = c.in;
      for (const [k, o] of c.joints.entries()) {
        const v = habit(o.does, time, n * 7 + (o.with ?? k + 1));
        joints.value.set(
          [
            (o.turns ?? 0) * v,
            (o.goes?.[0] ?? 0) * v * (r - l) * this.#wide,
            (o.goes?.[1] ?? 0) * v * (b - t),
            (o.grows ?? 0) * v,
          ],
          j * 4,
        );
        j++;
      }
      lids.value[i] = c.blinks ? blink(c.blinks, time, n + 1) : 0;
    }
  }
}
