import { LETTERS } from "@brainy/world/forge";
import { arrow, ball, letters, token } from "./reasons";

/**
 * What one sees in the round glass over the plate: the atoms of the metal. A metal has no molecules, its atoms stand
 * in rows. `tin`: rows of copper slide over each other, and large atoms of tin stop them. `hammer`: blows move rows
 * also in bronze, and where they stop they are tangled, so that the same push moves nothing any more. `cool`: the same
 * bronze and the same push, without the blows: under a great weight its straight rows slide. It keeps time with `hammer`.
 */
export type Inside = "tin" | "hammer" | "cool";
type Pen = CanvasRenderingContext2D;
/** The size of the picture: the glass is round and as wide as it, and the letters stand under it. */
export const SIZE = { wide: 212, high: 240 };
/** How long each of them goes on before it begins again, in seconds. */
export const LONG: Record<Inside, number> = { tin: 11, hammer: 9.5, cool: 9.5 };
/** Where each stands still for whoever asked for less motion: at the end of what it tells. */
const STILL: Record<Inside, number> = { tin: 7.6, hammer: 6.2, cool: 6.6 };

const GLASS = 98;
const R = 13;
const HIGH = R * Math.sqrt(3);
/** From 0 to 1 between two moments. */
const soft = (from: number, to: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
/** The atoms that are tin: their row and their place in it. */
const TIN: readonly (readonly [row: number, place: number])[] = [
  [-1, 0],
  [1, 2],
  [-3, -2],
  [2, -3],
  [-2, 3],
];
/** Where rows end in the middle of the metal after each blow, and which way they were moved. */
const TANGLES: readonly (readonly [x: number, y: number, way: 1 | -1, blow: number])[] = [
  [-34, -18, 1, 0],
  [40, 26, -1, 0],
  [18, -50, -1, 1],
  [-50, 40, 1, 1],
  [62, -22, 1, 2],
  [-8, 12, -1, 2],
];
const BLOWS = [1.2, 2.2, 3.2];

/** How far an atom was moved by the rows that end near it: the same as round a real edge in a crystal. */
function tangled(x: number, y: number, t: number): [x: number, y: number] {
  let [dx, dy] = [0, 0];
  for (const [at, high, way, blow] of TANGLES) {
    const since = BLOWS[blow] as number;
    const k = soft(since, since + 0.25, t);
    if (!k) continue;
    const [a, b] = [x - at, y - high];
    const far = a * a + b * b + 60;
    const turn = (way * k * 2 * R) / (2 * Math.PI);
    dx += turn * (Math.atan2(b, a) + (0.75 * a * b) / far);
    dy -= turn * 0.25 * Math.log(far / 3600);
  }
  return [dx, dy];
}

interface Atom {
  x: number;
  y: number;
  tin: boolean;
  /** One in each row, all above each other at first: by them one sees which row was moved. */
  mark: boolean;
}
/** No two atoms are in the same place: whoever comes too near is pushed away. */
function apart(atoms: readonly Atom[]) {
  for (let n = 0; n < 7; n++)
    for (const [i, a] of atoms.entries())
      for (let k = i + 1; k < atoms.length; k++) {
        const b = atoms[k] as Atom;
        const [x, y] = [b.x - a.x, b.y - a.y];
        const least = a.tin || b.tin ? 2.1 * R : 1.9 * R;
        const far = Math.hypot(x, y) || 1;
        if (far >= least) continue;
        const by = (least - far) / far / 2.4;
        a.x -= x * by;
        a.y -= y * by;
        b.x += x * by;
        b.y += y * by;
      }
}

/** Draws it into a picture of SIZE, `t` seconds after it began. */
export function drawInside(c: Pen, which: Inside, time: number, calm = false) {
  const t = calm ? STILL[which] : time % LONG[which];
  const copper = token("--metal-copper") || "gray";
  const tin = token("--metal-tin") || "silver";
  const line = token("--line") || "white";
  const dark = token("--halo") || "black";
  // How much of the tin is there, how far the rows slide, and how hard one pushes on what doesn't move.
  const alloy = which === "tin" ? soft(4.6, 5.4, t) * (1 - soft(10.3, 11, t)) : 1;
  const slide =
    which === "tin"
      ? soft(1, 2.6, t) * (1 - soft(3.8, 4.4, t))
      : which === "cool"
        ? soft(4.8, 6.4, t) * (1 - soft(8.6, 9.3, t))
        : 0;
  const push =
    which === "tin" ? soft(6.2, 6.8, t) * (1 - soft(9, 9.6, t)) : soft(4.6, 5.2, t) * (1 - soft(8, 8.6, t));
  const back = which === "hammer" ? soft(8.8, 9.5, t) : 0;

  c.save();
  c.translate(SIZE.wide / 2, GLASS + 8);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.arc(0, 0, GLASS, 0, 7);
  c.save();
  c.clip();
  c.fillStyle = dark;
  // The world behind it would be seen through one layer.
  for (let i = 0; i < 3; i++) c.fill();
  c.strokeStyle = token("--metal-line") || "black";
  c.lineWidth = 2;
  // What doesn't slide shakes.
  const held = which === "cool" ? 0 : push;
  const shakes = calm ? 0 : held * Math.sin(t * 15) * 1.5;
  const atoms: Atom[] = [];
  for (let row = -5; row <= 5; row++)
    for (let place = -8; place <= 5; place++) {
      const [x, y] = [(place * 2 + (Math.abs(row) % 2)) * R, row * HIGH + 6];
      const over = row < 0;
      const steps = over ? slide * 2 * R * (which === "cool" ? 1 : 1 + Math.floor((-row - 1) / 2)) : 0;
      const [dx, dy] = which === "hammer" ? tangled(x, y, t) : [0, 0];
      let [bx, by] = [0, 0];
      // A large atom pushes its neighbours aside.
      for (const [r, p] of TIN) {
        const [ax, ay] = [x - (p * 2 + (Math.abs(r) % 2)) * R, y - r * HIGH - 6];
        const far = Math.hypot(ax, ay);
        if (far < 1 || far > 44) continue;
        const much = alloy * 3.2 * (1 - far / 44);
        bx += (ax / far) * much;
        by += (ay / far) * much;
      }
      atoms.push({
        x: x + steps + dx * (1 - back) + bx + (over ? held * 1.6 + shakes : 0),
        y: y + dy * (1 - back) + by,
        tin: TIN.some(([r, p]) => r === row && p === place),
        mark: place === -1,
      });
    }
  if (which === "hammer" && t > (BLOWS[0] as number) && back < 1) apart(atoms);
  const shine = token("--metal-shine") || "transparent";
  const atom = ({ x, y, mark }: Atom, r: number, fill: string) => {
    ball(c, x, y, r, fill);
    if (mark) {
      c.fillStyle = shine;
      c.fill();
    }
    c.beginPath();
    c.arc(x - r * 0.3, y - r * 0.34, r * 0.36, 0, 7);
    c.fillStyle = shine;
    c.fill();
  };
  for (const a of atoms) if (!a.tin || alloy < 1) atom(a, R - 0.9, copper);
  c.globalAlpha = alloy;
  for (const a of atoms) if (a.tin && alloy > 0) atom(a, R * 1.16, tin);
  c.globalAlpha = 1;
  // A blow is a flash from above, for a moment.
  if (which === "hammer" && !calm)
    for (const at of BLOWS) {
      const k = t < at ? 0 : Math.exp(-(t - at) * 7);
      if (k < 0.02) continue;
      c.globalAlpha = k * 0.5;
      c.fillStyle = line;
      c.fillRect(-GLASS, -GLASS, 2 * GLASS, 2 * GLASS);
      c.globalAlpha = 1;
    }
  c.restore();
  c.strokeStyle = line;
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(0, 0, GLASS, 0, 7);
  c.stroke();
  // Where one pushes, and where the hammer comes down.
  c.lineWidth = 4;
  c.shadowColor = dark;
  c.shadowBlur = 6;
  const pushes = Math.max(push, which === "tin" ? soft(0.4, 1, t) * (1 - soft(2.9, 3.4, t)) : 0);
  const along = calm ? 0 : Math.sin(t * 4) * 3;
  c.globalAlpha = pushes;
  if (pushes) arrow(c, [-34 + along, -66], [34 + along, -66], 13);
  c.globalAlpha = 1;
  if (which === "hammer" && !calm)
    for (const at of BLOWS) {
      const k = soft(at - 0.45, at, t) * (1 - soft(at + 0.1, at + 0.4, t));
      c.globalAlpha = k;
      if (k) arrow(c, [0, -92 + 22 * k], [0, -62 + 22 * k], 13);
      c.globalAlpha = 1;
    }
  c.restore();
  letters(c, alloy > 0.5 ? LETTERS.bronze : LETTERS.copper, SIZE.wide / 2, SIZE.high - 15, 22);
}
