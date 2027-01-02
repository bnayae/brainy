import * as T from "three";
import type { Doer, Doing } from "../characters/strike";
import { Boat, SEAT } from "../sea/boat";
import { sea } from "../sea/place";
import { FLOOR, SIZE, seated, sits } from "../sea/sits";
import { Far } from "./far";
import { block, type Kit, type Look, soft } from "./kit";
import type { Bring, Show, Step, Way, WayKind } from "./way";

/**
 * To the sea of the old Greek stories, and nobody says that it is there. The low wall along the stream begins to glow as
 * one comes closer, three of its stones go down and are steps, and under them waits a small boat. One goes down, sits at
 * the helm, and the stream carries the boat under the arch.
 */
/** Half as wide as the stones that go down. */
const HALF = 0.86;
/** The stones: from and to along the way down, and how high their top lies once they are steps. */
const STONES = [
  [-0.36, 0.34, -0.02],
  [-0.74, -0.36, -0.19],
  [-1.12, -0.74, -0.37],
] as const;
const THICK = 0.3;
/** The wall: how high it is. What goes out of it waits behind its face. */
const [WALL, INSIDE] = [0.275, -0.17];
/** The water, where the boat is tied, and where it is when the new sea is all there is. Nobody is smaller in it than in the sea. */
const WATER = -0.62;
const [TIED, GONE] = [-2.215, -4.0];
const FAR = 2.9;
const BIG = 1 / SIZE;
const AHEAD = -Math.PI / 2;
/** One goes down, sits down, and the boat leaves: as parts of the way through. */
const [DOWN, SAT, LEAVES, THERE] = [0.3, 0.38, 0.34, 0.97];

/** Where the boat is on the way through, and how it is turned. */
function boatAt(k: number) {
  const s = soft(LEAVES, THERE, k);
  // First along the wall, and then out into the middle.
  const aside = soft(LEAVES + 0.06, THERE - 0.08, k);
  return {
    x: FAR * (0.35 * s + 0.65 * s * s),
    z: TIED + (GONE - TIED) * aside,
    turn: AHEAD + 0.34 * Math.sin(Math.PI * aside),
  };
}
/** Who sits at the helm, seen from the way. */
function seat(k: number) {
  const { x, z, turn } = boatAt(k);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const [a, , b] = SEAT;
  return {
    x: x + (a * c + b * s) * BIG,
    y: WATER + FLOOR * BIG,
    z: z + (b * c - a * s) * BIG,
    turn: turn + Math.PI,
  };
}
/** The way down, over the stones and into the boat: x, height and z. */
const way = () => {
  const s = seat(0);
  return [
    [0, 0, 0.5],
    [0, -0.02, 0.02],
    [0, -0.19, -0.55],
    [0, -0.37, -0.93],
    [-0.5, -0.56, -1.55],
    [s.x, s.y, s.z],
  ] as const;
};
function step(k: number, [x, z]: readonly [number, number]): Step {
  if (k >= DOWN) return { ...seat(k), rides: true };
  const points = [[x, 0, z] as const, ...way()];
  const long = points
    .slice(1)
    .map((p, i) => Math.hypot(p[0] - (points[i]?.[0] ?? 0), p[2] - (points[i]?.[2] ?? 0)));
  let far = soft(-0.05, DOWN, k) * long.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < long.length - 1 && far > (long[i] as number)) far -= long[i++] as number;
  const [a, b] = [points[i], points[i + 1]] as [
    readonly [number, number, number],
    readonly [number, number, number],
  ];
  const q = Math.min(1, far / (long[i] || 1));
  return {
    x: a[0] + (b[0] - a[0]) * q,
    // One steps down at the edge of a stone.
    y: a[1] + (b[1] - a[1]) * soft(0.25, 0.75, q),
    z: a[2] + (b[2] - a[2]) * q,
    turn: Math.atan2(b[0] - a[0], b[2] - a[2]),
  };
}

const GLOW = `float l=mix(1.,2.8,near),a=smoothstep(l+1.1,l-.7,abs(vO.x))*smoothstep(0.,.25,near)*mix(1.,smoothstep(${HALF.toFixed(2)},${(HALF + 0.02).toFixed(2)},abs(vO.x)),open);`;
const LIGHT = { transparent: true, depthWrite: false, blending: T.AdditiveBlending } as const;

class Stream implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #open = { value: 0 };
  readonly #warm = { value: 0 };
  readonly #stones: T.Mesh[];
  readonly #lights: T.Mesh[];
  readonly #kit: Kit;
  #boat: Boat | null = null;
  #through = 0;
  #t = 0;

  constructor(kit: Kit, far: Far) {
    this.#kit = kit;
    this.#stones = STONES.map(([from, to], i) => {
      const deep = to - from;
      const stone: Look = {
        tint: "#e0d0b4",
        uniforms: { awake: this.#open, warm: this.#warm },
        // Once it is a step a line of light runs along its edge. Until then it is as warm as the wall beside it.
        more: `c*=mix(.72,1.,smoothstep(.0,.05,abs(vO.x+.12+.02*sin(vO.z*9.))));own+=c*vec3(.55,.34,.10)*warm;if(vM.y>.5){float q=min(${HALF.toFixed(3)}-abs(vO.x),${(deep / 2).toFixed(3)}-abs(vO.z));own+=vec3(1.,.72,.32)*awake*(smoothstep(.034,.010,abs(q-.026))*.75+.05);}`,
      };
      const it = kit
        .solid()
        .add(block(2 * HALF - 0.008, THICK, deep - 0.006, 0.02), stone, [], 0.008)
        .build();
      it.position.set(0, 0, i ? INSIDE : (from + to) / 2);
      return it;
    });
    const u = { near: this.#near, open: this.#open };
    // The stone is lit from within, and a little of that falls on the ground and on the water beside it.
    const wall = (wide: number, high: number) => new T.BoxGeometry(9.4, high, wide).translate(0, WALL / 2, 0);
    const flat = (from: number, to: number, y: number) =>
      new T.PlaneGeometry(9.4, Math.abs(to - from)).rotateX(-Math.PI / 2).translate(0, y, (from + to) / 2);
    const within = kit.pane(
      wall(0.706, WALL + 0.006),
      `void main(){${GLOW}float q=.82+.36*vn(vP.xz*3.+vec2(0.,time*.2));gl_FragColor=vec4(mix(vec3(1.),vec3(1.16,.95,.64)*q,a),1.);}`,
      u,
      {
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.DstColorFactor,
        blendDst: T.ZeroFactor,
      },
    );
    const around = kit.pane(
      wall(0.712, WALL + 0.012),
      `void main(){${GLOW}gl_FragColor=vec4(vec3(1.,.66,.26)*a*near*(.08+.26*smoothstep(.07,.0,abs(abs(vO.z)-.35))),1.);}`,
      u,
      LIGHT,
    );
    const ground = kit.pane(
      flat(0.36, 2.96, 0.03),
      `void main(){${GLOW}gl_FragColor=vec4(vec3(1.,.60,.25)*.42*a*near*exp(-max(0.,vO.z-.36)*2.3)*(.8+.3*vn(vP.xz*5.)),1.);}`,
      u,
      LIGHT,
    );
    const water = kit.pane(
      flat(-1.9, -0.36, WATER + 0.02),
      `void main(){${GLOW}gl_FragColor=vec4(vec3(1.,.62,.28)*.5*a*near*exp(-max(0.,-.36-vO.z)*2.),1.);}`,
      u,
      LIGHT,
    );
    // Light runs along the stream to the arch, and under it one sees the other sea.
    const run = kit.pane(
      new T.PlaneGeometry(16, 7.4).rotateX(-Math.PI / 2).translate(1, WATER - 0.06, GONE),
      `void main(){float d=5.1-vO.x,x=vO.z-(${GONE.toFixed(1)});vec3 c=vec3(1.,.62,.36)*exp(-max(0.,d)*.22)*.30*exp(-x*x*.12);
 float q=x+.16*sin(vO.x*.55)+.22*vn(vec2(x*1.2,vO.x*.5)),l=smoothstep(.07,.0,abs(fract(q*1.5)-.5))*smoothstep(.42,.62,vn(vec2(floor(q*1.5)*7.,vO.x*.55-time*1.6)));
 c+=vec3(.8,.95,1.)*l*.5*smoothstep(3.6,1.8,abs(x))*smoothstep(-6.8,-3.,vO.x);gl_FragColor=vec4(c*near*load*step(vO.x,9.),1.);}`,
      { near: this.#near, load: this.#load },
      LIGHT,
    );
    const sees = kit.pane(
      new T.PlaneGeometry(7, 2.5).rotateY(-Math.PI / 2).translate(3.3, WATER - 0.1 + 1.25, GONE),
      `${Far.glsl}void main(){vec2 q=vec2((vU.x-.5)*7.,vU.y*2.5);float a=1.-smoothstep(.96,1.03,length(vec2(q.x/3.45,max(0.,q.y-.45)/1.95)));gl_FragColor=vec4(see(vec2(0.)),a*smoothstep(.35,.95,load));}`,
      { ...far.uniforms, load: this.#load },
      { transparent: true, depthWrite: false },
    );
    this.#lights = [within, around, ground, water, run, sees];
    this.#lights.forEach((o, i) => {
      o.renderOrder = i === 5 ? 3 : 5 + i;
      o.visible = false;
    });
    this.group.add(...this.#stones, ...this.#lights);
  }
  async brings({ bytes, picture }: Bring) {
    const [hull, skin] = await Promise.all([bytes(sea.files.boat), picture(sea.pictures.boat)]);
    const boat = new Boat(hull, skin, this.#kit.under, this.#kit.time);
    boat.group.visible = false;
    boat.group.scale.setScalar(BIG);
    boat.gather.value = 1;
    this.#boat = boat;
    this.group.add(boat.group);
    this.#moves();
    return boat.group;
  }
  /** The boat rocks where it is tied, and then it goes. */
  #moves() {
    const boat = this.#boat;
    if (!boat) return;
    const k = this.#through;
    const { x, z, turn } = boatAt(k);
    const t = this.#t;
    const rocks = 1 - soft(0, 0.2, k);
    const sat = soft(DOWN, DOWN + 0.05, k) * (1 - soft(DOWN + 0.05, DOWN + 0.16, k));
    boat.group.position.set(x, WATER + 0.018 * Math.sin(t * 1.5) * rocks - 0.03 * sat, z);
    boat.group.rotation.set(
      0.008 * Math.sin(t * 1.1) * rocks,
      turn,
      0.028 * Math.sin(t * 1.3) * rocks + 0.05 * sat,
    );
    // The mast lies down to go under the arch. Behind it there is wind again, and the sail opens out.
    boat.lower.value = soft(0.38, 0.52, k) * (1 - soft(0.62, 0.84, k));
    boat.gather.value = 1 - soft(0.56, 0.9, k);
    boat.shake.value = 0.06 + 0.1 * (1 - soft(0.85, 1, k));
    // From here on it is drawn over the street that opens, as whoever sits in it.
    if (k > 0) for (const o of boat.group.children) o.layers.enable(1);
  }
  act({ body, motion }: Doer): Doing {
    const high = body.at("Hips").y;
    const k = () => soft(DOWN, SAT, this.#through);
    const doing: Doing = {
      get seat() {
        const much = k();
        return much > 0 ? seated(high, much) : undefined;
      },
      ease: 1,
      look: [0, 0],
      pose: (bend) => {
        if (k() > 0) sits(bend, k(), this.#t);
      },
      hold() {},
      dispose() {
        if (motion.over === doing) motion.over = null;
      },
    };
    motion.over = doing;
    return doing;
  }
  step({ t, near, load, through, calm }: Show) {
    this.#t = calm ? 0 : t;
    this.#through = through;
    this.#near.value = near * (0.7 + 0.3 * load);
    this.#load.value = load;
    this.#open.value = soft(0.12, 0.5, load);
    this.#warm.value = near * (1 - soft(0.1, 0.5, load));
    this.#lights.forEach((o, i) => {
      o.visible = near > 0.01 && (i < 4 || load > 0.01);
    });
    this.#stones.forEach((o, i) => {
      const [from, to, top] = STONES[i] as (typeof STONES)[number];
      const k = soft(0.08 + i * 0.27, 0.42 + i * 0.27, load);
      // The first sinks, and the others come out from under it.
      o.position.y = (i ? top : WALL + (top - WALL) * k) - THICK / 2;
      if (i) o.position.z = INSIDE + ((from + to) / 2 - INSIDE) * k;
    });
    this.#moves();
  }
  /** All of them are down. */
  ready() {
    return this.#load.value >= 1;
  }
}

export const kind: WayKind = {
  pictures: [],
  light: "#ffb35c",
  hole: [0.5, 1.1],
  stand: [0, 1.2],
  tall: { from: [-3.9, 4.2, 4.2], to: [0.26, 0.25, -0.865], fov: 57 },
  wide: { from: [-4.6, 3.3, 3.5], to: [0.9, 0.1, -1.5], fov: 44 },
  // The mirror stands across from the stream, so who comes back out of the boat is closer to it.
  out: 4.7,
  beyond: 0,
  // The sea is as high there as the stream is here.
  ends: [FAR, WATER + 0.05 * BIG, GONE, AHEAD],
  mouth: [3.3, 0.5, GONE],
  pace: { long: 5.6, opens: 0.52, open: 0.95, aside: -1.15 },
  clears: { names: ["boat", "boat-blue"], near: 13 },
  gap: [-HALF, HALF, -0.48, 0.49, 0.4],
  least: 3.4,
  stops: [],
  // The stones in the wall that go down.
  size: [HALF, 0.34],
  step,
  build: (kit, far) => new Stream(kit, far),
};
