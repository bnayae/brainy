import * as T from "three";
import type { Craft } from "./craft";
import { joined, toned } from "./inked";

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
export const orange = () =>
  joined([
    ball(0.5, "#f58a1f", [0, 0, 0], [18, 12]),
    leaf([0.15, 0.53, 0], [0, 0, 0.25]),
    put(new T.CylinderGeometry(0.05, 0.07, 0.05, 6), "#3e5a22", [0, 0.5, 0]),
  ]);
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
/** A whole watermelon, or a half of it whose red side looks to the right. Its skin is painted with the stripes. */
export const melon = (half = false) =>
  toned(
    new T.SphereGeometry(0.5, half ? 20 : 22, half ? 8 : 14, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI)
      .rotateZ(half ? Math.PI / 2 : 0.5)
      .scale(1, half ? 1 : 1, 1),
    "#ffffff",
  );
/** The red side of a half: a flat round sheet that looks to the right, and what is painted on it. */
export const inside = () =>
  toned(new T.CircleGeometry(0.492, 30).rotateY(Math.PI / 2).translate(0.012, 0, 0), "#ffffff");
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
