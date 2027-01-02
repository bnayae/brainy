import type { Paint } from "@brainy/game-sdk";
import { arrow, behind, INK, type Ink, mix, shade, soft, words } from "@brainy/ui/cards/paint";

type Metal = readonly [body: string, light: string, dark: string];
const COPPER: Metal = ["#d9714f", "#ffc1a0", "#7c3220"];
const TIN: Metal = ["#b9c4d2", "#ffffff", "#5e6b80"];
const [CU, SN] = ["#ff9f7a", "#dbe6f5"];
const ROUND = Math.PI * 2;
/** An atom of copper, and how high one row stands over the other. */
const R = 13.2;
const HIGH = R * Math.sqrt(3);
/** The glass that one looks through. */
const GLASS = { x: 166, y: 186, r: 100 };
/** Where the tin is: the row, and the place in it. */
const BIG = [
  [-1, 0],
  [1, 2],
  [-3, -2],
  [2, -3],
] as const;
/** All of it begins again after so many seconds. */
const LONG = 10;

function atom(x: Ink, a: number, b: number, r: number, [body, light, dark]: Metal) {
  const g = x.createRadialGradient(a - r * 0.35, b - r * 0.4, r * 0.1, a, b, r);
  g.addColorStop(0, light);
  g.addColorStop(0.45, body);
  g.addColorStop(0.5, body);
  g.addColorStop(1, dark);
  x.fillStyle = g;
  x.beginPath();
  x.arc(a, b, r, 0, ROUND);
  x.fill();
  x.lineWidth = Math.max(0.9, r * 0.11);
  x.strokeStyle = INK;
  x.stroke();
}
function glass(x: Ink, inside: () => void) {
  const { x: cx, y: cy, r } = GLASS;
  x.save();
  x.beginPath();
  x.arc(cx, cy, r, 0, ROUND);
  x.clip();
  const g = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
  g.addColorStop(0, "#14284a");
  g.addColorStop(1, "#070f22");
  x.fillStyle = g;
  x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  inside();
  x.restore();
  x.lineWidth = 5;
  x.strokeStyle = "#a9cdfb";
  x.beginPath();
  x.arc(cx, cy, r, 0, ROUND);
  x.stroke();
  x.lineWidth = 1.6;
  x.strokeStyle = "rgba(255, 255, 255, 0.55)";
  x.beginPath();
  x.arc(cx, cy, r - 7, 3.5, 4.3);
  x.stroke();
}
const placeOf = (row: number, at: number) =>
  [GLASS.x + (at * 2 + (Math.abs(row) % 2)) * R, GLASS.y + row * HIGH + 6] as const;

let back: HTMLCanvasElement | undefined;
const under = (x: Ink, picture: HTMLImageElement) => {
  back ??= behind(picture);
  x.drawImage(back, 0, 0);
};

/** Rows of copper that slide over each other, and a large atom of tin between them that stops them. */
const rows: Paint = (x, t, calm, picture) => {
  under(x, picture);
  const now = calm ? 7.4 : t % LONG;
  const slides = soft(0.9, 2.3, now) * (1 - soft(3.4, 3.9, now));
  const tin = soft(4, 4.8, now) * (1 - soft(9.4, 10, now));
  const push = soft(5.4, 6, now) * (1 - soft(8.6, 9.2, now));
  glass(x, () => {
    for (let row = -4; row <= 4; row++) {
      const upper = row < 0;
      // With the tin in them they only tremble.
      const moved = upper
        ? slides * 2 * R * (1 + Math.floor((-row - 1) / 2)) + push * (1.8 + 1.4 * Math.sin(t * 13))
        : 0;
      for (let at = -8; at <= 8; at++) {
        const [px, b] = placeOf(row, at);
        const a = px + moved;
        // Around a large one the others are pressed aside.
        let [dx, dy] = [0, 0];
        for (const [r, c] of BIG) {
          const [ax, ay] = placeOf(r, c);
          const far = Math.hypot(a - ax, b - ay);
          if (far <= 1 || far >= 48) continue;
          const by = (tin * 3.4 * (1 - far / 48)) / far;
          dx += (a - ax) * by;
          dy += (b - ay) * by;
        }
        const here = BIG.some(([r, c]) => r === row && c === at) ? tin : 0;
        if (here < 1) atom(x, a + dx, b + dy, R - 0.8, COPPER);
        if (here > 0) {
          x.globalAlpha = here;
          atom(x, a + dx, b + dy - 70 * (1 - here), R * 1.2, TIN);
          x.globalAlpha = 1;
        }
      }
    }
  });
  const pushed = Math.max(soft(0.3, 0.9, now) * (1 - soft(2.4, 2.9, now)), push);
  x.globalAlpha = pushed;
  if (pushed) arrow(x, [122, 72], [200 + 5 * Math.sin(t * 4), 72]);
  x.globalAlpha = 1;
  shade(x);
  words(x, "Cu", [GLASS.x - 22, 306], 19, CU, true);
  x.globalAlpha = tin;
  words(x, "Sn", [GLASS.x + 22, 306], 19, SN, true);
  x.globalAlpha = 1;
};
export default rows;

/** What it is made of: much copper and a little tin come together. */
export const mixture: Paint = (x, t, calm, picture) => {
  under(x, picture);
  const now = t % 7;
  const near = calm ? 0 : soft(2.2, 3.4, now) * (1 - soft(6, 7, now));
  const [copper, tin, high] = [mix(224, 180, near), mix(104, 148, near), 166];
  for (const [dx, dy] of [
    [-16, 8],
    [16, 8],
    [0, -18],
  ] as const)
    atom(x, copper + dx, high + dy, 17, COPPER);
  atom(x, tin, high + mix(0, 6, near), 20.5, TIN);
  shade(x);
  const apart = 1 - near;
  x.globalAlpha = apart;
  words(x, "+", [162, high], 30);
  for (const [name, sign, at, colour] of [
    ["נחושת", "Cu", 224, CU],
    ["בדיל", "Sn", 104, SN],
  ] as const) {
    words(x, name, [at, 214], 18);
    words(x, sign, [at, 236], 18, colour, true);
  }
  x.globalAlpha = near;
  words(x, "ברונזה", [164, 214], 18);
  words(x, "Cu, Sn", [164, 236], 18, CU, true);
  x.globalAlpha = 1;
};
