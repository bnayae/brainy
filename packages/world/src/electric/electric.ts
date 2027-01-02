import * as T from "three";
import { Carry, newLoad } from "../characters/carry";
import type { Doer, Doing } from "../characters/strike";
import { Circles, RADIUS } from "../street/circles";
import type { Part } from "../town/data";
import type { Live, Rings, Stage } from "../town/live";
import { Lamps } from "./lamps";
import { Night } from "./night";
import { evening, pen } from "./pen";
import { spots } from "./place";
import { Strings } from "./strings";
import { type Round, type Tube, Tubes } from "./tubes";
import { BRIDGE, CIRCUIT as C, HALF, KERB, LAMPS, mid, onBridge, RISE, WALL } from "./way";

const CYAN = "#3fd6f2";
const PINK = "#ff4f93";
const GOLD = "#ffb52e";
const GREEN = "#62e84f";

/** How fast the small lights run along a loop, in metres a second. They only show which way the current goes. */
const RUNS = 1.5;
/** And how quickly all of it is gone when the circuit opens, in seconds. */
const ENDS = 0.5;
/**
 * The seconds after the switch has closed. The whole loop is alive at once, and only then its lamp shines. One looks at it for a
 * while, and then the other circuits are switched on one after another: the line to the sign, the sign, the first street lamp and
 * the next ones, and the houses, from one to the next in metres a second. The clock is far, so it is last.
 */
const AFTER = { lamp: 0.32, looks: 2, line: 2.3, sign: 2.75, lamps: 2.9, next: 0.42, houses: 4.9, goes: 15 };
/** As far as the light has to come to be everywhere, in metres. */
const ALL = 95;
/** How far the lever of the switch stands out while it is open. */
const OPEN = 0.72;

const wire = (points: readonly (readonly [y: number, z: number])[]) =>
  points.map(([y, z]) => [C.x, y, z] as const);
const long = (points: readonly (readonly number[])[]) =>
  points.slice(1).reduce((s, p, i) => s + Math.hypot(...p.map((v, k) => v - (points[i]?.[k] ?? 0))), 0);

/** The circuit, in the order in which the current goes around: from the long line of the battery, and back to the short one. */
function circuit(): { tubes: Tube[]; rounds: Round[]; lever: number; around: number } {
  const { battery: b, lamp, switch: s, low, high } = C;
  const first = wire([
    [b.y + b.gap, b.z],
    [high, b.z],
    [high, lamp.z + lamp.r],
  ]);
  const second = wire([
    [high, lamp.z - lamp.r],
    [high, s.z],
    [s.high, s.z],
  ]);
  const third = wire([
    [s.low, s.z],
    [low, s.z],
    [low, b.z],
    [b.y - b.gap, b.z],
  ]);
  const at = long(first);
  const after = at + 2 * lamp.r;
  const lever = after + long(second);
  const back = lever + s.high - s.low;
  const ring = Array.from({ length: 25 }, (_, i) => {
    const t = (i / 24) * 2 * Math.PI;
    return [high + lamp.r * Math.sin(t), lamp.z + lamp.r * Math.cos(t)] as const;
  });
  const d = lamp.r * 0.7;
  const dot = (y: number) =>
    Array.from({ length: 11 }, (_, i) => {
      const t = (i / 10) * 2 * Math.PI;
      return [y + 0.05 * Math.sin(t), s.z + 0.05 * Math.cos(t)] as const;
    });
  const shines = AFTER.lamp;
  return {
    tubes: [
      {
        points: wire([
          [b.y + b.gap, b.z + 0.36],
          [b.y + b.gap, b.z - 0.36],
        ]),
        colour: PINK,
        at: 0,
        r: 0.04,
        halo: 0.7,
      },
      {
        points: wire([
          [b.y - b.gap, b.z + 0.19],
          [b.y - b.gap, b.z - 0.19],
        ]),
        colour: PINK,
        at: 0,
        r: 0.055,
        halo: 0.7,
      },
      { points: first, colour: CYAN, at: 0, flow: 0 },
      { points: wire(ring), colour: GOLD, at: shines, halo: 0 },
      {
        points: wire([
          [high - d, lamp.z - d],
          [high + d, lamp.z + d],
        ]),
        colour: GOLD,
        at: shines,
        r: 0.032,
        halo: 0.2,
      },
      {
        points: wire([
          [high - d, lamp.z + d],
          [high + d, lamp.z - d],
        ]),
        colour: GOLD,
        at: shines,
        r: 0.032,
        halo: 0.2,
      },
      { points: second, colour: CYAN, at: 0, flow: after },
      { points: wire(dot(s.high)), colour: GREEN, at: 0, r: 0.028, halo: 0 },
      { points: wire(dot(s.low)), colour: GREEN, at: 0, r: 0.028, halo: 0 },
      { points: third, colour: CYAN, at: 0, flow: back },
    ],
    rounds: [
      { at: [C.x, high, lamp.z], r: lamp.r, colour: GOLD, when: shines, halo: 0.75 },
      { at: [C.x, s.high, s.z], r: 0.04, colour: GREEN, when: 0, halo: 0.6 },
      { at: [C.x, s.low, s.z], r: 0.04, colour: GREEN, when: 0, halo: 0.6 },
    ],
    lever,
    around: back + long(third),
  };
}
/** From the meters along the houses to the sign on the bridge: one line goes there, and one comes back. */
function pairs(): { tubes: Tube[]; comes: number } {
  const x = WALL.x + 0.07;
  const r = HALF + 1.3 - 0.06;
  const all = [0, 0.15].flatMap((o, k): Tube[] => {
    const left = [
      [x, 1.95, -3.48 - o],
      [x, 4.95 + o, -3.48 - o],
      [x - 0.01, 4.95 + o, WALL.to + 0.05],
      [mid(-9) - HALF + 0.02, 5.1 + o, -9.2],
      [mid(-15.5) - HALF - 0.1, 5.3 + o, -15.5],
      onBridge(-5.2, 7.55 + o, BRIDGE.deep + 0.08),
      onBridge(-2.3, BRIDGE.sign - 0.08 + o, BRIDGE.deep + 0.12),
    ] as const;
    const right = [
      [r, 1.95, -9.2 - o],
      [r, 5.15 + o, -9.2 - o],
      [mid(-15) + HALF - 0.1, 5.3 + o, -15],
      onBridge(5.4, 7.55 + o, BRIDGE.deep + 0.08),
      onBridge(2.3, BRIDGE.sign - 0.08 + o, BRIDGE.deep + 0.12),
    ] as const;
    const one = { colour: k ? PINK : CYAN, at: 0, flow: 0, back: !!k, r: 0.032, halo: 0.55 };
    return [
      { ...one, points: left },
      { ...one, points: right },
    ];
  });
  return { tubes: all, comes: long(all[0]?.points ?? []) };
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

/** What the street tells whoever plays there. */
export interface Hears {
  /** The switch touches, or lets go. */
  onTouch?(closed: boolean): void;
  /** One has seen the loop alive, and the light goes out into the street. */
  onLight?(): void;
  /** One more lamp of the street lights up: which one. */
  onLamp?(i: number): void;
  /** All of it is light, to the clock. */
  onDone?(): void;
}

/** Bricks on the plaster of the house across the street, between its stone sills, each with its own tone and a line of ink. */
const BRICKS = `if(vP.x>6.5&&vP.z>-9.&&vP.y>.5){float warm=smoothstep(.10,.24,t.r-t.b),l=dot(t.rgb,vec3(.3,.59,.11));vec2 b=vec2(vP.z/.30,vP.y/.105);
b.x+=.5*mod(floor(b.y),2.);vec2 id=floor(b),in2=fract(b),far=fwidth(b);vec2 gap=min(in2,1.-in2)*vec2(.30,.105);float seen=1.-smoothstep(.25,.7,max(far.x,far.y));
float one=hash(id+.5),line=min(smoothstep(.002,.008+far.x*.15,gap.x),smoothstep(.002,.008+far.y*.055,gap.y));
float wall=step(5.05,vP.y)*(1.-warm)*smoothstep(.34,.44,l)*smoothstep(.86,.78,l);
vec3 brick=mix(vec3(.50,.31,.27),vec3(.63,.41,.34),one)*(.80+.34*hash(id+4.))*(.35+.95*l);brick=mix(brick*.42,brick,line);
t.rgb=mix(t.rgb*mix(vec3(.70,.61,.59),vec3(1.),warm),mix(vec3(.55,.35,.29)*(.35+.85*l),brick,seen),wall);solid=wall;}`;
/** Behind these windows of the brick house somebody is at home: how far along the street, how high, and how bright. */
const AT_HOME = [
  [-4.7, 15.9, 1],
  [-4.7, 12.9, 0.9],
  [-1.6, 9.8, 1],
  [-1.6, 15.7, 0.5],
] as const;
/** The dark panes there are painted as lit ones, with a curtain. Without power they are dark like all the others (town/light.ts). */
const HOMES = `if(vP.x<-6.6&&vP.x>-7.7&&vP.z>-6.4){float home=0.;vec2 w=vec2(vP.z,vP.y);${AT_HOME.map(
  ([z, y, much]) =>
    `if(abs(w.x-(${z.toFixed(1)}))<1.3&&abs(w.y-${y.toFixed(1)})<1.35)home=${much.toFixed(1)};`,
).join("")}float pane=smoothstep(0.,.05,t.b-t.r)*smoothstep(.13,.21,t.b)*smoothstep(.46,.38,t.b)*home;
float fold=.86+.14*sin(w.x*16.+sin(w.y*2.)*.6);t.rgb=mix(t.rgb,vec3(1.,.78,.42)*(.50+1.1*t.b)*fold,pane);}`;

/** The street where the power is out, and the circuit that brings it back. */
export class Electric implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings = new Ring();
  readonly #stage: Stage;
  readonly #hears: Hears;
  readonly #made: T.Object3D[] = [];
  readonly #lamps: Lamps;
  readonly #strings = new Strings();
  readonly #night = new Night();
  readonly #circuit: Tubes;
  readonly #pairs: Tubes;
  readonly #lever: Tubes;
  readonly #swing = new T.Group();
  readonly #named = { value: 0 };
  readonly #load = newLoad();
  /** From 0, open, to 1, closed: where the lever is, and where it goes. */
  #closed = 0;
  #to = 0;
  /** How long the hand has been on it: it reaches, moves the lever, and lets go. Negative: it does nothing. */
  #hand = -1;
  #holds = false;
  /** How long the circuit has been closed, and how long it has been open again. */
  #time = -1;
  #dark = 99;
  /** What was lit when it opened. */
  #was = { loop: 0, pairs: 0, lamps: LAMPS.map(() => 0), power: 0, strings: 0 };
  #told = { light: false, lamps: 0, done: false };

  constructor(stage: Stage, hears: Hears = {}) {
    this.#stage = stage;
    this.#hears = hears;
    const { scene, parts, tex, calm } = stage;
    for (const { material: m } of scene.wears("street")) {
      m.defines = { STEADY: 1 };
      m.fragmentShader = m.fragmentShader.replace(
        "vec3 n=normalize",
        "t.rgb*=vec3(.80,.755,.72);vec3 n=normalize",
      );
    }
    // Every painting here is drawn with a fine pen: what is darker than what lies around it gets darker still.
    scene.sky.material.fragmentShader = evening(scene.sky.material.fragmentShader);
    // The pale house across the street is of brick, as in the drawing, so that the lamps are what one sees. Its windows stay.
    const walls = new Set([...scene.houses.values()].flat().map((o) => o.material));
    for (const m of walls)
      m.fragmentShader = pen(m.fragmentShader).replace(
        "vec3 n=normalize",
        `${BRICKS}${HOMES}vec3 n=normalize`,
      );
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
      m.uniforms.called = this.#named;
      // The sign is made of tubes too: without power they are grey glass.
      m.fragmentShader = m.fragmentShader
        .replace("void main(){", "uniform float called;void main(){")
        .replace(
          "vec3 n=normalize",
          "bool sign=vU.x>.155&&vU.x<.595&&vU.y<.33;float named=vU.y>.17?called:reached(vP);if(sign){float q=max(t.r,max(t.g,t.b));t.rgb=mix(vec3(.55,.57,.66)*(q*q*1.15+.10),t.rgb*(1.+.3*q),named);}vec3 n=normalize",
        )
        .replace(
          /}$/,
          "gl_FragColor.rgb=mix(gl_FragColor.rgb,t.rgb*(sign?1.:1.06),sign?named:reached(vP));}",
        );
      add(new T.Mesh(shapeOf(shines), m));
    }
    this.#lamps = new Lamps(scene, tex.street);
    add(this.#lamps.mesh);
    add(this.#lamps.halo);
    add(this.#strings.group);
    add(this.#night.light);

    const { tubes, rounds, lever, around } = circuit();
    const { tubes: lines, comes } = pairs();
    this.#circuit = new Tubes(tubes, calm, around, rounds);
    this.#pairs = new Tubes(lines, calm, comes);
    const { switch: s } = C;
    this.#lever = new Tubes(
      [
        {
          points: [
            [0, 0, 0],
            [0, s.high - s.low + 0.04, 0],
          ],
          colour: GREEN,
          at: 0,
          flow: lever,
          r: 0.042,
        },
      ],
      calm,
      around,
    );
    this.#swing.position.set(C.x + 0.03, s.low, s.z);
    this.#swing.add(this.#lever.group);
    for (const o of [this.#circuit.group, this.#pairs.group, this.#swing]) add(o);
    this.glows.push(this.#lamps.halo, this.#strings.halo);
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
  /** Somebody moves the switch by hand. */
  press(closed: boolean) {
    if (closed === this.closed && this.#hand < 0) return;
    this.#to = closed ? 1 : 0;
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
    this.#told = { light: closed, lamps: closed ? LAMPS.length : 0, done: closed };
    this.#was = { loop: 0, pairs: 0, lamps: LAMPS.map(() => 0), power: 0, strings: 0 };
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
    const { switch: s } = C;
    // Near the free end of the lever, and it goes along with it.
    const a = this.#swing.rotation.z;
    const far = (s.high - s.low) * 0.8;
    Left.at.set(this.#swing.position.x - Math.sin(a) * far + 0.02, s.low + Math.cos(a) * far, s.z - 0.02);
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
    if (t > 1.05 && !(this.#to && this.#holds)) this.#hand = -1;
  }
  #touch(closed: boolean) {
    if (closed) {
      this.#time = 0;
      this.#dark = 99;
      this.#told = { light: false, lamps: 0, done: false };
    } else {
      this.#was = this.#now();
      this.#time = -1;
      this.#dark = 0;
    }
    this.#hears.onTouch?.(closed);
  }
  /** What is lit now. */
  #now() {
    if (this.#time < 0) {
      const k = Math.max(0, 1 - this.#dark / ENDS);
      const w = this.#was;
      return {
        loop: k > 0.5 ? w.loop : -1,
        pairs: k > 0.5 ? w.pairs : -1,
        lamps: w.lamps.map((v) => v * k * k),
        power: w.power * k * k,
        strings: w.strings * k,
      };
    }
    const t = this.#time * (this.#stage.calm ? 1e3 : 1);
    return {
      loop: t,
      pairs: t - AFTER.line,
      lamps: LAMPS.map((_, i) => glows(t - AFTER.lamps - i * AFTER.next)),
      power: Math.min(ALL, Math.max(0, t - AFTER.houses) * AFTER.goes),
      strings: ease((t - AFTER.sign - 0.3) / 0.5),
    };
  }
  #set(dt: number, high = 1) {
    const now = this.#now();
    const { scene } = this.#stage;
    const runs = this.#time >= 0 ? dt * RUNS : 0;
    this.#circuit.step(now.loop, runs);
    this.#pairs.step(now.pairs, runs * 1.6);
    this.#lever.step(now.loop, runs);
    this.#swing.rotation.z = -OPEN * (1 - this.#closed);
    this.#named.value = ease((now.pairs + AFTER.line - AFTER.sign) / 0.3);
    this.#lamps.set(now.lamps, high);
    this.#strings.set(now.strings);
    scene.power.value = now.power;
    this.#night.step(this.#stage.calm ? 0 : dt, 1 - ease(now.power / 30), high);
    const lit = [1.9, 1.0, 0.38] as const;
    for (let i = 0; i < 5; i++) {
      const k = now.lamps[i] ?? 0;
      scene.lamp(i, lit[0] * k, lit[1] * k, lit[2] * k);
    }
    const c = ease(now.loop / 0.2);
    scene.lamp(5, 0.03 * c, 0.15 * c, 0.19 * c);
    if (this.#time < 0) return;
    if (!this.#told.light && now.loop > AFTER.looks) {
      this.#told.light = true;
      this.#hears.onLight?.();
    }
    const many = now.lamps.filter((v) => v > 0).length;
    for (; this.#told.lamps < many; this.#told.lamps++) this.#hears.onLamp?.(this.#told.lamps);
    if (!this.#told.done && now.power >= ALL) {
      this.#told.done = true;
      this.#hears.onDone?.();
    }
  }
  step(
    dt: number,
    _eye: T.Vector3,
    _camera: T.PerspectiveCamera,
    [, high, pixels]: readonly [number, number, number],
  ) {
    if (this.#time >= 0) this.#time += dt;
    this.#dark += dt;
    this.#grip(dt);
    this.#set(dt, high * pixels);
  }
  dispose() {
    for (const o of this.#made) o.removeFromParent();
    this.#lamps.dispose();
    this.#strings.dispose();
    this.#night.dispose();
    for (const t of [this.#circuit, this.#pairs, this.#lever]) t.dispose();
    for (const o of this.#made)
      if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh)) {
        o.geometry.dispose();
        if (o.material !== this.#stage.scene.ground.material) o.material.dispose();
      }
    this.rings.dispose();
  }
}
