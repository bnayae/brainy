import * as T from "three";
import type { Craft } from "./craft";
import { joined, toned } from "./inked";

// What the machines of the market are made of: one sheet with worn steel, brass and wood, as the
// streets are painted. Every part of a machine takes its piece of the sheet, so the whole of it is still drawn in one go.

type At = readonly [x: number, y: number, z: number];
export type Stuff = "steel" | "brass" | "wood" | "rope";
const SIDE = 256;
/** Where each lies on the sheet, in squares from the left. */
const PLACE: Readonly<Record<Stuff, number>> = { steel: 0, brass: 1, wood: 2, rope: 3 };
const MANY = Object.keys(PLACE).length;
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
  /** Threads that go over and under each other: a rope when it is narrow, and the cloth of a sack when it is wide. */
  rope(c) {
    const rnd = chance(53);
    c.fillStyle = "#c9a877";
    c.fillRect(0, 0, SIDE, SIDE);
    const n = 32;
    const s = SIDE / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        c.fillStyle = (x + y) % 2 ? "#dcbf8f" : "#b08c5c";
        c.globalAlpha = 0.45 + rnd() * 0.5;
        c.fillRect(x * s + 0.6, y * s + 0.6, s - 1.2, s - 1.2);
      }
    c.globalAlpha = 1;
    spots(c, rnd, 14, "#8a6238aa", 30, () => [rnd() * SIDE, rnd() * SIDE]);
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
};
/** The sheet with all of them. */
export function metals(craft: Craft): T.Texture {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [SIDE * MANY, SIDE];
  const c = canvas.getContext("2d");
  if (c)
    for (const [name, x] of Object.entries(PLACE)) {
      c.save();
      c.beginPath();
      c.rect(x * SIDE, 0, SIDE, SIDE);
      c.clip();
      c.translate(x * SIDE, 0);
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
  const x = PLACE[of];
  // A little inside its square, so that nothing of its neighbour comes through.
  const into = (v: number) => 0.015 + 0.97 * v;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + into((uv.getX(i) - box.min.x) / w)) / MANY, into((uv.getY(i) - box.min.y) / h));
  return toned(
    g
      .rotateX(a)
      .rotateY(b)
      .rotateZ(c)
      .translate(...at),
    tone,
  );
}
/** A knife with a handle of wood: as long as that, and as high. It points to the left, and its sharp side looks down. */
export function blade(long: number, high: number): T.BufferGeometry {
  const s = new T.Shape();
  s.moveTo(0, high * 0.42);
  s.lineTo(-long * 0.62, high * 0.5);
  // The back bends up before the tip, and the sharp side is round.
  s.quadraticCurveTo(-long * 0.85, high * 0.62, -long, high * 0.5);
  s.quadraticCurveTo(-long * 1.01, -high * 0.2, -long * 0.84, -high * 0.5);
  s.quadraticCurveTo(-long * 0.5, -high * 0.56, 0, -high * 0.3);
  const thin = { depth: 0.006, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 10 };
  const edge = new T.Shape();
  edge.moveTo(-long * 0.84, -high * 0.5);
  edge.quadraticCurveTo(-long * 0.5, -high * 0.56, -0.01, -high * 0.3);
  edge.lineTo(-0.01, -high * 0.19);
  edge.quadraticCurveTo(-long * 0.5, -high * 0.42, -long * 0.84, -high * 0.5);
  const grip = high * 0.3 + 0.008;
  const wide = Math.min(0.2, long * 0.45);
  return joined([
    made("steel", new T.ExtrudeGeometry(s, thin).translate(0, 0, -0.003)),
    toned(new T.ExtrudeGeometry(edge, { ...thin, depth: 0.009 }).translate(0, 0, -0.0045), "#eef4f6"),
    made(
      "brass",
      new T.CylinderGeometry(grip * 1.15, grip * 1.15, 0.022, 14),
      [0.008, 0.02 * high, 0],
      [0, 0, Math.PI / 2],
    ),
    made(
      "wood",
      new T.CapsuleGeometry(grip, wide, 5, 14),
      [0.02 + wide / 2, 0, 0],
      [0, 0, Math.PI / 2 - 0.06],
      "#c9805a",
    ),
    ...[0.25, 0.75].map((k) =>
      made(
        "brass",
        new T.CylinderGeometry(0.009, 0.009, grip * 2.1, 10),
        [0.02 + wide * k, 0, 0],
        [Math.PI / 2, 0, 0],
      ),
    ),
  ]);
}
