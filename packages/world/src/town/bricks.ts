import { Matrix4, Quaternion, Vector3 } from "three";

/**
 * How the bricks between the halves of the broken house come down once someone comes near: only numbers, no pictures.
 * Everything is in metres and seconds, in the house's own place. Each of them is a box that is there already, in the
 * file of the street, where it hangs in the air.
 */
export interface Brick {
  /** Which points of the shape are its own. */
  points: number[];
  /** The same points around its middle, as the box lies along its own three sides, the thinnest first. */
  own: Vector3[];
  /** Half of its three sides. */
  half: Vector3;
  from: { at: Vector3; turn: Quaternion };
  to: { at: Vector3; turn: Quaternion };
  /** It turns over this axis so many times on its way, and lets go so long after the first one. */
  over: Vector3;
  times: number;
  later: number;
}

/** From how near they fall. */
export const NEAR = 12;
/** They shake first, so that one looks up in time. */
export const SHAKES = 0.45;
/** Half of the open place between the halves on the ground, and how far in and out they may lie. */
const ROOM = { x: 1.3, z: 4.7 };
/** One walks between the halves, so they lie at both sides of a path, half as wide as this. */
const PATH = 0.42;
/** How much of its speed a brick keeps each time it hits the ground. */
const KEEPS = [0.22, 0.35];
const G = 9.8;
/** Twelve triangles are one box. */
const BOX = 36;

/** Always the same one for the same brick, so that it falls the same way for everybody. */
const some = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export function bricksOf(xyz: ArrayLike<number>, index: ArrayLike<number>): Brick[] {
  const all = Array.from({ length: index.length / BOX }, (_, i) => {
    const points = [...new Set(Array.from({ length: BOX }, (_, k) => index[i * BOX + k] as number))];
    const at = (v: number) => new Vector3(xyz[v * 3], xyz[v * 3 + 1], xyz[v * 3 + 2]);
    const spots = points.map(at);
    const corners = spots.filter((p, k) => spots.findIndex((q) => q.distanceTo(p) < 2e-3) === k);
    const middle = corners.reduce((a, p) => a.add(p), new Vector3()).divideScalar(corners.length);
    // From one corner the nearest two others are along two sides, and the third side stands on both.
    const [first = new Vector3()] = corners;
    const ways = corners
      .slice(1)
      .map((p) => p.clone().sub(first))
      .sort((a, b) => a.length() - b.length());
    const [thin = new Vector3(), wide = new Vector3()] = ways;
    const [x, y] = [thin.clone().normalize(), wide.clone().normalize()];
    y.addScaledVector(x, -x.dot(y)).normalize();
    const z = new Vector3().crossVectors(x, y);
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
    const back = turn.clone().invert();
    const own = spots.map((p) => p.sub(middle).applyQuaternion(back));
    const most = (k: "x" | "y" | "z") => Math.max(...own.map((p) => Math.abs(p[k])));
    const half = new Vector3(most("x"), most("y"), most("z"));
    // It lies on its largest side: the thinnest way is up.
    const lies = new Quaternion()
      .setFromAxisAngle(new Vector3(0, 1, 0), some(i, 1) * Math.PI * 2)
      .multiply(new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), new Vector3(0, 1, 0)));
    const a = some(i, 2) * Math.PI * 2;
    return {
      points,
      own,
      half,
      from: { at: middle, turn },
      to: {
        at: new Vector3((middle.x < 0 ? -1 : 1) * 0.85, half.x, middle.z * 1.15),
        turn: lies,
      },
      over: new Vector3(Math.cos(a), 0, Math.sin(a)),
      times: some(i, 3) < 0.5 ? 1 : 2,
      later: some(i, 4) * 0.55,
    };
  });
  apart(all);
  return all;
}
/** How much room a brick takes on the ground around its middle. */
const around = (b: Brick) => Math.hypot(b.half.y, b.half.z);
/** How far it reaches to the side, as it is turned. */
const aside = (b: Brick) => {
  const [y, z] = [new Vector3(0, b.half.y, 0), new Vector3(0, 0, b.half.z)].map((v) =>
    Math.abs(v.applyQuaternion(b.to.turn).x),
  );
  return (y ?? 0) + (z ?? 0);
};
/** None of them lies in another one, or in a wall. */
function apart(all: Brick[]) {
  for (let n = 0; n < 900; n++) {
    let moved = false;
    for (const [i, a] of all.entries()) {
      for (const b of all.slice(i + 1)) {
        const [x, z] = [b.to.at.x - a.to.at.x, b.to.at.z - a.to.at.z];
        const far = Math.hypot(x, z) || 1e-3;
        const less = around(a) + around(b) + 0.02 - far;
        if (less <= 0) continue;
        moved = true;
        for (const [brick, side] of [
          [a, -1],
          [b, 1],
        ] as const) {
          brick.to.at.x += (x / far) * less * 0.5 * side;
          brick.to.at.z += (z / far) * less * 0.5 * side;
        }
      }
      const room = [ROOM.x - aside(a), ROOM.z - around(a)] as const;
      const side = a.to.at.x < 0 ? -1 : 1;
      a.to.at.x = side * Math.min(room[0], Math.max(PATH + aside(a), Math.abs(a.to.at.x)));
      a.to.at.z = Math.min(room[1], Math.max(-room[1], a.to.at.z));
    }
    if (!moved) return;
  }
}

/** How far its lowest corner is under its middle when it is turned like this. */
const under = (b: Brick, turn: Quaternion) => {
  // Only what each side of the box adds to the height counts.
  const up = new Vector3(0, 1, 0).applyQuaternion(turn.clone().invert());
  return Math.abs(up.x) * b.half.x + Math.abs(up.y) * b.half.y + Math.abs(up.z) * b.half.z;
};
/** How long it falls, and when it lies still. */
export function times(b: Brick): { lands: number; rests: number } {
  const falls = Math.sqrt((2 * (b.from.at.y - under(b, b.from.turn))) / G);
  let [rests, fast] = [SHAKES + b.later + falls, G * falls];
  const lands = rests;
  for (const keeps of KEEPS) {
    fast *= keeps;
    rests += (2 * fast) / G;
  }
  return { lands, rests };
}
/** Where a brick is, so long after they began to shake. */
export function brickAt(b: Brick, t: number, i = 0): { at: Vector3; turn: Quaternion } {
  /** `way` is how far along it is, `done` how far it has turned, and `low` how high its lowest corner is. */
  const mix = (way: number, done: number, low: number) => {
    const turn = new Quaternion()
      .setFromAxisAngle(b.over, b.times * 2 * Math.PI * done)
      .multiply(b.from.turn.clone().slerp(b.to.turn, done));
    const at = b.from.at.clone().lerp(b.to.at, way);
    at.y = low + under(b, turn);
    return { at, turn };
  };
  const high = b.from.at.y - under(b, b.from.turn);
  let on = t - SHAKES - b.later;
  if (on <= 0) {
    const it = { at: b.from.at.clone(), turn: b.from.turn.clone() };
    if (t > 0)
      it.at.y += 0.03 * Math.sin(t * 46 + i * 2.1) * Math.min(1, t / SHAKES) * (on > -0.04 ? -on / 0.04 : 1);
    return it;
  }
  const falls = Math.sqrt((2 * high) / G);
  const [ways, turns] = [
    [0.8, 0.96, 1],
    [0.9, 0.985, 1],
  ];
  if (on < falls) {
    const k = on / falls;
    return mix(k * 0.8, k * 0.9, high - (G * on * on) / 2);
  }
  on -= falls;
  let fast = G * falls;
  for (const [n, keeps] of KEEPS.entries()) {
    fast *= keeps;
    const long = (2 * fast) / G;
    if (on < long) {
      const between = (a: number[]) => (a[n] ?? 0) + ((a[n + 1] ?? 0) - (a[n] ?? 0)) * (on / long);
      return mix(between(ways), between(turns), fast * on - (G * on * on) / 2);
    }
    on -= long;
  }
  return mix(1, 1, 0);
}
