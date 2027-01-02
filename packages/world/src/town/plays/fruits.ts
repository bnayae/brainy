import * as T from "three";
import type { Craft } from "./craft";
import { chance, joined, toned } from "./inked";

// The fruit of the stands and the simple shapes that machines are put together from, each with one plain colour.

type At = readonly [x: number, y: number, z: number];
const put = (g: T.BufferGeometry, color: string, [x, y, z]: At, [a, b, c]: At = [0, 0, 0]) =>
  toned(g.rotateX(a).rotateY(b).rotateZ(c).translate(x, y, z), color);
export const block = (size: At, color: string, at: At, turn?: At) =>
  put(new T.BoxGeometry(...size), color, at, turn);
export const rod = (
  top: number,
  foot: number,
  high: number,
  color: string,
  at: At,
  turn?: At,
  open = false,
) => put(new T.CylinderGeometry(top, foot, high, 26, 1, open), color, at, turn);
export const ring = (wide: number, thick: number, color: string, at: At, turn?: At) =>
  put(new T.TorusGeometry(wide, thick, 7, 32), color, at, turn);
export const ball = (r: number, color: string, at: At, [n, m] = [20, 14] as readonly [number, number]) =>
  put(new T.SphereGeometry(r, n, m), color, at);
export const hose = (points: readonly At[], r: number, color: string, n = 20) =>
  toned(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), n, r, 8), color);
const leaf = (at: At, turn: At) =>
  put(new T.SphereGeometry(0.16, 7, 5).scale(1, 0.22, 0.5), "#4f9a3a", at, turn);

/** As wide as 1, with its stem up. */
/** `round`: how finely it is made. Where many lie together fewer are enough. */
export const orange = (round = 18) =>
  joined([
    ball(0.5, "#f58a1f", [0, 0, 0], [round, Math.round(round * 0.66)]),
    leaf([0.15, 0.53, 0], [0, 0, 0.25]),
    put(new T.CylinderGeometry(0.05, 0.07, 0.05, 6), "#3e5a22", [0, 0.5, 0]),
  ]);
const APPLE = [
  [0.02, -0.4],
  [0.13, -0.46],
  [0.3, -0.42],
  [0.43, -0.24],
  [0.5, 0.06],
  [0.47, 0.28],
  [0.34, 0.43],
  [0.18, 0.45],
  [0.06, 0.38],
  [0, 0.33],
] as const;
const lathe = (points: readonly (readonly [number, number])[], n: number) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    n,
  );
const stem = () =>
  joined([
    hose(
      [
        [0, 0.33, 0],
        [0.02, 0.5, 0],
        [0.07, 0.6, 0],
      ],
      0.024,
      "#4a2d17",
      4,
    ),
    leaf([0.17, 0.53, 0], [0, 0, 0.3]),
  ]);
/** An apple, as wide as 1, with its stem up. Its skin is painted with `blush`. `round`: how smooth it is. */
export const apple = (round = 12) => {
  const side = new T.SplineCurve(APPLE.map(([r, y]) => new T.Vector2(r, y))).getPoints(round > 20 ? 30 : 9);
  return joined([
    toned(
      lathe(
        side.map(({ x, y }) => [Math.max(0, x), y] as const),
        round,
      ),
      "#ffffff",
    ),
    stem(),
  ]);
};
/** Half of it, cut across the middle: with its cut side up, and the rest of it under that. */
export const appleHalf = () =>
  toned(
    lathe(
      APPLE.slice(0, 5).map(([r, y]) => [r, y - 0.06]),
      30,
    ),
    "#ffffff",
  );
/**
 * Red skin with fine streaks, and one cheek that the sun made yellow: whichever side of it one sees, no two look alike.
 * What is at the left of the sheet is the stem, which has a colour of its own.
 */
export function blush(craft: Craft): T.Texture {
  const [w, h] = [512, 128];
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [w, h];
  const c = canvas.getContext("2d");
  if (c) {
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [
      [0, "#d9ae45"],
      [0.12, "#c9452c"],
      [0.5, "#b92427"],
      [0.84, "#c03428"],
      [1, "#cf9a43"],
    ] as const)
      g.addColorStop(at, color);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w * 0.6, h * 0.5);
    c.scale(1.5, 1);
    const cheek = c.createRadialGradient(0, 0, 0, 0, 0, h * 0.62);
    for (const [at, color] of [
      [0, "rgba(240, 190, 78, 0.95)"],
      [0.45, "rgba(232, 150, 60, 0.7)"],
      [1, "rgba(200, 70, 45, 0)"],
    ] as const)
      cheek.addColorStop(at, color);
    c.fillStyle = cheek;
    c.fillRect(-w, -h, w * 2, h * 2);
    c.restore();
    c.lineCap = "round";
    for (let i = 0; i < 190; i++) {
      const x = (i * 53.7) % w;
      const from = 6 + 62 * chance(i);
      c.strokeStyle = i % 2 ? "rgba(248, 178, 92, 0.17)" : "rgba(128, 12, 26, 0.24)";
      c.lineWidth = 1 + chance(i + 9) * 2;
      c.beginPath();
      c.moveTo(x, from);
      c.lineTo(x + 3 * Math.sin(i * 2), from + 16 + 34 * chance(i + 40));
      c.stroke();
    }
    c.fillStyle = "rgba(255, 226, 168, 0.55)";
    for (let i = 0; i < 110; i++) c.fillRect((i * 37.3) % w, 18 + ((i * 17.9) % (h - 36)), 1.9, 1.6);
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  return map;
}
/** An apple that was cut across: five seeds, each in its own small room, and together they are a star. */
export function starred(craft: Craft): T.Texture {
  const W = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = W;
  const c = canvas.getContext("2d");
  if (c) {
    const m = W / 2;
    const round = (r: number, color: string | CanvasGradient) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(m, m, r * m, 0, 7);
      c.fill();
    };
    c.fillStyle = "#c9242b";
    c.fillRect(0, 0, W, W);
    const pale = c.createRadialGradient(m * 0.85, m * 0.8, 0, m, m, m * 0.95);
    for (const [at, color] of [
      [0, "#fffbe9"],
      [0.6, "#fdf1cd"],
      [1, "#f2dc9f"],
    ] as const)
      pale.addColorStop(at, color);
    round(0.955, pale);
    // A thin green line of veins goes around the core.
    c.strokeStyle = "rgb(150 170 70 / 0.55)";
    c.lineWidth = 2.4;
    c.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2 - Math.PI / 2;
      const r = m * (0.56 + 0.055 * Math.cos(a * 5 + (Math.PI / 2) * 5));
      c.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
    }
    c.stroke();
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(m, m);
      c.rotate((i / 5) * Math.PI * 2);
      // The room, which ends in a point, and the seed in it.
      c.beginPath();
      c.moveTo(0, -m * 0.07);
      c.bezierCurveTo(m * 0.17, -m * 0.16, m * 0.13, -m * 0.34, 0, -m * 0.48);
      c.bezierCurveTo(-m * 0.13, -m * 0.34, -m * 0.17, -m * 0.16, 0, -m * 0.07);
      c.fillStyle = "#dcb76c";
      c.fill();
      c.strokeStyle = "#a9793a";
      c.lineWidth = 2.6;
      c.stroke();
      c.beginPath();
      c.moveTo(0, -m * 0.125);
      c.bezierCurveTo(m * 0.1, -m * 0.17, m * 0.085, -m * 0.3, 0, -m * 0.37);
      c.bezierCurveTo(-m * 0.085, -m * 0.3, -m * 0.1, -m * 0.17, 0, -m * 0.125);
      c.fillStyle = "#4a2413";
      c.fill();
      c.beginPath();
      c.ellipse(-m * 0.025, -m * 0.24, m * 0.014, m * 0.055, 0.15, 0, 7);
      c.fillStyle = "rgb(255 220 170 / 0.55)";
      c.fill();
      c.restore();
    }
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}
const BERRY = [
  [0, -0.58],
  [0.09, -0.55],
  [0.22, -0.41],
  [0.37, -0.15],
  [0.48, 0.12],
  [0.47, 0.3],
  [0.34, 0.41],
  [0.14, 0.43],
  [0, 0.42],
] as const;
/** The green star on top of it, a little bent, and its short stem. */
const star = () =>
  joined([
    ...Array.from({ length: 7 }, (_, i) =>
      put(
        new T.SphereGeometry(0.2, 7, 4).scale(1, 0.16, 0.42).rotateZ(-0.42).translate(0.2, 0.44, 0),
        i % 2 ? "#4f9a3a" : "#64ad47",
        [0, 0, 0],
        [0, (i / 7) * Math.PI * 2, 0],
      ),
    ),
    put(new T.CylinderGeometry(0.022, 0.03, 0.2, 5), "#6a9a45", [0.02, 0.54, 0], [0, 0, -0.25]),
  ]);
/** So much of the sheet, at its left, is for what has a colour of its own. */
const OWN = 0.08;
const onSheet = (g: T.BufferGeometry, skin: boolean) => {
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, skin ? OWN + uv.getX(i) * (1 - OWN) : OWN * 0.4, skin ? uv.getY(i) : 0.5);
  return g;
};
/** A strawberry, as wide as 1, with its leaves up. Its skin is painted with `seeded`. */
export const berry = (round = 11) =>
  joined([
    onSheet(
      toned(
        lathe(
          new T.SplineCurve(BERRY.map(([r, y]) => new T.Vector2(r, y)))
            .getPoints(round > 20 ? 26 : 9)
            .map(({ x, y }) => [Math.max(0, x), y] as const),
          round,
        ),
        "#ffffff",
      ),
      true,
    ),
    onSheet(star(), false),
  ]);
/** What is left of it when it was eaten. */
export const green = () => star();
/** What one dips it into stays on it, up to a soft edge. */
export const coat = () =>
  toned(
    lathe(
      [
        ...new T.SplineCurve(BERRY.slice(0, 6).map(([r, y]) => new T.Vector2(r, y)))
          .getPoints(12)
          .map(({ x, y }) => [Math.max(0, x) * 1.045 + 0.006, y - 0.012] as const),
        [0.44, 0.32] as const,
      ],
      24,
    ),
    "#4a2413",
  );
/** Red skin, paler at its shoulders, and its seeds in rows that are moved by half. */
export function seeded(craft: Craft): T.Texture {
  const [w, h] = [256, 128];
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [w, h];
  const c = canvas.getContext("2d");
  if (c) {
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [
      [0, "#f0a890"],
      [0.16, "#ea4a42"],
      [0.5, "#dd2733"],
      [1, "#c0182c"],
    ] as const)
      g.addColorStop(at, color);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const rows = 6;
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < 11; i++) {
        const x = w * (OWN + ((i + (r % 2) / 2 + 0.25) / 11) * (1 - OWN));
        const y = h * (0.2 + (r / rows) * 0.76);
        c.fillStyle = "rgb(110 6 22 / 0.55)";
        c.beginPath();
        c.ellipse(x, y + 1, 4.2, 4.6, 0, 0, 7);
        c.fill();
        c.fillStyle = "#f7d978";
        c.beginPath();
        c.ellipse(x, y, 2.3, 3.2, 0, 0, 7);
        c.fill();
      }
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, w * OWN, h);
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  return map;
}
/** The stripes around a watermelon. */
export function stripes(craft: Craft): T.Texture {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [256, 128];
  const c = canvas.getContext("2d");
  if (c) {
    c.fillStyle = "#3f9a45";
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = "#1f5f2e";
    for (let i = 0; i < 9; i++) {
      const x = ((i + 0.5) * 256) / 9;
      const side = (y: number, s: number) => x + s * 7 + Math.sin(y * 0.22 + i * (1 + s)) * 3.5;
      c.beginPath();
      for (let y = 0; y <= 128; y += 8) c.lineTo(side(y, -1), y);
      for (let y = 128; y >= 0; y -= 8) c.lineTo(side(y, 1), y);
      c.fill();
    }
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  return map;
}
/** A whole watermelon. Its skin is painted with the stripes. */
export const melon = (round = 22) =>
  toned(new T.SphereGeometry(0.5, round, Math.round(round * 0.64)).rotateZ(0.5), "#ffffff");

// What a fruit as wide as 1 is cut into. A half lies with its cut side up, and a quarter lies on its skin with its edge up.
// The quarters are the halves cut along x: one of them turned back by an eighth, and the other one forward.

export const peel = (color: string) =>
  toned(new T.SphereGeometry(0.5, 28, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), color);
export const face = () =>
  toned(new T.CircleGeometry(0.496, 34).rotateX(-Math.PI / 2).translate(0, 0.002, 0), "#ffffff");
export const quarter = () =>
  toned(
    new T.SphereGeometry(0.5, 9, 24, 0, Math.PI / 2, 0, Math.PI)
      .rotateY(Math.PI / 4)
      .rotateZ(Math.PI / 2)
      .rotateX(Math.PI / 2),
    "#ffffff",
  );
export const sides = () => {
  const one = () =>
    new T.CircleGeometry(0.496, 26, Math.PI, Math.PI).rotateX(-Math.PI / 4).translate(0, 0.0015, 0.0015);
  return joined([toned(one(), "#ffffff"), toned(one().rotateY(Math.PI), "#ffffff")]);
};
/** What one bite takes out of the edge of a quarter: round pieces, each with its middle and how wide it is. */
export const bitten = [
  [-0.15, 0.03, 0, 0.13],
  [0.01, 0.01, 0.01, 0.165],
  [0.17, 0.03, 0, 0.125],
] as const;
/** The skin of an orange: small pits, and the green point where it hung. So one sees that it is turned. */
export function zest(craft: Craft): T.Texture {
  const [w, h] = [256, 64];
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [w, h];
  const c = canvas.getContext("2d");
  if (c) {
    c.fillStyle = "#f58a1f";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 340; i++) {
      const [x, y] = [(i * 97.3) % w, (i * 37.7 + 5 * Math.sin(i)) % h];
      c.fillStyle = i % 3 ? "rgb(196 88 10 / 0.42)" : "rgb(255 196 104 / 0.5)";
      c.beginPath();
      c.ellipse(x, y, 2.2 + Math.sin(i) * 0.7, 1.1, 0, 0, 7);
      c.fill();
    }
    // A lighter side.
    for (const x of [30, 150]) {
      c.fillStyle = "rgb(255 190 90 / 0.3)";
      c.fillRect(x, 0, 26, h);
    }
    c.fillStyle = "#4b7a2c";
    c.fillRect(0, h - 5, w, 5);
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  return map;
}
/** Half an orange as one sees it where it was cut. */
export function pulp(craft: Craft): T.Texture {
  const W = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = W;
  const c = canvas.getContext("2d");
  if (c) {
    const m = W / 2;
    const round = (r: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(m, m, r * m, 0, 7);
      c.fill();
    };
    c.fillStyle = "#f58a1f";
    c.fillRect(0, 0, W, W);
    round(0.93, "#ffefcb");
    const parts = 10;
    for (let i = 0; i < parts; i++) {
      const mid = ((i + 0.5) / parts) * Math.PI * 2;
      const half = Math.PI / parts - 0.045;
      const g = c.createRadialGradient(m, m, 0, m, m, m * 0.84);
      g.addColorStop(0, "#ffc65a");
      g.addColorStop(0.55, "#ffa62e");
      g.addColorStop(1, "#f58612");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(m + Math.cos(mid) * m * 0.1, m + Math.sin(mid) * m * 0.1);
      c.arc(m, m, m * 0.84, mid - half, mid + half);
      c.closePath();
      c.fill();
      // The small bags of juice in it.
      for (let k = 0; k < 7; k++) {
        const a = mid + half * 0.75 * Math.sin(k * 2.4 + i);
        const from = 0.24 + 0.07 * k;
        c.strokeStyle = k % 2 ? "rgb(255 236 170 / 0.55)" : "rgb(214 96 8 / 0.3)";
        c.lineWidth = 3.4;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(m + Math.cos(a) * from * m, m + Math.sin(a) * from * m);
        c.lineTo(m + Math.cos(a) * (from + 0.13) * m, m + Math.sin(a) * (from + 0.13) * m);
        c.stroke();
      }
    }
    round(0.07, "#ffefcb");
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}
/** What is red in a melon, where it was cut. */
export function flesh(craft: Craft): T.Texture {
  const W = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = W;
  const c = canvas.getContext("2d");
  if (c) {
    const m = W / 2;
    const round = (r: number, color: string | CanvasGradient) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(m, m, r * m, 0, 7);
      c.fill();
    };
    c.fillStyle = "#2f7a3a";
    c.fillRect(0, 0, W, W);
    round(0.965, "#8cc46c");
    round(0.93, "#dff0c0");
    const red = c.createRadialGradient(m * 0.86, m * 0.82, 0, m, m, m * 0.87);
    red.addColorStop(0, "#ff6a5c");
    red.addColorStop(0.45, "#ee4046");
    red.addColorStop(0.84, "#e23a45");
    red.addColorStop(0.93, "#f4808a");
    red.addColorStop(1, "#f9d3c4");
    round(0.87, red);
    // The flesh goes out from the middle in soft rays.
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      const from = 0.1 + 0.2 * Math.abs(Math.sin(i * 2.3));
      const to = 0.5 + 0.28 * Math.abs(Math.sin(i * 1.7));
      c.strokeStyle = i % 2 ? "rgb(255 190 176 / 0.2)" : "rgb(150 14 36 / 0.16)";
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(m + Math.cos(a) * from * m, m + Math.sin(a) * from * m);
      c.lineTo(m + Math.cos(a) * to * m, m + Math.sin(a) * to * m);
      c.stroke();
    }
    for (const [many, far, size] of [
      [6, 0.34, 8.5],
      [11, 0.62, 9.5],
    ] as const)
      for (let i = 0; i < many; i++) {
        const a = ((i + (many % 2) * 0.35) / many) * Math.PI * 2 + 0.08 * Math.sin(i * 5);
        const r = (far + 0.035 * Math.sin(i * 3.1)) * m;
        c.save();
        c.translate(m + Math.cos(a) * r, m + Math.sin(a) * r);
        c.rotate(a);
        // A drop that points to the middle.
        c.fillStyle = "#2a1013";
        c.beginPath();
        c.moveTo(-size * 1.25, 0);
        c.quadraticCurveTo(-size * 0.2, -size * 0.72, size * 0.7, -size * 0.5);
        c.quadraticCurveTo(size * 1.25, 0, size * 0.7, size * 0.5);
        c.quadraticCurveTo(-size * 0.2, size * 0.72, -size * 1.25, 0);
        c.fill();
        c.restore();
      }
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}
