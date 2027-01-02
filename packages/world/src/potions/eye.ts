import { PerspectiveCamera, Vector3 } from "three";

/**
 * The eye that the room was painted from (model/potions/room.py), and what stands where in it, in metres. Whatever moves in
 * the room is drawn from the same eye, so that it stands where the painting says. The painting is WIDE by HIGH units.
 */
export const WIDE = 980;
export const HIGH = 780;
const FOV = 62;
const EYE = [0, 2.75, 6.7] as const;
const LOOKS = [0, 2.62, -3.7] as const;

/** The middle of the cauldron, how high the rim is, and where what is in it stands when it is as full as it was painted. */
export const CAULDRON = { x: 0.55, z: -3.7, rim: 2.0, foot: 0.47, full: 1.62, most: 1.9 } as const;
/** How wide the cauldron is inside, from its foot up: a radius every 0.1 metres, from 0.4 on. */
export const ROUND = (() => {
  const P = [
    [0.16, 0.42],
    [0.62, 0.46],
    [0.98, 0.68],
    [1.18, 1.05],
    [1.16, 1.45],
    [1.0, 1.8],
    [0.94, 2.0],
  ] as const;
  const at = (i: number) => P[Math.max(0, Math.min(P.length - 1, i))] as readonly [number, number];
  const line: [number, number][] = [];
  for (let i = 0; i < P.length - 1; i++)
    for (let t = 0; t < 1; t += 1 / 16) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const on = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      line.push([on(0), on(1)]);
    }
  return Array.from({ length: 17 }, (_, i) => {
    const y = 0.4 + i * 0.1;
    const k = line.findIndex((p) => p[1] >= y);
    return 0.965 * (line[k < 0 ? line.length - 1 : k] as [number, number])[0];
  });
})();
/** How wide what is in the cauldron is at this height. */
export function roundAt(y: number): number {
  const k = Math.min(15.999, Math.max(0, (y - 0.4) * 10));
  const i = Math.floor(k);
  return (ROUND[i] as number) + ((ROUND[i + 1] as number) - (ROUND[i] as number)) * (k - i);
}

/** A place on the glass as one sees it from before it: so far to the right of the middle, and so high. */
export function onGlass(x: number, y: number): [x: number, y: number, z: number] {
  const r = roundAt(y);
  return [CAULDRON.x + x, y, CAULDRON.z + Math.sqrt(Math.max(0, r * r - x * x))];
}

/** The three bottles over it, from the left: where each begins. They are 1.25 high. */
export const BOTTLES = [
  [-1.2, 3.35, -4.6],
  [0.55, 3.8, -5.25],
  [2.3, 3.35, -4.6],
] as const;
/** Where the pipe of each of them ends, over the cauldron. */
export const MOUTHS = BOTTLES.map(([x, , z]) => [
  x * 0.28 + CAULDRON.x * 0.72,
  2.3,
  z * 0.28 + CAULDRON.z * 0.72,
]) as readonly (readonly [number, number, number])[];

export function eye(): PerspectiveCamera {
  const c = new PerspectiveCamera(FOV, WIDE / HIGH, 0.5, 60);
  c.position.set(...EYE);
  c.lookAt(...LOOKS);
  c.updateMatrixWorld();
  return c;
}

/** The part of the painting that a screen shows: where it begins, and how many units are seen. */
export interface Part {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** So many units are seen from side to side on a screen that is wider than high, and down to here the floor is seen. */
const SIDE = 940;
const LOW = 690;
/** On a screen that is higher than wide the top goes off a little, so that the names of the places stay over the stick. */
const UP = 0.97;
/** `near`: from 0 to 1, how close one looks at the cauldron. */
export function partOf(w: number, h: number, near = 0): Part {
  const wide = w > h * 1.05 ? SIDE : Math.min(WIDE, (HIGH * UP * w) / h);
  const high = (wide * h) / w;
  const all: Part = {
    x: (WIDE - wide) / 2 + (w > h * 1.05 ? 10 : 0),
    y: Math.max(0, (w > h * 1.05 ? Math.min(HIGH, Math.max(LOW, high)) : HIGH) - high),
    w: wide,
    h: high,
  };
  if (!near) return all;
  const k = 1 - 0.3 * near;
  const [mx, my] = inPicture(CAULDRON.x, 1.5, CAULDRON.z);
  const to = (a: number, size: number, m: number, most: number) =>
    Math.max(0, Math.min(most - size * k, a + (m - a) * (1 - k)));
  return { x: to(all.x, all.w, mx, WIDE), y: to(all.y, all.h, my, HIGH), w: all.w * k, h: all.h * k };
}

const still = eye();
const seen = new Vector3();
/** Where a place of the room is in the painting, and how far from the eye. */
export function inPicture(x: number, y: number, z: number): [x: number, y: number, far: number] {
  seen.set(x, y, z).applyMatrix4(still.matrixWorldInverse);
  const far = -seen.z;
  seen.applyMatrix4(still.projectionMatrix);
  return [((seen.x + 1) / 2) * WIDE, ((1 - seen.y) / 2) * HIGH, far];
}
