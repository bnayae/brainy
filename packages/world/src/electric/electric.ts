import * as T from "three";
import { Carry, newLoad } from "../characters/carry";
import type { Doer, Doing } from "../characters/strike";
import { Circles, RADIUS } from "../street/circles";
import type { Part } from "../town/data";
import type { Live, Rings, Stage } from "../town/live";
import { channel } from "./channel";
import { Lamps } from "./lamps";
import { MOTHS, Moths } from "./moths";
import { Night } from "./night";
import { evening, pen } from "./pen";
import { spots } from "./place";
import { CYAN, type Drawn, draws, GREEN, PINK, type Plan, RED, SHINES } from "./plan";
import { CAFE, OVER, HOUSES as ROWS, Strings, WAYS } from "./strings";
import { type Tube, Tubes } from "./tubes";
import {
  BRIDGE,
  HALF,
  HOMES,
  KERB,
  LAMPS,
  mid,
  ORDER,
  onBridge,
  RISE,
  SHOPS,
  STRIPES,
  TOWER,
  WALL,
} from "./way";
import { Words } from "./words";

/** How fast the small lights run along a loop, in metres a second. They only show which way the current goes. */
const RUNS = 2.4;
/** How long one sees into more and more of a post, from its foot to its socket, in seconds. */
const CLIMBS = 1.15;
/** And how quickly all of it is gone when the circuit opens, in seconds. */
const ENDS = 0.5;
/**
 * The seconds after all of the street may shine: the line to the sign, the sign, the street lamps that are still dark and the
 * houses, from one to the next in metres a second. The clock is far, so it is last.
 */
const AFTER = {
  line: 0.3,
  sign: 0.75,
  lamps: 0.9,
  shops: 1.6,
  rows: 2.2,
  homes: 2.6,
  moths: 1.5,
  cafe: 1.9,
  strings: 1.05,
  bridge: 0.75,
  clock: 9,
  next: 0.34,
  houses: 3.2,
  goes: 15,
};
/** As far as the light has to come to be everywhere, in metres. */
const ALL = 175;
/** How far the lever of the switch stands away while it is open. */
const OPEN = 0.72;
/** The tubes of the houses that the wet stones show once they are lit: where, from how high to how high, and their colour. */
const HOUSES = [
  [WALL.x + 0.07, -3.48, 1.95, 3.5, 0.08, 0.5, 0.62],
  [WALL.x + 0.07, -3.64, 1.95, 3.65, 0.8, 0.2, 0.46],
  [HALF + 1.24, -9.27, 1.95, 3.58, 0.7, 0.22, 0.52],
] as const;
/** How high the lines to the sign on the bridge go along the houses. */
const LOW = 3.42;
/** What a tube of this colour throws on them. */
const THROWS: Readonly<Record<string, readonly [number, number, number]>> = {
  [CYAN]: [0.1, 0.62, 0.74],
  [GREEN]: [0.16, 0.72, 0.34],
  [RED]: [0.9, 0.2, 0.1],
};

const long = (points: readonly (readonly number[])[]) =>
  points.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - (points[i]?.[k] ?? 0))), 0);

/** From the meters along the houses to the sign on the bridge: one line goes there, and one comes back. */
function pairs(): { tubes: Tube[]; free: Tube[]; comes: number } {
  const x = WALL.x + 0.07;
  // The houses stand further back than the wall, and the lines stay on them.
  const face = HALF + 1.18;
  const all = [0, 0.15].flatMap((o, k): Tube[] => {
    // Level along the houses, over their awnings and under the signs of the shops, straight up where the bridge begins, and level again to its sign.
    const [low, high, deep] = [LOW + o, BRIDGE.sign - 0.08 + o, BRIDGE.deep + 0.12];
    const left = [
      [x, 1.95, -3.48 - o],
      [x, low, -3.48 - o],
      [x, low, WALL.to + 0.05],
      // Over the gap between the wall and the house beside it, in one straight line.
      [-face, low, -7.3],
      [mid(-15.5) - face, low, -15.5],
      onBridge(-5.9 - o, low, deep),
      onBridge(-5.9 - o, high, deep),
      onBridge(-2.3, high, deep),
    ] as const;
    const right = [
      [face, 1.95, -9.2 - o],
      [face, low, -9.2 - o],
      [mid(-15.5) + face, low, -15.5],
      onBridge(5.9 + o, low, deep),
      onBridge(5.9 + o, high, deep),
      onBridge(2.3, high, deep),
    ] as const;
    const one = { colour: k ? PINK : CYAN, at: 0, r: 0.045, halo: 0.7 };
    // What hangs on the houses lights them, and the last piece goes free through the air to the sign.
    return [left, right].flatMap((points, i): Tube[] => [
      { ...one, points: points.slice(0, -1), wall: [i ? -1 : 1, 0, 0] },
      { ...one, points: points.slice(-2) },
    ]);
  });
  return {
    tubes: all.filter((t) => t.wall),
    free: all.filter((t) => !t.wall),
    comes: long(all[0]?.points ?? []),
  };
}

/** A part as a shape, where it stands. */
function shapeOf({ xyz, uv, shade, index }: Part): T.BufferGeometry {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  g.setAttribute("shade", new T.BufferAttribute(shade, 1, true));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}
/** The pavements. They wear the paint of the ground, which knows where it is (way.ts, FLOOR). */
function pavements(): T.BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  const steps = Array.from({ length: 73 }, (_, i) => 19 - i);
  for (const side of [-1, 1])
    steps.forEach((z, i) => {
      const slope = 0.027 * Math.max(0, -z - 8);
      const k = Math.hypot(1, slope);
      // Across the street, and not across the world, or the pavement would be wider where the street bends.
      const point = (d: number, y: number) => at.push(mid(z) + (side * d) / k, y, z + (side * d * slope) / k);
      point(KERB, 0);
      point(KERB, RISE);
      point(14, RISE);
      if (!i) return;
      const a = at.length / 3 - 6;
      for (const [p, q] of [
        [0, 1],
        [1, 2],
      ] as const)
        index.push(
          ...(side < 0
            ? [a + p, a + 3 + p, a + 3 + q, a + p, a + 3 + q, a + q]
            : [a + p, a + 3 + q, a + 3 + p, a + p, a + q, a + 3 + q]),
        );
    });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}
/** The circle at the switch: it lies on the pavement, and there is room for it between the kerb and the wall. */
class Ring implements Rings {
  readonly group = new T.Group();
  readonly #floor = new Circles(
    { inked: false, line: "#fffaf0", fill: ["#1d4f78"], wear: 0.25 },
    "#7fe0ff",
    1,
    false,
  );
  constructor() {
    const [spot] = spots;
    this.group.add(this.#floor.group);
    this.group.position.y = RISE;
    if (spot) {
      this.#floor.place(0, spot.x, spot.z);
      this.#floor.size(0, (spot.r ?? RADIUS) / RADIUS);
    }
  }
  get next() {
    return this.#floor.next;
  }
  set next(i: number) {
    this.#floor.next = i;
  }
  get leads() {
    return this.#floor.leads;
  }
  set leads(i: number) {
    this.#floor.leads = i;
  }
  light(color: string) {
    this.#floor.paint(color);
  }
  /** Nothing is done there now. */
  set off(is: boolean) {
    this.#floor.group.visible = !is;
  }
  wake() {}
  step(dt: number, inside: number, calm: boolean) {
    this.#floor.step(dt, inside, calm);
  }
  dispose() {
    this.#floor.dispose();
  }
}

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** A bulb takes a moment: it is bright at once, falls back a little, and then it stays. */
const glows = (t: number) =>
  t <= 0 ? 0 : t < 0.1 ? t * 9 : t < 0.22 ? 0.9 - (t - 0.1) * 4.5 : Math.min(1, 0.36 + (t - 0.22) * 2.4);

/** So many street lamps are lit, and so many of the lights of the shops: of each the sign, and then its room. */
export interface Lit {
  lamps: number;
  shops: number;
  /** The houses with a row of small bulbs along them. */
  rows: number;
  /** The moths of the first lamp: one more for every circuit that made it shine. */
  moths: number;
  /** The houses with light in their windows. */
  homes: number;
  /** How far the dimmer of the cafe is open, in steps. */
  cafe: number;
  /** The ways of the strings over the street. */
  strings: number;
  /** The lamps behind the face of the clock, and the pieces of the sign on the bridge. */
  clock: number;
  bridge: number;
}
/** So many steps until the cafe, the clock and the sign on the bridge shine as they should. */
const STEPS = 6;
const MANY: Readonly<Lit> = {
  lamps: LAMPS.length,
  shops: SHOPS.length * 2,
  rows: ROWS.length,
  homes: HOMES.length,
  moths: MOTHS,
  cafe: STEPS,
  strings: OVER.length * WAYS,
  clock: STEPS,
  bridge: STEPS,
};
const NONE: Readonly<Lit> = {
  lamps: 0,
  shops: 0,
  rows: 0,
  homes: 0,
  moths: 0,
  cafe: 0,
  strings: 0,
  clock: 0,
  bridge: 0,
};
/** What the face of the clock looks at, for the graphics card: how far around from twelve a point of it is. */
const AROUND = `float around(vec3 p){vec3 d=p-vec3(${TOWER.x.toFixed(2)},${TOWER.clock.toFixed(2)},${TOWER.z.toFixed(2)});return fract(atan(d.x*${Math.cos(TOWER.turn).toFixed(4)}-d.z*${Math.sin(TOWER.turn).toFixed(4)},d.y)/6.28318+1.);}`;
/** What the street tells whoever plays there. */
export interface Hears {
  /** The hand closes the circuit, or opens it. */
  onTouch?(closed: boolean): void;
  /** The lamp of the circuit lights up, and with it what its wires go to. */
  onLamp?(): void;
  /** All that was to come back is there. */
  onDone?(): void;
}

/** Rows of bricks on a wall, each with its own tone. `line`: what the joint between two of them is, next to them. */
const rows = (light: string, dark: string, line: string) =>
  `vec3 way=cross(dFdx(vP),dFdy(vP));float along=abs(way.x)>abs(way.z)?vP.z:vP.x;vec2 b=vec2(along/.30,vP.y/.105);b.x+=.5*mod(floor(b.y),2.);vec2 id=floor(b),in2=fract(b),far=fwidth(b);vec2 gap=min(in2,1.-in2)*vec2(.30,.105);
float seen=1.-smoothstep(.25,.7,max(far.x,far.y)),one=hash(id+.5),joint=min(smoothstep(.002,.008+far.x*.15,gap.x),smoothstep(.002,.008+far.y*.055,gap.y));
vec3 flat2=mix(${dark},${light},.5)*.97,brick=mix(${dark},${light},one)*(.86+.24*hash(id+4.))*(.93+.14*vn(vec2(along*9.,vP.y*31.)));brick=mix(${line},brick,joint);brick=mix(flat2,brick,seen);`;
/** The pale house across the street gets bricks between its stone sills, and the board over its shop goes down to the awning. */
const ACROSS = `if(vP.x>6.5&&vP.z>-9.&&vP.y>.5){float warm=smoothstep(.10,.24,t.r-t.b),l=dot(t.rgb,vec3(.3,.59,.11));
${rows("vec3(.44,.325,.30)", "vec3(.35,.255,.245)", "brick*.42")}float wall=step(5.05,vP.y)*(1.-warm)*smoothstep(.34,.44,l)*smoothstep(.86,.78,l);
t.rgb=mix(t.rgb*mix(vec3(.68,.62,.61),vec3(.74,.72,.72),warm),brick*(.35+.95*l),wall);solid=wall;
if(vP.y>3.02&&vP.y<3.9&&warm>.0)t.rgb=vec3(.075,.12,.13);}`;
/** And where the painting of a brick house has only a hint of bricks, they are drawn one by one. */
const BRICKS = `{float l=dot(soft,vec3(.3,.59,.11)),wall=smoothstep(1.10,1.24,soft.r/max(.02,soft.g))*smoothstep(1.03,1.16,t.r/max(.02,t.g))*smoothstep(.46,.36,l)*step(4.9,vP.y);
if(wall>.01){${rows("vec3(.335,.222,.21)", "vec3(.275,.185,.178)", "brick*1.16+vec3(.03,.03,.035)")}t.rgb=mix(t.rgb,brick*clamp(l/.27,.55,1.3),wall);solid=wall;}}`;
const num = (n: number) => n.toFixed(2);
/** How much light is in the shop that this point belongs to: its own rooms are lit long before the rest of its house. */
const ROOMS = `uniform vec3 ROOMS;float room(vec3 p){vec3 r=vec3(${SHOPS.map(
  ({ side, room: [from, to] }) =>
    `step(0.,p.x*${num(side)})*smoothstep(${num(to - 0.1)},${num(to + 0.1)},p.z)*smoothstep(${num(from + 0.1)},${num(from - 0.1)},p.z)`,
).join(",")})*ROOMS;return max(r.x,max(r.y,r.z))*smoothstep(3.7,3.1,p.y);}`;
/** And in the windows of each house, over the shops. */
const WINDOWS = `uniform float HOMES[${HOMES.length}];float home(vec3 p){float v=0.;${HOMES.map(
  ([side, from, to], i) =>
    `v=max(v,HOMES[${i}]*step(0.,p.x*${num(side)})*step(${num(to)},p.z)*step(p.z,${num(from)}));`,
).join("")}return v*smoothstep(3.9,4.4,p.y);}`;
/** The same in every painting of this street: what the power reached, or what its own circuit lit. */
const reaches = (shader: string) =>
  shader.replace(
    /float reached\(vec3 p\)\{return (.*?);\}/,
    (_, far) => `${ROOMS}${WINDOWS}float reached(vec3 p){return max(${far},max(room(p),home(p)));}`,
  );
const UP = new T.Vector3(0, 1, 0);
const [way, aside] = [new T.Vector3(), new T.Vector3()];
/** The street where the power is out, and the circuit that brings it back. */
export class Electric implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings = new Ring();
  readonly #stage: Stage;
  readonly #hears: Hears;
  readonly #made: T.Object3D[] = [];
  readonly #lamps: Lamps;
  readonly #strings = new Strings(OVER, WAYS);
  readonly #cafe = new Strings(CAFE);
  /** The small bulbs along the houses, a house after a house. */
  readonly #rows = new Strings(ROWS);
  readonly #moths = new Moths();
  readonly #night = new Night();
  readonly #pairs: Tubes;
  /** What goes through the air to the sign. On the wet stones it would only be scratches, so it isn't in their mirror. */
  readonly #free: Tubes;
  readonly #words = new Words();
  readonly #named = { value: 0 };
  readonly #hours = { value: 0 };
  readonly #shops = { SIGNS: { value: new T.Vector3() }, ROOMS: { value: new T.Vector3() } };
  readonly #homes = { HOMES: { value: HOMES.map(() => 0) } };
  readonly #load = newLoad();
  readonly #lines = {
    LINES: { value: Array.from({ length: STRIPES }, () => new T.Vector4()) },
    TINTS: { value: Array.from({ length: STRIPES }, () => new T.Vector3()) },
    LIT: { value: LAMPS.map(() => 0) },
  };
  /** The circuit that is on the wall: its tubes, its two wires in the stone and the channel that they lie in, and the lever of its switch. */
  #now: {
    drawn: Drawn;
    plan: Plan;
    all: Tubes;
    air: Tubes;
    stone: ReturnType<typeof channel>;
    lever: Tubes | null;
  } | null = null;
  /** What takes its place once the hand is there. */
  #then: Plan | null = null;
  readonly #swing = new T.Group();
  /** From 0, open, to 1, closed: where the lever is, and where it goes. */
  #closed = 0;
  #to = 0;
  /** How long the hand has been on it: it reaches, moves it, and lets go. Negative: it does nothing. */
  #hand = -1;
  #holds = false;
  /** How long there has been a current in the circuit, or less than nothing, and how long it has been gone. */
  #time = -1;
  #dark = 99;
  /** The current flows already while one is asked. Its light in the street waits for the answer: so long ago it came, or less than nothing. */
  #runs = false;
  #brings = false;
  #since = -1;
  /** What stays lit, whatever is on the wall, and of what the circuit lights the next one. */
  #kept: Lit = NONE;
  #goal: keyof Lit = "lamps";
  #at = 0;
  /** All that is left of these comes back, one after another, and how long it has been coming. */
  #ends: keyof Lit | null = null;
  #coming = 0;
  /** How long all of the street has been coming back, or less than nothing. */
  #whole = -1;
  #told = { own: false, done: false };

  constructor(stage: Stage, hears: Hears = {}) {
    this.#stage = stage;
    this.#hears = hears;
    const { scene, parts, tex } = stage;
    for (const { material: m } of scene.wears("street")) {
      m.defines = { STEADY: 1 };
      m.fragmentShader = m.fragmentShader.replace(
        "vec3 n=normalize",
        "t.rgb*=vec3(.63,.635,.64);vec3 n=normalize",
      );
    }
    // Every painting here is drawn with a fine pen: what is darker than what lies around it gets darker still.
    scene.sky.material.fragmentShader = evening(scene.sky.material.fragmentShader);
    if (tex.sky) tex.sky.wrapS = T.RepeatWrapping;
    // In the evening of the drawing the stone of the sills is dark grey, and in the paintings of the town it is nearly white.
    const DIM =
      "{float l=dot(t.rgb,vec3(.3,.59,.11)),grey=(1.-smoothstep(.07,.17,max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b))))*smoothstep(.36,.56,l);t.rgb*=mix(vec3(.93),vec3(.64,.66,.69),grey*(1.-solid));}";
    // The houses wear the paintings of the town, which are small for a street that one sees from so near. What smears in them is drawn.
    for (const [sheet, all] of scene.houses)
      for (const m of new Set(all.map((o) => o.material))) {
        // At the edge of a wall a dot of the screen lies partly beside it: there too it takes the painting of the wall, and not what is next to
        // that on its sheet. Otherwise every edge is a row of bright and dark dots.
        for (const k of ["vertexShader", "fragmentShader"] as const)
          m[k] = m[k].replace("varying vec2 vU;", "centroid varying vec2 vU;");
        Object.assign(m.uniforms, { ROOMS: this.#shops.ROOMS, ...this.#homes });
        m.fragmentShader = pen(reaches(m.fragmentShader)).replace(
          "vec3 n=normalize",
          `${sheet === "left" ? BRICKS : sheet === "right" ? `${BRICKS}${ACROSS}` : ""}${/^(left|right|far)$/.test(sheet) ? DIM : ""}vec3 n=normalize`,
        );
      }
    const add = (o: T.Object3D) => {
      this.#made.push(o);
      scene.scene.add(o);
    };
    const pavement = new T.Mesh(pavements(), scene.ground.material);
    pavement.frustumCulled = false;
    add(pavement);
    scene.flat.push(pavement);

    const shines = parts.find((p) => p.name === "shines");
    if (shines) {
      const m = scene.painted(tex.street, { single: false });
      Object.assign(m.uniforms, { called: this.#named, hours: this.#hours, ...this.#shops, ...this.#homes });
      // The sign is made of tubes too: without power they are grey glass.
      m.fragmentShader = reaches(m.fragmentShader)
        .replace("void main(){", `uniform float called,hours;uniform vec3 SIGNS;${AROUND}void main(){`)
        .replace(
          "vec3 n=normalize",
          "bool sign=vU.x>.155&&vU.x<.595&&vU.y<.4758&&vU.y>.2469;float named=vU.y>.3650?smoothstep(-.03,.0,called*1.03-(.595-vU.x)/.44):max(vP.x<0.?SIGNS.x:vP.z>-10.?SIGNS.y:SIGNS.z,reached(vP));if(sign){float q=max(t.r,max(t.g,t.b));t.rgb=mix(vec3(.55,.57,.66)*(q*q*1.15+.10),t.rgb*(1.+.3*q),named);}vec3 n=normalize",
        )
        .replace(
          /}$/,
          "gl_FragColor.rgb=mix(gl_FragColor.rgb,t.rgb*(sign?1.:1.06),sign?named:max(reached(vP),vP.z<-50.?smoothstep(0.,.012,hours*1.012-around(vP)):0.));}",
        );
      add(new T.Mesh(shapeOf(shines), m));
    }
    this.#lamps = new Lamps(scene, tex.street);
    add(this.#lamps.mesh);
    add(this.#lamps.halo);
    add(this.#strings.group);
    add(this.#rows.group);
    add(this.#cafe.group);
    add(this.#moths.mesh);
    add(this.#night.light);

    const { tubes: lines, free, comes } = pairs();
    this.#pairs = new Tubes(lines, comes);
    this.#free = new Tubes(free, comes);
    for (const o of [this.#pairs.group, this.#free.group, this.#swing, ...this.#words.meshes]) add(o);
    scene.flat.push(this.#free.group);
    const floor = scene.ground.material;
    Object.assign(floor.uniforms, this.#lines);
    floor.fragmentShader = floor.fragmentShader.replace(
      "uniform float wet;",
      `uniform float wet;uniform vec4 LINES[${STRIPES}];uniform vec3 TINTS[${STRIPES}];uniform float LIT[${LAMPS.length}];`,
    );
    this.glows.push(this.#lamps.halo, this.#strings.halo, this.#rows.halo, this.#cafe.halo);
    scene.power.value = 0;
    this.#set(0);
  }
  /** What the body of whoever plays does here. */
  readonly works = (o: Doer): Doing => new Carry(o, this.#load);

  get closed() {
    return this.#to === 1;
  }
  /** How much of the street is light, from 0 to 1. */
  get light() {
    return Math.min(1, this.#stage.scene.power.value / ALL);
  }
  /**
   * Another circuit is on the wall, and it is dark. `lit`: so much stays lit, and of `to` its own light is the next one.
   * With `hand` the switch in it is moved by hand, and the plan is that of the closed one.
   */
  draw(
    plan: Plan,
    {
      lit = {},
      to = "lamps",
      hand = false,
      live = false,
      runs = false,
      brings = false,
      at,
    }: {
      lit?: Partial<Lit>;
      to?: keyof Lit;
      hand?: boolean;
      live?: boolean;
      /** The current flows, and what it lights in the street still waits. */
      runs?: boolean;
      /** When its lamp shines one more moth comes to it. */
      brings?: boolean;
      /** Its wires go to this one, and not to the next. */
      at?: number;
    } = {},
  ) {
    this.#kept = { ...NONE, ...lit };
    this.#goal = to;
    this.#at = Math.min(at ?? this.#kept[to], MANY[to] - 1);
    this.#ends = null;
    this.#told = { own: live, done: false };
    this.#hand = -1;
    this.#holds = false;
    this.#then = null;
    this.#closed = this.#to = live || runs ? 1 : 0;
    this.#time = live || runs ? 99 : -1;
    this.#runs = runs;
    this.#brings = brings;
    this.#since = -1;
    this.#dark = 99;
    this.#hang(plan, hand);
  }
  #hang(plan: Plan, hand: boolean) {
    this.#take();
    const { scene } = this.#stage.scene;
    const goal =
      this.#goal === "lamps"
        ? { lamp: ORDER[this.#at] ?? 0 }
        : this.#goal === "shops"
          ? { shop: this.#at >> 1 }
          : null;
    const drawn = draws(plan, goal, hand);
    const all = new Tubes(drawn.tubes, drawn.around, drawn.rounds);
    const air = new Tubes(drawn.free, drawn.around);
    const lever = drawn.lever
      ? new Tubes(
          [
            {
              points: [
                [0, 0, 0],
                [0, drawn.lever.long, 0],
              ],
              colour: GREEN,
              at: 0,
              flow: drawn.lever.flow,
              back: drawn.lever.back,
              r: 0.042,
            },
          ],
          drawn.around,
        )
      : null;
    if (lever && drawn.lever) {
      this.#swing.position.set(...drawn.lever.at);
      this.#swing.add(lever.group);
    }
    const stone = channel(drawn.channel);
    this.#now = { drawn, plan, all, air, stone, lever };
    scene.add(all.group, air.group, stone);
    this.#stage.scene.flat.push(air.group, stone);
    this.#words.write(drawn, plan.size);
    this.#set(0);
  }
  #take() {
    const was = this.#now;
    if (!was) return;
    this.#now = null;
    const { flat } = this.#stage.scene;
    for (const o of [was.air.group, was.stone]) flat.splice(flat.indexOf(o), 1);
    was.stone.removeFromParent();
    was.stone.geometry.dispose();
    was.stone.material.dispose();
    for (const t of [was.all, was.air, was.lever]) {
      t?.group.removeFromParent();
      t?.dispose();
    }
  }
  /** The circle at the switch is there only as long as something is done with it. */
  calls(is: boolean) {
    this.rings.off = !is;
  }
  /** Somebody reads what a point at the side says: what runs stands still until then. */
  still = false;
  /** Somebody moves the switch by hand. */
  press(closed: boolean) {
    if (closed === this.closed && this.#hand < 0) return;
    this.#to = closed ? 1 : 0;
    // Its lamp is told again, also when somebody changed their mind before the lever moved.
    if (closed) this.#told.own = false;
    this.#reach();
  }
  /** Somebody changes the circuit: the hand goes to the wall, and then it is this one, and the current may go. */
  tries(plan: Plan) {
    this.#then = plan;
    this.#closed = 0;
    this.#to = 1;
    this.#reach();
  }
  /** At once it is this one, and dark: a thread has torn. */
  breaks(plan: Plan) {
    if (this.#then) return;
    this.#time = -1;
    this.#dark = 99;
    this.#hang(plan, false);
  }
  #reach() {
    this.#hand = this.#stage.calm ? 0.5 : 0;
    this.#holds = true;
  }
  /** One walks on, and the hand goes along. */
  lets() {
    this.#holds = false;
  }
  /** As it is when nothing moves. */
  put(closed: boolean) {
    this.#to = this.#closed = closed ? 1 : 0;
    this.#hand = -1;
    this.#time = closed ? 99 : -1;
    this.#dark = 99;
  }
  /** All that is left of these comes back, one after another. */
  ends(what: keyof Lit) {
    if (this.#ends) return;
    this.#ends = what;
    this.#coming = this.#stage.calm ? 1e3 : 0;
  }
  /** All of the street comes back: at once (`now`), or one after another. */
  all(now = false) {
    if (this.#whole >= 0) return;
    this.#whole = now || this.#stage.calm ? 1e3 : 0;
    if (now) this.#told = { own: true, done: true };
  }
  /** From where one sees best what the circuit on the wall has lit. */
  get sees() {
    const goal = this.#goal;
    if (goal === "shops") return this.#at < 2 ? "street" : "across";
    if (goal === "lamps" || goal === "moths") return this.#at ? "row" : "lamp";
    return goal === "rows" || goal === "homes" ? "street" : goal;
  }
  #grip(dt: number) {
    const { Right, Left } = this.#load.hands;
    Right.much = 0;
    if (this.#hand < 0) {
      Left.much = Math.max(0, Left.much - dt * 4);
      if (!Left.much) this.#load.eyes = null;
      return;
    }
    this.#hand += dt;
    const t = this.#hand;
    const lever = this.#now?.drawn.lever;
    // Near the free end of the lever, and it goes along with it. With no lever it goes to the wall before whoever plays.
    if (lever) this.#swing.localToWorld(Left.at.set(0.02, lever.long * 0.8, 0));
    else Left.at.copy(this.#before);
    Left.along = [0.1, 0.72, 0.68];
    Left.palm = [-0.2, -0.3, 0.9];
    Left.round = 0.045;
    Left.much = ease(t / 0.45);
    this.#load.eyes = Left.at;
    this.#load.twist = 10 * Left.much;
    const k = ease((t - 0.5) / 0.28);
    const before = this.#closed;
    this.#closed = this.#to ? Math.max(this.#closed, k) : Math.min(this.#closed, 1 - k);
    if (this.#to && before < 1 && this.#closed >= 1) this.#touch(true);
    if (!this.#to && before >= 1 && this.#closed < 1) this.#touch(false);
    // It stays on the switch that it closed until one walks on.
    if (t > 1.05 && !(this.#to && this.#holds && lever)) this.#hand = -1;
  }
  /** Where the hand goes when there is no switch: a little before the wall. */
  readonly #before = new T.Vector3(WALL.x + 0.1, 1.35, 0);
  /** Where whoever plays stands along the street. */
  at(z: number) {
    this.#before.z = z - 0.15;
  }
  #touch(closed: boolean) {
    // The clock first: what hangs there already counts by it.
    if (this.#runs) this.#since = 0;
    else this.#time = closed ? 0 : -1;
    if (this.#then && closed) {
      const plan = this.#then;
      this.#then = null;
      this.#told.own = false;
      this.#hang(plan, false);
    }
    if (!closed) this.#dark = 0;
    this.#hears.onTouch?.(closed);
  }
  /** What is lit now. */
  #lit() {
    const calm = this.#stage.calm ? 1e3 : 1;
    const gone = Math.max(0, 1 - this.#dark / ENDS);
    const loop = this.#time >= 0 ? this.#time * calm : gone > 0.5 ? 9 : -1;
    const bulb = this.#now?.plan.parts.find((p) => p.sign === "lamp" && p.on);
    const flows = !!bulb;
    const shone = this.#now?.drawn.post || this.#goal === "shops" ? SHINES : 0.1;
    const own = flows ? (this.#time >= 0 ? glows(this.#time * calm - shone) : gone * gone) : 0;
    /** What the circuit lights in the street. */
    const mine = this.#runs ? glows(this.#since * calm) : own * Math.min(1, bulb?.much ?? 1);
    const t = this.#whole;
    /** The same for what one sees in the posts: each opens from its foot up, and only then its lamp shines. */
    const opens = (i: number) => {
      const next = i - this.#kept.lamps;
      const since = Math.max(
        next < 0 ? 99 : -1,
        this.#ends === "lamps" ? this.#coming - (next + 1) * AFTER.next : -1,
        t < 0 ? -1 : t - AFTER.lamps - next * AFTER.next,
      );
      const is = i === this.#at && this.#goal === "lamps" && flows && !!this.#now?.drawn.post;
      return Math.max(
        ease(since / CLIMBS),
        is ? (this.#time >= 0 ? ease((this.#time * calm) / CLIMBS) : gone) : 0,
      );
    };
    /** How much one of these is lit: what was lit before, what this circuit lights, and what comes by itself. */
    const much = (what: keyof Lit, i: number) => {
      const next = i - this.#kept[what];
      // Before a lamp shines one sees in its post how the current comes.
      const waits = what === "lamps" ? SHINES : 0;
      return Math.max(
        next < 0 ? 1 : i === this.#at && what === this.#goal ? mine : 0,
        this.#ends === what ? glows(this.#coming - (next + 1) * AFTER.next - waits) : 0,
        t < 0 ? 0 : glows(t - AFTER[what] - next * AFTER.next - waits),
      );
    };
    /** The same for what shines a step more with every circuit. */
    const part = (what: keyof Lit) =>
      Array.from({ length: MANY[what] }, (_, i) => much(what, i)).reduce((a, b) => a + b, 0) / MANY[what];
    const bridge = part("bridge");
    // The houses one by one, and then faster, to the towers far behind them.
    const goes = Math.max(0, t - AFTER.houses) * AFTER.goes;
    return {
      loop,
      pairs: Math.max(t < 0 ? -1 : t - AFTER.line, bridge > 0 ? bridge * STEPS * 0.3 : -1),
      own,
      mine,
      lamps: LAMPS.map((_, k) => much("lamps", ORDER.indexOf(k))),
      posts: LAMPS.map((_, k) => opens(ORDER.indexOf(k))),
      shops: Array.from({ length: MANY.shops }, (_, i) => much("shops", i)),
      rows: ROWS.map((_, i) => much("rows", i)),
      homes: HOMES.map((_, i) => much("homes", i)),
      // They come from the dark, one by one, once there is light.
      moths: Math.min(
        MOTHS,
        this.#kept.moths +
          (this.#brings && flows && this.#time >= 0 ? ease((this.#time * calm - SHINES - 0.2) / 2.2) : 0) +
          (this.#ends === "moths" ? this.#coming * 1.6 : 0),
      ),
      power: t < 0 ? 0 : Math.min(ALL, goes + goes ** 2 / 110),
      strings: Array.from({ length: MANY.strings }, (_, i) => much("strings", i)),
      cafe: [part("cafe")],
      clock: [part("clock")],
      bridge: [bridge],
    };
  }
  #set(dt: number, high = 1) {
    const now = this.#lit();
    const { scene } = this.#stage;
    const runs = dt * RUNS;
    const way2 = this.#now?.plan.back ? -1 : 1;
    const is = this.#now;
    if (is) {
      const on = this.#time >= 0 ? runs * way2 : 0;
      is.all.step(now.loop, on);
      is.air.step(now.loop, on);
      is.lever?.step(now.loop, on);
      if (is.drawn.lever) {
        // Open, it stands away from the wall, and a little to the side.
        const { dir, side } = is.drawn.lever;
        const a = OPEN * (1 - this.#closed);
        way
          .set(...dir)
          .multiplyScalar(Math.cos(a))
          .addScaledVector(aside.set(0.75, side[1] * 0.66, side[2] * 0.66), Math.sin(a));
        this.#swing.quaternion.setFromUnitVectors(UP, way.normalize());
        this.#swing.updateMatrixWorld();
      }
    }
    this.#pairs.step(now.pairs, now.pairs > 0 ? runs : 0);
    this.#free.step(now.pairs, now.pairs > 0 ? runs : 0);
    this.#words.light(now.own > 0.3);
    this.#named.value = now.bridge[0] ?? 0;
    this.#hours.value = now.clock[0] ?? 0;
    this.#lamps.set(now.lamps, high);
    this.#lamps.inside(
      now.posts,
      this.still ? 0 : runs * (is?.drawn.post?.pace ?? 1),
      is?.drawn.post && {
        ...is.drawn.post,
        ...is.air.lights,
        run: is.air.lights.run * is.drawn.post.pace,
      },
    );
    for (const i of [0, 1, 2]) {
      this.#shops.SIGNS.value.setComponent(i, now.shops[2 * i] ?? 0);
      this.#shops.ROOMS.value.setComponent(i, now.shops[2 * i + 1] ?? 0);
    }
    this.#lines.LIT.value = now.lamps;
    this.#strings.set(now.strings, high);
    this.#cafe.set(now.cafe, high);
    this.#rows.set(now.rows, high);
    this.#moths.set(now.moths, now.lamps[ORDER[0] ?? 0] ?? 0, this.#stage.calm || this.still ? 0 : dt, high);
    this.#homes.HOMES.value = now.homes;
    scene.power.value = now.power;
    this.#night.step(this.#stage.calm ? 0 : dt, 1 - ease(now.power / 30), high);
    const lit = [1.9, 1.0, 0.38] as const;
    for (let i = 0; i < 5; i++) {
      const k = now.lamps[i] ?? 0;
      scene.lamp(i, lit[0] * k, lit[1] * k, lit[2] * k);
    }
    const on = is?.drawn.tubes.some((t) => t.flow !== undefined && t.at < 1) ? ease(now.loop / 0.2) : 0;
    const c = Math.max(on, ease(now.pairs / 0.2));
    scene.lamp(5, 0.01 * c, 0.15 * c, 0.2 * c);
    this.#throw(on, ease(now.pairs / 0.2));
    // What only fades out doesn't light up.
    if (!this.#told.own && (this.#runs ? this.#since : this.#time) >= 0 && now.mine > 0) {
      this.#told.own = true;
      this.#hears.onLamp?.();
    }
    const came =
      this.#ends && (this.#ends === "moths" ? now.moths >= MOTHS : now[this.#ends].every((v) => v >= 1));
    if (!this.#told.done && (came || now.power >= ALL)) {
      this.#told.done = true;
      this.#hears.onDone?.();
    }
  }
  /** The colour that the tubes throw on the wet stones: those of this very circuit, and those of the houses. */
  #throw(loop: number, houses: number) {
    const { LINES, TINTS } = this.#lines;
    const own = (this.#now?.drawn.stripes ?? []).slice(0, STRIPES - HOUSES.length);
    for (let i = 0; i < STRIPES; i++) {
      const [line, tint] = [LINES.value[i] as T.Vector4, TINTS.value[i] as T.Vector3];
      const house = HOUSES[i - (STRIPES - HOUSES.length)];
      const one = own[i];
      if (house) {
        line.set(house[0], house[1], house[2], house[3]);
        tint.set(house[4], house[5], house[6]).multiplyScalar(houses);
      } else if (one) {
        line.set(one.x, one.z, one.lo, one.hi);
        tint.set(...(THROWS[one.colour] ?? [0, 0, 0])).multiplyScalar(one.on ? loop * one.much : 0);
      } else tint.set(0, 0, 0);
    }
  }
  step(
    dt: number,
    _eye: T.Vector3,
    _camera: T.PerspectiveCamera,
    [, high, pixels]: readonly [number, number, number],
  ) {
    if (this.still) return this.#set(0, high * pixels);
    if (this.#time >= 0) this.#time += dt;
    if (this.#since >= 0) this.#since += dt;
    if (this.#whole >= 0) this.#whole += dt;
    if (this.#ends) this.#coming += dt;
    this.#dark += dt;
    this.#grip(dt);
    this.#set(dt, high * pixels);
  }
  dispose() {
    for (const o of this.#made) o.removeFromParent();
    this.#lamps.dispose();
    this.#strings.dispose();
    this.#rows.dispose();
    this.#cafe.dispose();
    this.#moths.dispose();
    this.#night.dispose();
    this.#take();
    this.#words.dispose();
    for (const t of [this.#pairs, this.#free]) t.dispose();
    for (const o of this.#made)
      if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh)) {
        o.geometry.dispose();
        if (o.material !== this.#stage.scene.ground.material) o.material.dispose();
      }
    this.rings.dispose();
  }
}
