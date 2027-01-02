import { bead, hueOfLink } from "./beads";
import { soft } from "./jelly";
import { sign } from "./paint";
import { SHAPES, type Shape } from "./shapes";

type Draw = CanvasRenderingContext2D;
const LIGHT = "#2fd0ff";
const GOLD = "#ffe08a";
const PALE = "#bdf1ff";
const DEEP = "#0c2b45";

const paths = new Map<Shape, Path2D>();
const pathOf = (id: Shape) => {
  const path = paths.get(id) ?? new Path2D(SHAPES[id]);
  paths.set(id, path);
  return path;
};
/** What our own shapes have inside: an eye, a mouth, gills, and the veins of the wings. */
const INSIDE: Partial<Record<Shape, (c: Draw) => void>> = {
  whale(c) {
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(484, 270);
    c.bezierCurveTo(446, 262, 410, 270, 384, 292);
    c.stroke();
    c.lineWidth = 6;
    for (const k of [0, 18, 36]) {
      c.beginPath();
      c.moveTo(330 - k, 318 - k * 0.1);
      c.quadraticCurveTo(380 - k, 314, 424 - k, 300);
      c.stroke();
    }
    c.beginPath();
    c.arc(374, 262, 8, 0, 7);
    c.fill();
  },
  tuna(c) {
    c.beginPath();
    c.arc(440, 250, 9, 0, 7);
    c.fill();
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(396, 218);
    c.quadraticCurveTo(376, 262, 396, 304);
    c.moveTo(370, 268);
    c.lineTo(290, 276);
    c.stroke();
  },
  moth(c) {
    c.lineWidth = 8;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(256 + s * 30, 228);
      c.quadraticCurveTo(256 + s * 110, 190, 256 + s * 176, 130);
      c.moveTo(256 + s * 40, 300);
      c.quadraticCurveTo(256 + s * 90, 330, 256 + s * 130, 372);
      c.stroke();
      c.beginPath();
      c.arc(256 + s * 132, 226, 17, 0, 7);
      c.fill();
    }
  },
};
/** A living thing in light. `x` and `y` are its middle. */
export function being(c: Draw, id: Shape, x: number, y: number, size: number, glow?: string, flat = false) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 512, size / 512);
  const g = c.createLinearGradient(0, 60, 0, 450);
  g.addColorStop(0, flat ? "#ffffff" : "#f4feff");
  g.addColorStop(1, flat ? "#e8f6ff" : "#63d3ee");
  c.fillStyle = g;
  if (glow) {
    c.shadowColor = glow;
    c.shadowBlur = size * 0.09;
  }
  c.fill(pathOf(id));
  c.shadowBlur = 0;
  c.fillStyle = c.strokeStyle = flat ? "#1b6b78" : DEEP;
  c.lineCap = "round";
  INSIDE[id]?.(c);
  c.restore();
}
/** It in a circle on the ground. */
export const beingOnGround = (id: Shape) => (c: Draw, size: number) =>
  being(c, id, size / 2, size * 0.5, size * 0.64, undefined, true);

const say = (c: Draw, text: string, x: number, y: number, size: number, hue: string = sign.text) => {
  c.save();
  c.direction = /[֐-׿]/.test(text) ? "rtl" : "ltr";
  c.textAlign = "center";
  c.textBaseline = "middle";
  soft(c, text, x, y, size, hue);
  c.restore();
};
type Point = readonly [x: number, y: number];
function branch(
  c: Draw,
  from: Point,
  curves: readonly (readonly [Point, Point, Point])[],
  hue: string,
  wide: number,
) {
  c.strokeStyle = hue;
  c.lineWidth = wide;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  c.moveTo(...from);
  for (const [a, b, to] of curves) c.bezierCurveTo(...a, ...b, ...to);
  c.stroke();
}
const LINKS = "SYGHLWVKETPNDAQ";
const linkAt = (i: number) => LINKS[i % LINKS.length] ?? "S";
/** Always the same for the same two, and it looks like chance. */
const chance = (of: string) => {
  let n = 7;
  for (const l of of) n = (n * 31 + l.charCodeAt(0)) % 2147483647;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
/** Places around the ring, as many as there are differences. Only how many is true: which ones isn't known here. */
export function placesOf(many: number, all: number, of: string): number[] {
  const next = chance(of);
  return Array.from({ length: many }, (_, i) => Math.floor(((i + 0.1 + 0.8 * next()) * all) / many));
}
/** Chains as rings, one link beside the other. What is another one shines. */
function rings(
  c: Draw,
  r: number,
  all: number,
  marked: readonly number[],
  far: readonly number[],
  small = 1,
) {
  for (let i = 0; i < all; i++) {
    const k = marked.indexOf(i);
    const turn = -Math.PI / 2 + ((i + 0.5) / all) * 2 * Math.PI;
    far.forEach((q, row) => {
      const [x, y] = [Math.cos(turn) * r * q, Math.sin(turn) * r * q];
      c.beginPath();
      if (k < 0) {
        c.fillStyle = "rgba(168,216,238,.72)";
        c.arc(x, y, r * 0.0215 * small, 0, 7);
        c.fill();
        return;
      }
      c.save();
      c.fillStyle = hueOfLink(linkAt(k * 4 + row * 3 + 1));
      c.shadowColor = GOLD;
      c.shadowBlur = r * 0.07;
      c.arc(x, y, r * 0.038 * small, 0, 7);
      c.fill();
      c.fill();
      c.shadowBlur = 0;
      c.lineWidth = r * 0.009;
      c.strokeStyle = "#ffffff";
      c.stroke();
      c.restore();
    });
  }
}

/** What one sees of who is close to whom. */
export type KinPicture =
  | { see: "ask"; who: Shape; two: readonly [Shape, Shape] }
  | { see: "near"; who: Shape; other: Shape }
  | { see: "count"; who: Shape; other: Shape; many: number; of: number; says: string }
  | { see: "tree"; who: Shape; near: Shape; far: Shape; many: readonly [number, number]; lights: number }
  | { see: "protein"; who: Shape; of: number; says: string }
  | { see: "time" }
  | { see: "sure" };

const PAINTS: { [K in KinPicture["see"]]: (c: Draw, r: number, p: Extract<KinPicture, { see: K }>) => void } =
  {
    ask(c, r, { who, two }) {
      const high = who === "penguin";
      being(c, who, 0, -r * (high ? 0.38 : 0.33), r * (high ? 1 : 1.16), LIGHT);
      c.save();
      c.setLineDash([r * 0.015, r * 0.07]);
      c.globalAlpha = 0.85;
      for (const s of [-1, 1])
        branch(
          c,
          [s * r * 0.2, r * 0.12],
          [
            [
              [s * r * 0.24, r * 0.2],
              [s * r * 0.32, r * 0.18],
              [s * r * 0.37, r * 0.27],
            ],
          ],
          PALE,
          r * 0.028,
        );
      c.restore();
      two.forEach((id, i) => {
        being(c, id, (i ? 1 : -1) * r * 0.42, r * 0.53, r * 0.58);
      });
      say(c, "?", 0, r * 0.46, r * 0.27);
    },
    near(c, r, { who, other }) {
      being(c, who, 0, -r * 0.64, r * 0.5, LIGHT);
      being(c, other, 0, r * 0.66, r * 0.46);
      const each = r * 0.34;
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * each;
        if (i === 2) {
          c.fillStyle = "rgba(255,224,138,.2)";
          c.strokeStyle = GOLD;
          c.lineWidth = r * 0.016;
          c.beginPath();
          c.roundRect(x - r * 0.17, -r * 0.4, r * 0.34, r * 0.8, r * 0.09);
          c.fill();
          c.stroke();
        }
        if (i < 4) {
          c.strokeStyle = "rgba(255,255,255,.4)";
          c.lineWidth = r * 0.024;
          c.beginPath();
          for (const y of [-0.2, 0.2]) {
            c.moveTo(x, r * y);
            c.lineTo(x + each, r * y);
          }
          c.stroke();
        }
      }
      [..."NAVGF"].forEach((link, i) => {
        bead(c, (i - 2) * each, -r * 0.2, r * 0.135, hueOfLink(link));
        bead(c, (i - 2) * each, r * 0.2, r * 0.135, hueOfLink(i === 2 ? "Y" : link));
      });
    },
    count(c, r, { who, other, many, of, says }) {
      rings(c, r, of, placesOf(many, of, `${who}${other}`), [0.865, 0.775]);
      being(c, who, 0, -r * 0.4, r * 0.6, LIGHT);
      being(c, other, 0, r * 0.45, r * 0.5);
      say(c, `${many}`, 0, -r * 0.02, r * 0.34);
      say(c, says, 0, r * 0.17, r * 0.135);
    },
    tree(c, r, { who, near, far, many, lights }) {
      const [low, high]: [Point, Point] = [
        [0, r * 0.42],
        [r * 0.3, -r * 0.02],
      ];
      c.save();
      c.shadowColor = LIGHT;
      c.shadowBlur = r * 0.1;
      branch(c, [0, r * 0.84], [[[0, r * 0.7], [0, r * 0.6], low]], PALE, r * 0.055);
      branch(
        c,
        low,
        [
          [
            [-r * 0.1, r * 0.1],
            [-r * 0.56, r * 0.2],
            [-r * 0.58, -r * 0.18],
          ],
        ],
        PALE,
        r * 0.04,
      );
      c.shadowColor = GOLD;
      branch(c, low, [[[r * 0.1, r * 0.2], [r * 0.3, r * 0.2], high]], GOLD, r * 0.048);
      branch(
        c,
        high,
        [
          [
            [r * 0.28, -r * 0.14],
            [r * 0.02, -r * 0.1],
            [0, -r * 0.26],
          ],
        ],
        GOLD,
        r * 0.04,
      );
      branch(
        c,
        high,
        [
          [
            [r * 0.34, -r * 0.14],
            [r * 0.58, -r * 0.08],
            [r * 0.59, -r * 0.2],
          ],
        ],
        GOLD,
        r * 0.04,
      );
      c.restore();
      for (const [x, y] of [low, high]) {
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(x, y, r * 0.05, 0, 7);
        c.fill();
      }
      being(c, far, -r * 0.56, -r * 0.41, r * 0.44);
      being(c, who, 0, -r * 0.5, r * 0.5, GOLD);
      being(c, near, r * 0.57, -r * 0.41, r * 0.42);
      say(c, `${many[1]}`, -r * 0.33, r * 0.33, r * 0.17);
      say(c, `${many[0]}`, r * 0.5, r * 0.09, r * 0.17);
      // Small lights rise around the two that found each other, and never the same ones.
      const next = chance(`${who}${near}${lights}`);
      for (let i = 0; i < 9 + lights * 5; i++) {
        const [x, y, size] = [
          r * (-0.12 + 0.9 * next()),
          r * (0.3 - 1.1 * next()),
          r * (0.008 + 0.012 * next()),
        ];
        if (Math.hypot(x, y) > r * 0.86) continue;
        c.save();
        c.globalAlpha = 0.5 + 0.5 * next();
        c.fillStyle = c.shadowColor = ["#ffe08a", "#8ff3ff", "#ffffff"][Math.floor(next() * 3)] ?? GOLD;
        c.shadowBlur = size * 5;
        c.beginPath();
        c.arc(x, y, size, 0, 7);
        c.fill();
        c.restore();
      }
    },
    protein(c, r, { who, of, says }) {
      for (let i = 0; i < of; i++) {
        const turn = -Math.PI / 2 + ((i + 0.5) / of) * 2 * Math.PI;
        const far = r * (0.79 + 0.055 * Math.sin(i * 1.05));
        bead(c, Math.cos(turn) * far, Math.sin(turn) * far, r * 0.034, hueOfLink(linkAt(i * 7 + (i >> 2))));
      }
      being(c, who, 0, -r * 0.2, r * 0.78, LIGHT);
      say(c, `${of}`, 0, r * 0.28, r * 0.3);
      say(c, says, 0, r * 0.47, r * 0.135);
    },
    time(c, r) {
      c.save();
      c.shadowColor = LIGHT;
      c.shadowBlur = r * 0.08;
      const from: Point = [0, r * 0.74];
      for (const s of [-1, 1])
        branch(
          c,
          from,
          [
            [
              [s * r * 0.05, r * 0.2],
              [s * r * 0.5, r * 0.1],
              [s * r * 0.56, -r * 0.7],
            ],
          ],
          PALE,
          r * 0.045,
        );
      c.restore();
      // The further from where they parted, the more new ones came in on both sides.
      for (const s of [-1, 1])
        for (let i = 1; i <= 6; i++) {
          const t = 0.24 + (i / 6) * 0.72;
          const u = 1 - t;
          const x = 3 * u * u * t * s * 0.05 + 3 * u * t * t * s * 0.5 + t ** 3 * s * 0.56;
          const y = u ** 3 * 0.74 + 3 * u * u * t * 0.2 + 3 * u * t * t * 0.1 - t ** 3 * 0.7;
          bead(c, x * r, y * r, r * 0.07, hueOfLink(linkAt(i * 3 + (s > 0 ? 7 : 0))), GOLD);
        }
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(...from, r * 0.055, 0, 7);
      c.fill();
    },
    sure(c, r) {
      const all: [x: number, y: number, large: number, of: number, many: number][] = [
        [0, -0.4, 0.46, 46, 2],
        [-0.44, 0.34, 0.42, 40, 3],
        [0.44, 0.34, 0.42, 52, 2],
      ];
      for (const [x, y, large, of, many] of all) {
        c.save();
        c.translate(x * r, y * r);
        rings(c, r * large, of, placesOf(many, of, `${of}`), [0.86, 0.68], 2);
        c.strokeStyle = GOLD;
        c.lineWidth = r * 0.035;
        c.lineCap = c.lineJoin = "round";
        c.beginPath();
        c.moveTo(-r * 0.1 * 1.1, r * 0.005);
        c.lineTo(-r * 0.03, r * 0.08);
        c.lineTo(r * 0.12, -r * 0.08);
        c.stroke();
        c.restore();
      }
    },
  };
/** Zero is the middle of the glass, and `r` goes from there to its edge. */
export const paintKin = (c: Draw, r: number, picture: KinPicture) =>
  (PAINTS[picture.see] as (c: Draw, r: number, p: KinPicture) => void)(c, r, picture);
