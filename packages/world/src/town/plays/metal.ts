import * as T from "three";
import type { Craft } from "./craft";
import { toned } from "./inked";

// What the machines of the market are made of: one sheet with worn steel, brass, wood, old paint and cast iron, as the
// streets are painted. Every part of a machine takes its piece of the sheet, so the whole of it is still drawn in one go.

type At = readonly [x: number, y: number, z: number];
export type Stuff = "steel" | "brass" | "wood" | "paint" | "iron" | "sign";
const SIDE = 256;
/** Where each lies on the sheet, in squares from the left and from the top. */
const PLACE: Readonly<Record<Stuff, readonly [x: number, y: number]>> = {
  steel: [0, 0],
  brass: [1, 0],
  wood: [2, 0],
  paint: [0, 1],
  iron: [1, 1],
  sign: [2, 1],
};
type Pen = CanvasRenderingContext2D;
/** The same wear every time. */
const chance = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const rise = (c: Pen, stops: readonly [at: number, color: string][], across = false) => {
  const g = across ? c.createLinearGradient(0, 0, SIDE, 0) : c.createLinearGradient(0, 0, 0, SIDE);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, SIDE, SIDE);
};
const scratches = (c: Pen, rnd: () => number, many: number, color: string, long = 60, wide = 1.2) => {
  c.strokeStyle = color;
  c.lineCap = "round";
  for (let i = 0; i < many; i++) {
    const [x, y, l] = [rnd() * SIDE, rnd() * SIDE, (0.3 + rnd()) * long];
    c.globalAlpha = 0.25 + rnd() * 0.5;
    c.lineWidth = wide * (0.5 + rnd());
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + l / 2, y + (rnd() - 0.5) * 8, x + l, y + (rnd() - 0.5) * 6);
    c.stroke();
  }
  c.globalAlpha = 1;
};
/** Soft spots, for rust, soot and worn paint. */
const spots = (
  c: Pen,
  rnd: () => number,
  many: number,
  color: string,
  size: number,
  at: () => [number, number],
) => {
  for (let i = 0; i < many; i++) {
    const [x, y] = at();
    const r = size * (0.35 + rnd());
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, `${color.slice(0, 7)}00`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
};
const edge = (rnd: () => number): [number, number] => {
  const t = rnd() * SIDE;
  return rnd() < 0.6 ? [t, SIDE - rnd() * 22] : [rnd() < 0.5 ? rnd() * 14 : SIDE - rnd() * 14, t];
};
/** Screws in a line, each with its light and its shade. */
const screws = (c: Pen, y: number, many: number, r: number) => {
  for (let i = 0; i < many; i++) {
    const x = ((i + 0.5) * SIDE) / many;
    for (const [d, color] of [
      [2.5, "#1c222c"],
      [0, "#8d99a6"],
      [-1.5, "#d9e2e8"],
    ] as const) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y + d, d < 0 ? r * 0.55 : r, 0, 7);
      c.fill();
    }
  }
};
const PAINTS: Readonly<Record<Stuff, (c: Pen) => void>> = {
  steel(c) {
    const rnd = chance(11);
    rise(c, [
      [0, "#f0cf9c"],
      [0.1, "#a9b3ba"],
      [0.42, "#7a8a99"],
      [0.8, "#55657a"],
      [1, "#3d4859"],
    ]);
    // A soft light goes over it aslant.
    c.save();
    c.translate(70, -40);
    c.rotate(0.35);
    c.fillStyle = "rgb(255 248 232 / 0.3)";
    c.fillRect(0, 0, 34, 420);
    c.fillStyle = "rgb(255 248 232 / 0.16)";
    c.fillRect(46, 0, 12, 420);
    c.restore();
    scratches(c, rnd, 46, "#eef3f5", 70);
    scratches(c, rnd, 40, "#3a4656", 60);
    spots(c, rnd, 26, "#8a4f2acc", 15, () => edge(rnd));
    spots(c, rnd, 10, "#2c3340aa", 26, () => edge(rnd));
    screws(c, 18, 9, 5);
    screws(c, SIDE - 20, 9, 5);
  },
  brass(c) {
    const rnd = chance(23);
    rise(c, [
      [0, "#7a4a18"],
      [0.16, "#c98f34"],
      [0.34, "#ffe49a"],
      [0.44, "#f0bd54"],
      [0.7, "#b27728"],
      [1, "#6e4116"],
    ]);
    scratches(c, rnd, 40, "#fff0bc", 90);
    scratches(c, rnd, 30, "#5c3510", 70);
  },
  wood(c) {
    const rnd = chance(37);
    const boards = 3;
    for (let b = 0; b < boards; b++) {
      const [y, h] = [(b * SIDE) / boards, SIDE / boards];
      const g = c.createLinearGradient(0, y, 0, y + h);
      const hue = ["#a9652f", "#b8733a", "#9a5a2a"][b] as string;
      g.addColorStop(0, "#d9964f");
      g.addColorStop(0.12, hue);
      g.addColorStop(0.85, hue);
      g.addColorStop(1, "#5b3116");
      c.fillStyle = g;
      c.fillRect(0, y, SIDE, h);
      for (let i = 0; i < 15; i++) {
        const q = y + 7 + rnd() * (h - 14);
        c.strokeStyle = rnd() < 0.6 ? "#6f3d1b" : "#d99a58";
        c.globalAlpha = 0.25 + rnd() * 0.45;
        c.lineWidth = 0.8 + rnd() * 1.8;
        c.beginPath();
        c.moveTo(rnd() * 60, q);
        c.bezierCurveTo(
          90,
          q + (rnd() - 0.5) * 12,
          170,
          q + (rnd() - 0.5) * 12,
          SIDE - rnd() * 60,
          q + (rnd() - 0.5) * 6,
        );
        c.stroke();
      }
      c.globalAlpha = 1;
      c.fillStyle = "#3a1e10";
      c.fillRect(0, y + h - 2.5, SIDE, 2.5);
    }
  },
  paint(c) {
    const rnd = chance(53);
    rise(c, [
      [0, "#ffb27a"],
      [0.1, "#d8573c"],
      [0.5, "#b8412f"],
      [1, "#7c2726"],
    ]);
    scratches(c, rnd, 26, "#ffb08c", 50);
    scratches(c, rnd, 24, "#5b1d20", 60);
    spots(c, rnd, 20, "#6b6f78dd", 7, () => edge(rnd));
  },
  iron(c) {
    const rnd = chance(71);
    rise(c, [
      [0, "#a98f74"],
      [0.1, "#5f6876"],
      [0.5, "#46505f"],
      [1, "#2a313d"],
    ]);
    spots(c, rnd, 40, "#7d899680", 11, () => [rnd() * SIDE, rnd() * SIDE]);
    spots(c, rnd, 30, "#1f2530aa", 13, () => [rnd() * SIDE, rnd() * SIDE]);
    scratches(c, rnd, 20, "#aeb9c4", 30);
    spots(c, rnd, 12, "#8a4f2aaa", 11, () => edge(rnd));
  },
  /** The front: old cream paint in a frame, with half an orange and two leaves, and no word. */
  sign(c) {
    const rnd = chance(97);
    rise(c, [
      [0, "#fff0cf"],
      [0.2, "#efdcb0"],
      [1, "#b99a6b"],
    ]);
    c.strokeStyle = "#9c3b2c";
    c.lineWidth = 9;
    c.strokeRect(9, 22, SIDE - 18, SIDE - 44);
    c.lineWidth = 2.5;
    c.strokeRect(20, 40, SIDE - 40, SIDE - 80);
    // The board is three and a half times as wide as it is high, so what is round is drawn narrow.
    const thin = 0.25;
    for (const [x, k] of [
      [0.5, 1],
      [0.26, 0.62],
      [0.74, 0.62],
    ] as const) {
      c.save();
      c.translate(SIDE * x, SIDE * 0.54);
      c.scale(thin * k, k);
      c.fillStyle = "#4f8a3c";
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * 92, -30, 52, 20, s * -0.5, 0, 7);
        c.fill();
      }
      for (const [r, color] of [
        [74, "#c05a14"],
        [70, "#f58a1f"],
        [59, "#ffe2a6"],
        [54, "#ffae3d"],
      ] as const) {
        c.fillStyle = color;
        c.beginPath();
        c.arc(0, 0, r, 0, 7);
        c.fill();
      }
      c.strokeStyle = "#ffe2a6";
      c.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        c.beginPath();
        c.moveTo(-Math.cos(a) * 54, -Math.sin(a) * 54);
        c.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
        c.stroke();
      }
      c.restore();
    }
    scratches(c, rnd, 22, "#8a6b45", 40);
    scratches(c, rnd, 14, "#fffaf0", 50);
    spots(c, rnd, 26, "#7a4a2acc", 12, () => edge(rnd));
  },
};
/** The sheet with all of them. */
export function metals(craft: Craft): T.Texture {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [SIDE * 3, SIDE * 2];
  const c = canvas.getContext("2d");
  if (c)
    for (const [name, [x, y]] of Object.entries(PLACE)) {
      c.save();
      c.beginPath();
      c.rect(x * SIDE, y * SIDE, SIDE, SIDE);
      c.clip();
      c.translate(x * SIDE, y * SIDE);
      PAINTS[name as Stuff](c);
      c.restore();
    }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}
/** A shape of one of them. A tone makes it darker or warmer. */
export function made(
  of: Stuff,
  g: T.BufferGeometry,
  at: At = [0, 0, 0],
  [a, b, c]: At = [0, 0, 0],
  tone = "#ffffff",
): T.BufferGeometry {
  const uv = g.getAttribute("uv") as T.BufferAttribute;
  const box = new T.Box2();
  for (let i = 0; i < uv.count; i++) box.expandByPoint(new T.Vector2(uv.getX(i), uv.getY(i)));
  const [w, h] = [box.max.x - box.min.x || 1, box.max.y - box.min.y || 1];
  const [x, y] = PLACE[of];
  // A little inside its square, so that nothing of its neighbour comes through.
  const into = (v: number) => 0.015 + 0.97 * v;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (x + into((uv.getX(i) - box.min.x) / w)) / 3,
      (1 - y + into((uv.getY(i) - box.min.y) / h)) / 2,
    );
  return toned(
    g
      .rotateX(a)
      .rotateY(b)
      .rotateZ(c)
      .translate(...at),
    tone,
  );
}
