import * as T from "three";
import type { Boat, SailName } from "./boat";
import { clamp, mix, soft } from "./paint";

/** What a sail does to the wind that meets it, in parts of the wind: it goes back by `on`, and less to the far side by `aside`. */
export interface Turned {
  on: number;
  aside: number;
}
/** How the wind goes at the boat now. Angles are in radians. */
export interface Blows {
  /** From where it blows: 0 is from ahead, and it grows to the left. */
  from: number;
  /** Where the bow looks, in the same way. */
  turn: number;
  /** To which side the wind goes, as one sits in the boat: 1 is right. */
  lee: number;
  jib: Turned;
  main: Turned;
  /** How much the boat is pushed on, from 0 to 1. */
  push: number;
}
export interface Flat {
  x: number;
  z: number;
}
/** A sail from above, from the edge that meets the wind to the one behind, and how the wind leaves it. */
export interface Sheet {
  line: readonly Flat[];
  out: Flat;
  /** From 0 to 1: how much it turns. */
  turns: number;
}
/** One thread of the wind: places that are equally far from each other in time, and how much of it was turned at each. */
export interface Thread {
  at: Float32Array;
  turned: Float32Array;
  /** It met a sail. */
  met: boolean;
}

/** So fast the wind is drawn, in metres a second. */
export const PACE = 4.2;
/** Every thread begins and ends so far from the boat. */
const FAR = 6.2;
const STEPS = 84;
/** So much time is between two of its places, when the wind goes one metre in each. */
const STEP = (FAR * 2.1) / STEPS;
/** It goes along the cloth so near. */
const NEAR = 0.07;

const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
/** Where a step meets a sail: in which part of it, how far along that, and from which side. */
function meets(line: readonly Flat[], x: number, z: number, dx: number, dz: number) {
  let first: { i: number; t: number; side: 1 | -1 } | null = null;
  let best = 1;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]] as [Flat, Flat];
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const d = cross(dx, dz, ex, ez);
    if (Math.abs(d) < 1e-9) continue;
    const k = cross(a.x - x, a.z - z, ex, ez) / d;
    const t = cross(a.x - x, a.z - z, dx, dz) / d;
    if (k < 0 || k > best || t < -1e-6 || t > 1 + 1e-6) continue;
    best = k;
    first = { i, t, side: cross(ex, ez, x - a.x, z - a.z) > 0 ? 1 : -1 };
  }
  return first;
}

/**
 * Follows the wind that begins at one place, past the sails. What misses them goes on straight. What meets one goes along its
 * cloth, and leaves it as the sail has turned it: to its edge behind, and when it comes nearly straight on, some of it goes
 * round the one in front. It never goes through.
 */
export function thread(start: Flat, way: Flat, sheets: readonly Sheet[], into?: Thread): Thread {
  const to = into ?? { at: new Float32Array(STEPS * 2), turned: new Float32Array(STEPS), met: false };
  to.met = false;
  let [x, z] = [start.x, start.z];
  let [vx, vz] = [way.x, way.z];
  let goal = way;
  let turned = 0;
  let wants = 0;
  /** The cloth that it goes along, the part of it, and how far it is in there. */
  let on: { s: Sheet; i: number; t: number; side: 1 | -1; go: 1 | -1 } | null = null;
  for (let n = 0; n < STEPS; n++) {
    to.at[n * 2] = x;
    to.at[n * 2 + 1] = z;
    to.turned[n] = turned;
    turned += (wants - turned) * 0.34;
    let left = STEP;
    if (!on) {
      const k = 1 - Math.exp(-STEP * 2.6);
      vx += (goal.x - vx) * k;
      vz += (goal.z - vz) * k;
      // Two that are close to each other: whoever leaves one may meet the next.
      for (const s of sheets) {
        const hit = meets(s.line, x, z, vx * (STEP + NEAR), vz * (STEP + NEAR));
        if (!hit) continue;
        const [a, b] = [s.line[0], s.line.at(-1)] as [Flat, Flat];
        const along = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        // How much it comes along the sail, and not straight on.
        const c = ((b.x - a.x) * vx + (b.z - a.z) * vz) / along / (Math.hypot(vx, vz) || 1);
        const part = (hit.i + hit.t) / (s.line.length - 1);
        on = { s, ...hit, go: part < 0.5 - 0.5 * clamp(c / 0.42, -1, 1) ? -1 : 1 };
        break;
      }
      if (!on) {
        x += vx * STEP;
        z += vz * STEP;
        continue;
      }
      to.met = true;
      wants = Math.max(wants, on.s.turns);
      goal = mixed(way, on.s.out, on.s.turns > 0.02 ? 1 : 0);
    }
    // Along the cloth, as fast as it came and will go.
    const { s, side, go } = on;
    const pace = 0.5 * (Math.hypot(vx, vz) + Math.hypot(goal.x, goal.z));
    vx += (goal.x - vx) * 0.12;
    vz += (goal.z - vz) * 0.12;
    while (on && left > 1e-6) {
      const [a, b] = [s.line[on.i], s.line[on.i + 1]] as [Flat, Flat];
      const [ex, ez] = [b.x - a.x, b.z - a.z];
      const long = Math.hypot(ex, ez) || 1e-6;
      const rest = (go > 0 ? 1 - on.t : on.t) * long;
      const can = Math.min(rest, pace * left);
      on.t += (go * can) / long;
      left -= can / Math.max(pace, 1e-3);
      const [nx, nz] = [(-ez / long) * side * NEAR, (ex / long) * side * NEAR];
      const over = rest - can < 1e-6;
      const last = over && (go > 0 ? on.i === s.line.length - 2 : on.i === 0);
      x = a.x + ex * on.t + nx;
      z = a.z + ez * on.t + nz;
      if (last) {
        // A little further than the edge, so that it goes round it and not through.
        x += ((go * ex) / long) * 0.12;
        z += ((go * ez) / long) * 0.12;
        [vx, vz] = [((go * ex) / long) * pace, ((go * ez) / long) * pace];
        on = null;
      } else if (over) {
        on.i += go;
        on.t = go > 0 ? 0 : 1;
      }
    }
  }
  smooth(to.at);
  return to;
}
const mixed = (a: Flat, b: Flat, k: number) => ({ x: mix(a.x, b.x, k), z: mix(a.z, b.z, k) });
/** Air has no corners. */
function smooth(at: Float32Array) {
  for (let pass = 0; pass < 2; pass++) {
    let [px, pz] = [at[0] as number, at[1] as number];
    for (let i = 2; i < at.length - 2; i += 2) {
      const [x, z] = [at[i] as number, at[i + 1] as number];
      at[i] = (px + 2 * x + (at[i + 2] as number)) / 4;
      at[i + 1] = (pz + 2 * z + (at[i + 3] as number)) / 4;
      [px, pz] = [x, z];
    }
  }
}

/** The wind that a sail has turned: what it was, less what it gave to the boat. */
export function leaves({ on, aside }: Turned, { from, turn, lee }: Pick<Blows, "from" | "turn" | "lee">): Flat {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  // Ahead is (-s, -c), and to the right is (c, -s).
  return { x: Math.sin(from) + on * s - lee * aside * c, z: Math.cos(from) + on * c + lee * aside * s };
}

/** How many threads there are at each of the two heights. */
const EACH = 13;
/** How far all of them reach to both sides of the sails. */
const WIDE = 2.9;
const ALL = EACH * 2;
/** So many pieces of each thread are seen at once, one after the other. */
const PIECES = 2;
/** Places along what is seen of one, its head included. */
const LONG = 22;
/** And one more: the push. */
const DRAWN = ALL * PIECES + 1;

/** The wind right at the boat: it is turned by the sails, and what it gives to the boat is an arrow that grows with it. */
export class Flow {
  readonly mesh: T.Mesh;
  /** How much of it is seen, from 0 to 1. */
  readonly much = { value: 1 };
  /** And how much of the arrow. */
  arrow = 1;
  readonly #boat: Boat;
  readonly #cuts: Record<SailName, T.Vector3[]>[] = [
    { jib: [], main: [] },
    { jib: [], main: [] },
  ];
  /** Around the boat, so that it goes with it. */
  readonly #threads: (Thread & { high: number; seen: number })[] = [];
  readonly #pos: T.BufferAttribute;
  readonly #look: T.BufferAttribute;
  #next = 0;
  #time = 0;
  #gone = 0;
  #push = 0;

  constructor(boat: Boat) {
    this.#boat = boat;
    const g = new T.BufferGeometry();
    this.#pos = new T.BufferAttribute(new Float32Array(DRAWN * LONG * 6), 3);
    // How much of it is seen, and how much it is gold, or blue.
    this.#look = new T.BufferAttribute(new Float32Array(DRAWN * LONG * 4), 2);
    for (const a of [this.#pos, this.#look]) a.setUsage(T.DynamicDrawUsage);
    const index: number[] = [];
    for (let k = 0; k < DRAWN; k++)
      for (let i = 0; i + 1 < LONG; i++)
        index.push(...[0, 1, 2, 1, 3, 2].map((j) => (k * LONG + i) * 2 + j));
    g.setAttribute("position", this.#pos);
    g.setAttribute("look", this.#look);
    g.setIndex(index);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { much: this.much },
        vertexShader:
          "attribute vec2 look;varying vec2 vL;void main(){vL=look;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform float much;varying vec2 vL;void main(){vec3 c=mix(vec3(.93,.97,1.),vec3(1.,.80,.30),clamp(vL.y,0.,1.));if(vL.y<0.)c=vec3(.56,.86,1.);gl_FragColor=vec4(c,vL.x*much);}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }

  /** At once, such as after the boat was put somewhere else. */
  now(b: Blows) {
    this.#threads.length = 0;
    this.#push = b.push;
    this.step(b, 0);
  }
  step(b: Blows, dt: number) {
    this.#time += dt;
    this.#gone = dt;
    this.#push += (b.push - this.#push) * (dt ? 1 - Math.exp(-dt * 4) : 1);
    const { position: o } = this.#boat.group;
    const way = { x: Math.sin(b.from), z: Math.cos(b.from) };
    const sheets = this.#cuts.map((cuts, level) =>
      (["jib", "main"] as const).map((k): Sheet => {
        const line = this.#boat.cut(k, level, cuts[k]);
        const { on, aside } = b[k];
        return { line, out: leaves(b[k], b), turns: soft(0.04, 0.4, Math.hypot(on, aside)) };
      }),
    );
    // A few of them at a time: the boat turns slowly, and one doesn't see that.
    const first = this.#threads.length < ALL;
    for (let n = 0; n < (first ? ALL : 8); n++) {
      const i = first ? n : this.#next++ % ALL;
      const level = i % 2;
      const [jib, main] = sheets[level] as [Sheet, Sheet];
      const [m, e, j] = [main.line[0], main.line.at(-1), jib.line[3]] as T.Vector3[];
      if (!m || !e || !j) continue;
      const [mx, mz] = [(m.x + e.x + j.x) / 3, (m.z + e.z + j.z) / 3];
      const s = ((Math.floor(i / 2) + 0.25 + level * 0.5) / EACH - 0.5) * 2 * WIDE;
      const start = { x: mx - way.x * FAR - way.z * s, z: mz - way.z * FAR + way.x * s };
      const old = this.#threads[i];
      const t = thread(start, way, [jib, main], old);
      for (let k = 0; k < t.at.length; k += 2) {
        (t.at[k] as number) -= o.x;
        (t.at[k + 1] as number) -= o.z;
      }
      this.#threads[i] = Object.assign(t, { high: m.y - o.y, seen: this.#threads[i]?.seen ?? -1 });
    }
  }
  /** Once for each picture, turned to whoever looks. */
  draw(eye: T.Vector3) {
    const { position: o } = this.#boat.group;
    const whole = STEPS * STEP;
    for (const [i, t] of this.#threads.entries()) {
      // What only passes between the eye and a sail would look as if it went through it.
      const free = t.met || !this.#covers(t, eye) ? 1 : 0;
      t.seen = t.seen < 0 || !this.#gone ? free : t.seen + (free - t.seen) * (1 - Math.exp(-this.#gone * 5));
      const seed = (Math.abs(Math.sin(i * 91.7 + 3.1)) * 4375.85) % 1;
      const long = 2.2 + 1.1 * seed;
      const each = (whole + long) / PIECES;
      for (let piece = 0; piece < PIECES; piece++) {
        const head = (((this.#time * PACE) / (whole + long) + seed * 7.3) % 1) * (whole + long);
        const tip = (head + piece * each) % (whole + long);
        for (let k = 0; k < LONG; k++) {
          const u = k / (LONG - 1);
          const back = tip - long * (1 - along(u));
          const at = clamp(back, 0, whole - STEP * 1.01);
          const n = Math.floor(at / STEP);
          const f = at / STEP - n;
          const pick = (a: Float32Array, j: number, w: number) => mix(a[j] as number, a[j + w] as number, f);
          line[k]?.set(pick(t.at, n * 2, 2) + o.x, t.high + o.y, pick(t.at, n * 2 + 1, 2) + o.z);
          const g = pick(t.turned, n, 1);
          gold[k] = g;
          seen[k] =
            back > 0 && back < whole
              ? t.seen * soft(0, 0.5, u) * soft(0, 2, at) * soft(whole - STEP, whole - 2.4, at) * (0.62 + 0.32 * g)
              : 0;
        }
        this.#ribbon(i * PIECES + piece, eye, 1 + 0.35 * (gold[LONG - 1] as number), 0);
      }
    }
    // The push, beside the boat, where the sail doesn't hide it.
    const turn = this.#boat.group.rotation.y;
    const far = 3.6 * this.#push;
    const side = -1.05 * this.#boat.ropes.value.z;
    for (let k = 0; k < LONG; k++) {
      // One looks along it, so its head is long.
      const u = along(k / (LONG - 1), Math.min(0.55, 1.5 / (far || 1)));
      const at = far * u - 0.9;
      const [fx, fz] = [-Math.sin(turn), -Math.cos(turn)];
      line[k]?.set(o.x + fx * at - fz * side, o.y + 0.45, o.z + fz * at + fx * side);
      gold[k] = -1;
      seen[k] = 0.95 * soft(0, 0.18, u) * soft(0.03, 0.1, this.#push) * this.arrow;
    }
    this.#ribbon(DRAWN - 1, eye, 4, 1);
    this.#pos.needsUpdate = true;
    this.#look.needsUpdate = true;
  }
  /** It lies before a sail, for whoever looks from there. */
  #covers({ at, high }: Thread & { high: number }, eye: T.Vector3) {
    const { position: o } = this.#boat.group;
    if (Math.hypot(eye.x - o.x, eye.z - o.z) < 3) return false;
    for (let k = 0; k < at.length; k += 4) {
      const [x, z] = [(at[k] as number) + o.x, (at[k + 1] as number) + o.z];
      const [dx, dz] = [(x - eye.x) * 0.9, (z - eye.z) * 0.9];
      for (const { jib, main } of this.#cuts)
        for (const sail of [jib, main]) if (meets(sail, x, z, dx, dz)) return high > 0.2;
    }
    return false;
  }
  #ribbon(i: number, eye: T.Vector3, wide: number, flat: number) {
    for (let k = 0; k < LONG; k++) {
      const p = line[k] as T.Vector3;
      const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(LONG - 1, k + 1)]] as [T.Vector3, T.Vector3];
      d.copy(b).sub(a);
      e.copy(p).sub(eye);
      const far = e.length();
      if (flat) n.set(d.z, 0, -d.x).normalize();
      else n.crossVectors(d, e).normalize();
      const size = (0.006 + 0.0021 * far) * wide * widths(k);
      const j = (i * LONG + k) * 2;
      this.#pos.setXYZ(j, p.x + n.x * size, p.y + n.y * size, p.z + n.z * size);
      this.#pos.setXYZ(j + 1, p.x - n.x * size, p.y - n.y * size, p.z - n.z * size);
      const a1 = seen[k] as number;
      const near = soft(1.6, 4, far);
      this.#look.setXY(j, a1 * near, gold[k] as number);
      this.#look.setXY(j + 1, a1 * near, gold[k] as number);
    }
  }
}
/** The last three places are its head: where they are along it, and how wide. */
const HEAD = 0.09;
const along = (u: number, head = HEAD) => {
  const k = u * (LONG - 1);
  if (k <= LONG - 3) return (k / (LONG - 3)) * (1 - head);
  return k < LONG - 1 ? 1 - head + 1e-4 : 1;
};
const widths = (k: number) => (k < LONG - 2 ? 0.45 + 0.55 * (k / LONG) : k === LONG - 2 ? 3.4 : 0);
const line = Array.from({ length: LONG }, () => new T.Vector3());
const [gold, seen] = [new Float32Array(LONG), new Float32Array(LONG)];
const [d, e, n] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
