/**
 * Where a player may stand and where the camera may be, in a place of the world. Only numbers: no pictures and no
 * three.js, so the looks can change without it. Everything is in metres, and x and z lie on the ground.
 */
export interface Walk {
  /** x from and to, z from and to. The room ends at the house fronts. */
  room: [number, number, number, number];
  /** Round things: x, z, radius. */
  posts: [number, number, number][];
  /** Square things: x, z, turn, half width, half depth. */
  boxes: Box[];
  /** What the camera may not stand in, such as stalls and awnings: the same, with a bottom and a top. */
  solids: Solid[];
  /** Round steps: x, z, and the height inside of each radius. */
  rounds?: [number, number, [number, number][]][];
  /** Bridges along x: x from and to, z from and to, how high they rise and from what, and how many steps they have. */
  arches?: [number, number, number, number, number, number, number][];
  /** Pavements: x from and to, z from and to, height. */
  raised?: [number, number, number, number, number][];
  /** Where a place simply ends, with nothing standing there: which side (x0, x1, z0, z1), from and to. */
  ends?: [side: number, from: number, to: number][];
}
type Box = [x: number, z: number, turn: number, wide: number, deep: number];
export type Solid = [
  x: number,
  z: number,
  turn: number,
  wide: number,
  deep: number,
  from: number,
  to: number,
];
type Point = [number, number, number];
/** The camera behind the player: how far it is, the turn it is going to and the turn it has, to stay clear of walls. */
export interface Eye {
  back: number;
  aside: number;
  goal: number;
  yaw?: number;
  wait?: number;
  held?: number;
  from?: number;
}

const cl = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const BODY = 0.34;
/** The point nearest to (x, z) where a body fits. */
export function stand(walk: Walk, x: number, z: number, body = BODY): [number, number] {
  for (let k = 0; k < 3; k++) {
    for (const [px, pz, r] of walk.posts) {
      const dx = x - px,
        dz = z - pz,
        q = Math.hypot(dx, dz),
        R = r + body;
      if (q < 1e-6) x = px + R;
      else if (q < R) {
        x = px + (dx / q) * R;
        z = pz + (dz / q) * R;
      }
    }
    for (const [bx, bz, turn, w, d] of walk.boxes) {
      const c = Math.cos(turn),
        s = Math.sin(turn),
        dx = x - bx,
        dz = z - bz;
      let u = dx * c - dz * s,
        v = dx * s + dz * c;
      const W = w + body,
        D = d + body;
      if (Math.abs(u) >= W || Math.abs(v) >= D) continue;
      if (W - Math.abs(u) < D - Math.abs(v)) u = u < 0 ? -W : W;
      else v = v < 0 ? -D : D;
      x = bx + u * c + v * s;
      z = bz - u * s + v * c;
    }
    x = cl(x, walk.room[0] + body, walk.room[1] - body);
    z = cl(z, walk.room[2] + body, walk.room[3] - body);
  }
  return [x, z];
}

/** how high the ground is at a point */
export function height(walk: Walk, x: number, z: number): number {
  for (const [cx, cz, steps] of walk.rounds ?? []) {
    const q = Math.hypot(x - cx, z - cz);
    let h = 0;
    for (const [r, y] of steps) if (q < r) h = y;
    if (h) return h;
  }
  for (const [x0, x1, z0, z1, rise, base, count] of walk.arches ?? [])
    if (x > x0 && x < x1 && z > z0 && z < z1) {
      // the top of the very step she is on, so she stands on the stone and not on the curve over it
      const k = Math.floor(((x - x0) / (x1 - x0)) * count);
      const curve = (i: number) => rise * Math.max(0, Math.sin((Math.PI * i) / count)) ** 0.8;
      return (curve(k) + curve(k + 1)) / 2 + base;
    }
  for (const [x0, x1, z0, z1, h] of walk.raised ?? []) if (x > x0 && x < x1 && z > z0 && z < z1) return h;
  return 0;
}
/** the ground as the camera feels it: the same steps and bridges without their edges, so it glides over them */
function ground(walk: Walk, x: number, z: number): number {
  let h = 0;
  const near = (out: number) => cl(1 - out / 0.4, 0, 1);
  for (const [cx, cz, steps] of walk.rounds ?? [])
    for (const [r, y] of steps) h = Math.max(h, y * near(Math.hypot(x - cx, z - cz) - r));
  for (const [x0, x1, z0, z1, rise, base] of walk.arches ?? []) {
    const k = near(Math.max(x0 - x, x - x1, z0 - z, z - z1));
    if (k)
      h = Math.max(
        h,
        k * (base + rise * Math.max(0, Math.sin((Math.PI * cl(x - x0, 0, x1 - x0)) / (x1 - x0))) ** 0.8),
      );
  }
  for (const [x0, x1, z0, z1, y] of walk.raised ?? [])
    h = Math.max(h, y * near(Math.max(x0 - x, x - x1, z0 - z, z - z1)));
  return h;
}
const FEET = 0.1; // the camera sees her down to her feet, also when a bridge rises between them
/** how low the camera may go behind her, asked for distances that only grow */
function lowest(walk: Walk, x: number, y: number, z: number, yaw: number, cy: number) {
  const bumps = walk.arches || walk.rounds || walk.raised;
  let s = 0,
    slope = -9,
    g = 0;
  return (d: number) => {
    if (!bumps) return y + 0.35;
    while (s + 0.06 <= d + 1e-6) {
      s += 0.06;
      g = ground(walk, x + Math.sin(yaw) * s * cy, z + Math.cos(yaw) * s * cy);
      if (s > 0.5) slope = Math.max(slope, (g + 0.05 - y - FEET) / s);
    }
    // over a bridge it also keeps higher than on flat ground, or the planks fill the picture
    return Math.max(y + 0.35, g + 0.35 + 0.6 * Math.min(1, g / 0.8), y + FEET + slope * d);
  };
}
const inside = ([x, z, turn, w, d, y0, y1]: Solid, px: number, py: number, pz: number, m: number) => {
  if (py < y0 - m || py > y1 + m) return false;
  const c = Math.cos(turn),
    s = Math.sin(turn),
    a = px - x,
    b = pz - z;
  return Math.abs(a * c - b * s) < w + m && Math.abs(a * s + b * c) < d + m;
};
const GAP = 0.2; // the camera keeps this far from everything
/** is there room for the camera at a point? `skip`: the solids it already looks out of, such as a canopy over her head */
export function clear(walk: Walk, x: number, y: number, z: number, skip: Solid[] = []): boolean {
  const [x0, x1, z0, z1] = walk.room;
  if (x < x0 + GAP || x > x1 - GAP || z < z0 + GAP || z > z1 - GAP) return false;
  return !walk.solids.some((q) => !skip.includes(q) && inside(q, x, y, z, GAP));
}
/** Whether something solid stands between an eye and what it looks for, such as a table with the circle behind it. */
export function hides(walk: Walk, [x, y, z]: Point, [a, b, c]: Point): boolean {
  const n = Math.ceil(Math.hypot(a - x, b - y, c - z) / 0.2);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const at: Point = [x + (a - x) * k, y + (b - y) * k, z + (c - z) * k];
    if (walk.solids.some((q) => inside(q, ...at, 0))) return true;
  }
  return false;
}
/**
 * Where the camera stands behind her. Nothing in the world is ever cut away or hidden to make room: the camera comes closer instead,
 * and when there is almost no room it rises and looks over her shoulder.
 */
export function camera(
  walk: Walk,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  far: number,
): number {
  // Only what is near enough to matter: this is asked dozens of times in a picture.
  const about = walk.solids.filter(
    (q) => Math.hypot(q[0] - x, q[1] - z) < far + Math.hypot(q[3], q[4]) + 0.5,
  );
  const trunks = walk.posts.filter((p) => p[2] < 0.35 && Math.hypot(p[0] - x, p[1] - z) < far + 1);
  const part = { ...walk, solids: about };
  const cy = Math.cos(pitch),
    up = Math.sin(pitch + 0.06),
    low = lowest(walk, x, y, z, yaw, cy),
    at = (d: number): Point => [
      x + Math.sin(yaw) * d * cy,
      Math.max(low(d), y + 1.55 + up * d),
      z + Math.cos(yaw) * d * cy,
    ],
    over = about.filter((q) => inside(q, x, y + 1.55, z, GAP));
  let d = 0;
  while (d + 0.06 <= far && clear(part, ...at(d + 0.06), over)) d += 0.06;
  // a trunk or a lamp is thin: the camera may pass it, but not stop in it
  const thin = (e: Point) => trunks.some(([px, pz, r]) => Math.hypot(e[0] - px, e[2] - pz) < r + 0.45);
  // what it looks out of, such as an awning over her head, it may leave but not stay in
  while (d > 0.3 && (thin(at(d)) || over.some((q) => inside(q, ...at(d), 0.1)))) d -= 0.06;
  return d;
}
/**
 * When there is a wall behind her, the camera goes round her: the smallest turn that leaves it enough room. `now` is the turn it already has,
 * so it does not jump from side to side. Gives the turn, in radians.
 */
export function round(
  walk: Walk,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  far: number,
  now = 0,
): number {
  const need = Math.min(2.5, far),
    room = (o: number) => Math.min(need, camera(walk, x, y, z, yaw + o, pitch, need)) / need;
  if (room(0) > 0.98) return 0;
  let best = 0,
    top = -9;
  // the turns are tried at fixed directions in the world, so the choice stays put while a finger turns
  const first = Math.round(yaw / 0.15) * 0.15 - yaw;
  for (let i = -21; i <= 21; i++) {
    const o = first + i * 0.15,
      v = room(o) * 3 - Math.abs(o) * 0.6 - (now * o < 0 ? 0.5 : 0);
    if (v > top) {
      top = v;
      best = o;
    }
  }
  return best;
}
/** the same turn, between half a turn left and half a turn right */
const short = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/**
 * Moves the camera one step in time. `eye` holds its distance, the turn it is going to and the turn it has. Near a wall it is nudged round her,
 * and let go as she walks away. From one side of her to the other it passes quickly.
 */
export function follow(
  walk: Walk,
  eye: Eye,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  far: number,
  dt: number,
): Eye {
  // while it is nudged it keeps its direction in the world, and does not trail after the finger into the wall
  const turned = yaw - (eye.yaw ?? yaw);
  eye.yaw = yaw;
  if (eye.goal) {
    eye.aside -= turned;
    eye.goal -= turned;
  }
  const near = walk.solids.filter((q) => Math.hypot(q[0] - x, q[1] - z) < far + Math.hypot(q[3], q[4]) + 0.5);
  const part = { ...walk, solids: near };
  // looking for room is the slow part: 20 times a second is enough
  eye.wait = (eye.wait ?? 0) - dt;
  if (eye.wait <= 0) {
    eye.goal = round(part, x, y, z, yaw, pitch, far, eye.goal);
    eye.wait = 0.05;
  }
  // always the short way round
  eye.aside = eye.goal - short(eye.goal - eye.aside);
  const o = eye.goal - eye.aside;
  eye.aside += Math.abs(o) > 1 ? Math.sign(o) * Math.min(Math.abs(o), dt * 15) : o * (1 - Math.exp(-dt * 7));
  const free = camera(part, x, y, z, yaw + eye.aside, pitch, far);
  eye.back = free < eye.back ? free : eye.back + (free - eye.back) * (1 - Math.exp(-dt * 6));
  return eye;
}
/**
 * Where a stick held at (x, y) sends her. It keeps its meaning while it is held the same way, even when the camera is nudged round her,
 * so walking into a wall does not turn into walking along it.
 */
export function steer(eye: Eye, x: number, y: number, yaw: number): number {
  const a = Math.atan2(x, y);
  if (eye.held === undefined || Math.abs(short(a - eye.held)) > 0.5) {
    eye.held = a;
    eye.from = eye.aside;
  }
  return a + yaw + (eye.from ?? 0);
}
/** The eye at that distance. */
export function eyeAt(
  walk: Walk,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  d: number,
): Point {
  const cy = Math.cos(pitch),
    e: Point = [
      x + Math.sin(yaw) * d * cy,
      Math.max(lowest(walk, x, y, z, yaw, cy)(d), y + 1.55 + Math.sin(pitch + 0.06) * d),
      z + Math.cos(yaw) * d * cy,
    ],
    k = Math.min(1, Math.max(0, (2 - d) / 1.5)),
    over = walk.solids.filter((q) => inside(q, x, y + 1.55, z, GAP));
  for (let lift = 0.62 * k * k * (3 - 2 * k); lift > 0.03; lift -= 0.08)
    if (clear(walk, e[0], e[1] + lift, e[2], over)) {
      e[1] += lift;
      break;
    }
  return e;
}
