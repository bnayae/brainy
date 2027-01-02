/** A point of the page, in its pixels. */
export type Dot = readonly [x: number, y: number];
/** A piece of the page: its middle, and how wide and high it is. */
export interface Box {
  x: number;
  y: number;
  wide: number;
  high: number;
}
/** Something to write beside a point, and where it may be: the middle of it, the best place first. */
export interface Label {
  id: string;
  wide: number;
  high: number;
  spots: readonly Dot[];
  /** The point it names. The further a name is from it, the worse: it has to be read as the name of this very point. */
  of?: Dot;
}
export interface Page {
  wide: number;
  high: number;
  /** What stands over it: the buttons and what is asked. Nothing is written there. */
  shut: readonly Box[];
  /** The globe. What is written belongs on it. */
  disc: { x: number; y: number; r: number };
  /** The ways as one sees them, a point every few pixels. A word covers them only when there is no other place. */
  lines: readonly Dot[];
}
/** Pixels: between two of them, and to the side of the page. */
const GAP = 3;
const SIDE = 4;

export const meet = (a: Box, b: Box, gap = GAP) =>
  Math.abs(a.x - b.x) < (a.wide + b.wide) / 2 + gap && Math.abs(a.y - b.y) < (a.high + b.high) / 2 + gap;
const inside = (b: Box, page: Page) =>
  b.x - b.wide / 2 >= SIDE &&
  b.x + b.wide / 2 <= page.wide - SIDE &&
  b.y - b.high / 2 >= SIDE &&
  b.y + b.high / 2 <= page.high - SIDE;

/** Around a point, from near to far: under it, over it, at its sides, and at its corners. */
export function around([x, y]: Dot, wide: number, high: number, near = 7): Dot[] {
  const out: Dot[] = [];
  for (const more of [0, 4, 9, 15, 26]) {
    const [a, b] = [wide / 2 + near + more, high / 2 + near + more];
    out.push([x - a, y], [x + a, y], [x, y + b], [x, y - b]);
    for (const k of [0.3, 0.6, 0.85, 1])
      out.push([x - a * k, y + b], [x + a * k, y + b], [x - a * k, y - b], [x + a * k, y - b]);
    for (const k of [0.45, 0.8]) for (const s of [-a, a]) out.push([x + s, y - b * k], [x + s, y + b * k]);
  }
  return out;
}
/** Beside a line, from its middle outwards, on both of its sides. */
export function beside(line: readonly Dot[], wide: number, high: number, near = 8): Dot[] {
  const out: Dot[] = [];
  if (line.length < 2) return line[0] ? around(line[0], wide, high, near) : [];
  for (const more of [0, 12, 26])
    for (const part of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9]) {
      const i = Math.round(part * (line.length - 1));
      const [p, a, b] = [line[i], line[Math.max(0, i - 3)], line[Math.min(line.length - 1, i + 3)]] as [
        Dot,
        Dot,
        Dot,
      ];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      const far = near + more + (Math.abs(nx) * wide + Math.abs(ny) * high) / 2;
      out.push([p[0] + nx * far, p[1] + ny * far], [p[0] - nx * far, p[1] - ny * far]);
    }
  return out;
}

/** What is wrong with a word here, in pixels: the further it is, the more of a way it hides, and the more of it is off the globe. */
function cost(b: Box, rank: number, page: Page, of?: Dot): number {
  let hides = 0;
  for (const [x, y] of page.lines)
    if (Math.abs(x - b.x) < b.wide / 2 + 1 && Math.abs(y - b.y) < b.high / 2 + 1) hides++;
  const { disc } = page;
  const ends = [-1, 0, 1].filter((k) => Math.hypot(b.x + (k * b.wide) / 2 - disc.x, b.y - disc.y) > disc.r);
  const seen = hides * 18 + ends.length * 45;
  // A name may lie over a line rather than be far from its point.
  return of ? rank * 0.2 + apart(b, of) ** 2 * 0.35 + Math.min(60, seen * 0.6) : rank * 1.5 + seen;
}
/** How far a word is from a point, from the nearest edge of it. */
export const apart = (b: Box, [x, y]: Dot) =>
  Math.hypot(Math.max(0, Math.abs(x - b.x) - b.wide / 2), Math.max(0, Math.abs(y - b.y) - b.high / 2));
/**
 * A place for each of them, so that none is cut, none lies over another, and none is under a button. Those that come first
 * choose first. Whoever finds no place at all goes first in another try, and is left out only when that doesn't help: it is
 * better not to read a name than to read half of two.
 */
export function layout(labels: readonly Label[], page: Page): Map<string, Box> {
  let order = [...labels];
  let best = new Map<string, Box>();
  for (let tries = 0; tries <= labels.length; tries++) {
    const placed = new Map<string, Box>();
    let lost: Label | undefined;
    for (const l of order) {
      let found: Box | undefined;
      let least = Number.POSITIVE_INFINITY;
      for (const [rank, [x, y]] of l.spots.entries()) {
        if (rank * 0.2 >= least) break;
        const b = { x, y, wide: l.wide, high: l.high };
        if (!inside(b, page) || page.shut.some((s) => meet(b, s))) continue;
        if ([...placed.values()].some((o) => meet(b, o))) continue;
        const now = cost(b, rank, page, l.of);
        if (now < least) [least, found] = [now, b];
      }
      if (found) placed.set(l.id, found);
      else lost ??= l;
    }
    if (placed.size > best.size) best = placed;
    if (!lost) return placed;
    order = [lost, ...order.filter((l) => l !== lost)];
  }
  return best;
}
