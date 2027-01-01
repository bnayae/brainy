import { type PerspectiveCamera, Vector3 } from "three";
import type { Point } from "../street/scenery";
import type { GateSpot, Part, PlaceData } from "./data";
import type { Walk } from "./walk";

/** The arms of the signpost in the square, and where each one points. */
export const arms: Record<string, string> = {
  "board-times": "times",
  "board-fractions": "fractions",
  "board-geometry": "geometry",
  "board-division": "harbour",
};
/** How far before the post its arms are. */
const BEFORE_POST = 0.12;
/**
 * An arm of the signpost turns to where its gate stands now, and is still read from where one walks. What comes back is
 * where it stands and how it is turned. `wide` is how far it reaches from the post.
 */
export function turned(
  [x = 0, y = 0, z = 0, was = 0, ...more]: readonly number[],
  wide: number,
  gate: { x: number; z: number },
  reader: { x: number; z: number },
): number[] {
  const post = { x: x - Math.sin(was) * BEFORE_POST, z: z - Math.cos(was) * BEFORE_POST };
  const far = Math.hypot(gate.x - post.x, gate.z - post.z);
  const [a, b] = [(gate.x - post.x) / far, (gate.z - post.z) / far];
  const turn = Math.atan2(-b, a);
  const faces = Math.sin(turn) * (reader.x - post.x) + Math.cos(turn) * (reader.z - post.z) > 0;
  const own = faces ? turn : turn + Math.PI;
  const out = faces ? 0 : wide;
  return [
    post.x + a * out + Math.sin(own) * BEFORE_POST,
    y,
    post.z + b * out + Math.cos(own) * BEFORE_POST,
    own,
    ...more,
  ];
}
/** How wide a finger is on the screen, in the pixels of the page. */
const FINGER = 48;

/** One sign that leads somewhere, as a box that stands in the place. */
export interface Sign {
  to: string;
  /** The middle of its base, and which way it looks. */
  at: Vector3;
  turn: number;
  wide: number;
  high: number;
  /** The gate under it belongs to it too. */
  gate: boolean;
}
/** Every sign of a place that leads to a gate which stands there: those over the gates, and the arms of a signpost. */
export function signsOf(parts: Part[], gates: GateSpot[]): Sign[] {
  return parts.flatMap(({ name, spots, xyz }) => {
    const over = name.startsWith("sign-to-");
    const to = over ? name.slice(8) : arms[name];
    if (!to || !gates.some((g) => g.to === to)) return [];
    const lo = [9e9, 9e9, 9e9];
    const hi = [-9e9, -9e9, -9e9];
    xyz.forEach((v, i) => {
      lo[i % 3] = Math.min(lo[i % 3] as number, v);
      hi[i % 3] = Math.max(hi[i % 3] as number, v);
    });
    const [x0, y0, x1, y1] = [lo[0], lo[1], hi[0], hi[1]] as [number, number, number, number];
    return spots.map(([x = 0, y = 0, z = 0, turn = 0]) => {
      const mid = (x0 + x1) / 2;
      return {
        to,
        at: new Vector3(x + mid * Math.cos(turn), y + y0, z - mid * Math.sin(turn)),
        turn,
        wide: x1 - x0,
        high: y1 - y0,
        gate: over,
      };
    });
  });
}
/** Its outline, for the light that is sent to it. */
export const outline = ({ wide, high }: Sign): Point[] => [
  [-wide / 2, 0],
  [wide / 2, 0],
  [wide / 2, high],
  [-wide / 2, high],
];

/** Who has just come out of a gate looks through its ring, which is around the picture: it isn't what one points at. */
const THROUGH = 2.6;
/** The sign that a finger points at, on a screen of `w` on `h`. What hides behind a house isn't pointed at. */
export function pointedAt(
  signs: Sign[],
  data: PlaceData,
  camera: PerspectiveCamera,
  [px, py]: [number, number],
  [w, h]: [number, number],
): Sign | null {
  let best: Sign | null = null;
  let near = Number.POSITIVE_INFINITY;
  const reach = Math.max(...data.hole.reach);
  const box = (at: Vector3, turn: number, wide: number, high: number) => {
    let [x0, x1, y0, y1] = [9e9, -9e9, 9e9, -9e9];
    for (const a of [-0.5, 0.5])
      for (const b of [0, 1]) {
        v.set(at.x + a * wide * Math.cos(turn), at.y + b * high, at.z - a * wide * Math.sin(turn));
        v.project(camera);
        if (v.z > 1 || v.z < -1) return null;
        const [x, y] = [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
        [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      }
    const [more, taller] = [Math.max(0, FINGER - (x1 - x0)) / 2, Math.max(0, FINGER - (y1 - y0)) / 2];
    return px > x0 - more && px < x1 + more && py > y0 - taller && py < y1 + taller;
  };
  for (const s of signs) {
    const far = s.at.distanceTo(camera.position);
    if (far > near || Math.hypot(s.at.x - camera.position.x, s.at.z - camera.position.z) < THROUGH) continue;
    const foot = f.set(s.at.x, 0.4, s.at.z);
    const hit =
      box(s.at, s.turn, s.wide, s.high) || (s.gate && box(foot, s.turn, reach * 1.8, data.hole.middle * 2));
    if (!hit || !seen(data.walk, camera.position, m.set(s.at.x, s.at.y + s.high / 2, s.at.z))) continue;
    best = s;
    near = far;
  }
  return best;
}
/** Nothing solid stands between two points. Close to the end doesn't count: a sign hangs on something. */
function seen(walk: Walk, from: Vector3, to: Vector3): boolean {
  const far = from.distanceTo(to);
  const n = Math.ceil(far / 0.35);
  for (let i = 1; i < n; i++) {
    if (far * (1 - i / n) < 1.2) break;
    p.copy(from).lerp(to, i / n);
    for (const [x, z, turn, w, d, y0, y1] of walk.solids) {
      if (p.y < y0 || p.y > y1) continue;
      const [a, b, c, s] = [p.x - x, p.z - z, Math.cos(turn), Math.sin(turn)];
      if (Math.abs(a * c - b * s) < w && Math.abs(a * s + b * c) < d) return false;
    }
  }
  return true;
}
const [v, f, m, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
