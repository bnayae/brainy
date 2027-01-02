import { before, HIGHER, type Line, PERIOD, ROCK } from "./line";
import { pictureOf } from "./pictures";
import firs from "./pictures/firs.json" with { type: "json" };

/** Small things that are drawn again and again: where each lies in its picture, and where it stands. In units. */
interface Sprite {
  x: number;
  w: number;
  left: number;
  top: number;
  wide: number;
  tall: number;
}
const of = (x: number, w: number, [x0, x1, z0, z1]: readonly [number, number, number, number]): Sprite => ({
  x,
  w,
  left: x0,
  top: z1,
  wide: x1 - x0,
  tall: z1 - z0,
});
const LAMP = [-0.07, 0.17, -0.03, 0.3] as const;
const FIR = [-0.14, 0.14, -0.04, 0.4] as const;
const WHO = [-0.26, 0.3, -0.03, 0.62] as const;
const ON = of(0, 1 / 2, LAMP);
const OFF = of(1 / 2, 1 / 2, LAMP);
/** Where the light is in them, from where they stand. */
const LIGHT = { lamp: [0.06, 0.19], who: [0.14, 0.45] } as const;
/** So far one part of the rock goes on over the next one. Up to here its first step is flat. */
const SOFT = 0.35;
/** Where the rock goes on under the end of its picture. */
const LOWER = 3.3;
/** Lanterns are never drawn smaller than in a mountain of this unit. */
const LEAST = 88;
/** The moon in the picture of the sky, and what the picture is wide and high, in pixels of a phone. */
const SKY = { w: 1040, h: 780, moon: [0.42, 0.285] } as const;

type Picture = HTMLImageElement | HTMLCanvasElement;
const wideOf = (p: Picture) => (p instanceof HTMLImageElement ? p.naturalWidth : p.width);
const highOf = (p: Picture) => (p instanceof HTMLImageElement ? p.naturalHeight : p.height);
export interface Pictures {
  sky: Picture;
  rock: Picture;
  lamps: Picture;
  firs: Picture;
  who: Picture;
  /** Everything but the lanterns is drawn in pencil, and they alone have a colour. */
  paper: boolean;
  glow: HTMLCanvasElement;
  mist: HTMLCanvasElement;
}
const bring = async (name: string) => {
  const i = new Image();
  i.src = await pictureOf(name);
  await i.decode();
  return i;
};
const sheet = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d") as CanvasRenderingContext2D];
};

/** All that the mountain is drawn of. Who plays stands on it, so only that one is brought. */
export async function picturesFor(character: string, paper = false): Promise<Pictures> {
  const pencil = (p: Picture) => {
    if (!paper) return p;
    const [c, x] = sheet(wideOf(p), highOf(p));
    x.filter = "grayscale(1) contrast(0.62) brightness(1.85)";
    x.drawImage(p, 0, 0);
    return c;
  };
  const [sky, rock, lamps, trees, who] = await Promise.all(
    ["sky", "rock", "lamps", "firs", `stand-${character}`].map(bring),
  );
  const [glow, g] = sheet(128, 128);
  const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, "rgba(255, 196, 110, 1)");
  light.addColorStop(0.25, "rgba(255, 168, 74, 0.5)");
  light.addColorStop(1, "rgba(255, 130, 50, 0)");
  g.fillStyle = light;
  g.fillRect(0, 0, 128, 128);
  // The clouds of the sky lie before the foot of the mountain too, and get thinner on the way up.
  const s = pencil(sky as HTMLImageElement);
  const [mist, m] = sheet(1024, 256);
  m.drawImage(s, 0, highOf(s) * 0.66, wideOf(s), highOf(s) * 0.3, 0, 0, 1024, 256);
  m.globalCompositeOperation = "destination-in";
  const thin = m.createLinearGradient(0, 0, 0, 256);
  thin.addColorStop(0, "rgba(0, 0, 0, 0)");
  thin.addColorStop(0.75, "rgba(0, 0, 0, 1)");
  m.fillStyle = thin;
  m.fillRect(0, 0, 1024, 256);
  return {
    sky: s,
    rock: pencil(rock as HTMLImageElement),
    firs: pencil(trees as HTMLImageElement),
    lamps,
    who,
    glow,
    mist,
    paper,
  } as Pictures;
}

/** How one looks at it: how large a unit is, and which point of the mountain is at the left and at the top. */
export interface Look {
  w: number;
  h: number;
  /** Pixels of the screen in one unit. */
  unit: number;
  x: number;
  z: number;
  /** Where the moon stands, from the left. */
  moon: number;
  /** Who plays isn't on the mountain, for they sit before it. */
  empty?: boolean;
}
export interface Frame {
  w: number;
  h: number;
  unit: number;
  /** Where whoever plays stands on the screen once the mountain is larger than it, and where the foot of it is before. */
  end: readonly [x: number, y: number];
  foot: readonly [x: number, y: number];
  moon?: number;
  empty?: boolean;
}

/** From the first lantern (0) to whoever plays (1). What is small enough stands still. */
export function lookAt(line: Line, f: Frame, way = 1): Look & { moves: number } {
  const [ex, ey] = [f.end[0] * f.w, f.end[1] * f.h];
  const [fx, fy] = [f.foot[0] * f.w, f.foot[1] * f.h];
  const last = line.who;
  const first = line.lanterns[0]?.x ?? 0;
  const moves = Math.max(0, (last.x - first) * f.unit - (ex - fx));
  const x = first - fx / f.unit + (moves / f.unit) * way;
  // At both ends it stands where it should, and between them the path stays in the middle of the screen.
  const up = (at: number) => {
    let sum = 0;
    for (let i = 0; i <= 8; i++) sum += line.at(at + (i / 8) * (f.w / f.unit));
    return sum / 9;
  };
  const low = fy / f.unit;
  const high = Math.max(low, last.z + ey / f.unit);
  if (!moves) return { ...f, moon: f.moon ?? 0.27, x, z: high, moves };
  const [a, b] = [first - fx / f.unit, last.x - ex / f.unit];
  const z = up(x) + (low - up(a)) * (1 - way) + (high - up(b)) * way;
  return { ...f, moon: f.moon ?? 0.27, x, z, moves };
}

/**
 * Draws the mountain of one child. The rock is one picture that was rendered once, and it is laid under the line of this
 * child strip by strip; the lanterns, the trees and the light come over it.
 */
export function drawMountain(
  c: CanvasRenderingContext2D,
  p: Pictures,
  line: Line,
  look: Look,
  {
    t = 0,
    chosen = -1,
    scale = 1,
    part,
  }: {
    t?: number;
    chosen?: number;
    scale?: number;
    /** Only what stays the same while nobody moves it, or only what lives over that. */
    part?: "still" | "alive";
  } = {},
) {
  const { w, h, unit: U } = look;
  const atX = (x: number) => (x - look.x) * U;
  const atY = (z: number) => (look.z - z) * U;
  const put = (from: Picture, s: Sprite, x: number, y: number, k = 1, over = 1) =>
    c.drawImage(
      from,
      s.x * wideOf(from),
      0,
      s.w * wideOf(from),
      highOf(from),
      x + s.left * k * U,
      y - s.top * k * U,
      s.wide * k * U,
      s.tall * k * U * over,
    );
  c.save();
  c.scale(scale, scale);
  c.imageSmoothingQuality = "high";

  if (part !== "alive") {
    // The sky fills the screen, and the moon stands where it should.
    const big = Math.max(w / SKY.w, h / SKY.h, 0.72);
    const far = Math.min(0.5, Math.max(0, look.x) * 0.012);
    const sx = Math.min(0, Math.max(w - SKY.w * big, look.moon * w - (SKY.moon[0] + far) * SKY.w * big));
    const sy = Math.min(0, Math.max(h - SKY.h * big, h * 0.285 - SKY.moon[1] * SKY.h * big));
    c.drawImage(p.sky, sx, sy, SKY.w * big, SKY.h * big);

    // The rock.
    const R = p.rock;
    const px = wideOf(R) / (ROCK.left + PERIOD);
    const tall = ROCK.top + ROCK.deep;
    /** A part of the picture, between two points of it and two of the screen. `z`: how high the picture is at its two ends. */
    const lay = (from: number, to: number, x0: number, x1: number, z0: number, z1 = z0) => {
      const a = Math.round(x0 * scale) / scale;
      const b = Math.round(x1 * scale) / scale;
      if (b <= 0 || a >= w || b <= a) return;
      c.save();
      // It leans, and so it has no steps of its own.
      c.transform(1, (atY(z1) - atY(z0)) / (b - a), 0, 1, a, atY(ROCK.top + z0));
      const left = Math.max(0, (ROCK.left + from) * px);
      c.drawImage(R, left, 0, Math.max(0.5, (to - from) * px), highOf(R), 0, 0, b - a, tall * U);
      c.restore();
    };
    const ends = atX(line.end);
    const rock = (down: number) => {
      // Before the first step: the slope of the picture, and on a wide screen another side of the same mountain.
      const edge = atX(-ROCK.left);
      if (edge > 0) {
        const drop = line.at(-ROCK.left) - HIGHER;
        for (let k = 0; edge - k * PERIOD * U > 0; k++)
          lay(0, PERIOD, edge - (k + 1) * PERIOD * U, edge - k * PERIOD * U, drop - k * HIGHER - down);
      }
      lay(-ROCK.left, ROCK.run / 2, edge, atX(0), -down);
      let [last, top] = [0, 0];
      for (const s of line.strips) {
        const turn = Math.floor(s.from / ROCK.steps);
        const [from, to] = [s.from, s.to].map((v) => (v - turn * ROCK.steps) * ROCK.run) as [number, number];
        lay(from, to, atX(s.x), atX(s.x + s.w), turn * HIGHER - down);
        [last, top] = [to, turn * HIGHER];
      }
      // What nobody knows yet is the slope again, in short parts that rise more and more.
      const PART = 0.05;
      const z = (over: number) => line.at(line.end + over);
      for (let k = 0; ends + k * ROCK.left * U < w; k++) {
        const start = k * ROCK.left;
        for (let x = 0; x < ROCK.left - 1e-6 && ends + (start + x) * U < w; x += PART) {
          const from = x - ROCK.left;
          const over = start + x;
          const to = over + PART;
          lay(
            from,
            from + PART,
            ends + over * U,
            ends + to * U,
            z(over) - before(from) - down,
            z(to) - before(from + PART) - down,
          );
          // The one before it goes on a little over the new one, and fades.
          if (x >= SOFT) continue;
          c.globalAlpha = 1 - (x + PART / 2) / SOFT;
          if (k) lay(x, x + PART, ends + over * U, ends + to * U, z(over) - down, z(to) - down);
          else {
            // So do the steps, but for what stands above the slope.
            const [at, high] = last + x > PERIOD ? [last + x - PERIOD, top + HIGHER] : [last + x, top];
            c.save();
            c.beginPath();
            c.rect(0, atY(z(over) - down - 0.03), w, h * 9);
            c.clip();
            lay(at, at + PART, ends + over * U, ends + to * U, high - down);
            c.restore();
          }
          c.globalAlpha = 1;
        }
      }
    };
    // The picture ends somewhere, and fades there. On a high screen it goes on lower down, behind itself.
    rock(LOWER);
    rock(0);
    // Trees, from those that are far to those that are close.
    const shown = Math.ceil((line.lanterns.length + 2) / ROCK.steps);
    const fir = (x: number, z: number, k: number, kind: number) => {
      const [a, b] = [atX(x), atY(z)];
      if (a > -40 && a < w + 40 && b > 0 && b < h + 60) put(p.firs, of(kind / 4, 1 / 4, FIR), a, b, k / 1.25);
    };
    for (const [x, down, k, kind] of firs as [number, number, number, number][]) {
      if (x < 0) {
        fir(x, ROCK.top - down, k, kind);
        // The same slope at the other end.
        for (let over = x + ROCK.left; ends + over * U < w + 40; over += ROCK.left)
          fir(line.end + over, line.at(line.end + over) - before(x) + ROCK.top - down, k, kind);
      } else
        for (let turn = 0; turn < shown; turn++) {
          const s = x / ROCK.run + turn * ROCK.steps;
          if (s < line.lanterns.length + 1.5) fir(line.over(s), ROCK.top - down + turn * HIGHER, k, kind);
        }
    }

    // The air between, and the clouds at the foot of it.
    const air = c.createLinearGradient(0, h * 0.35, 0, h);
    const tint = (r: number, g: number, b: number, a: number) =>
      p.paper ? `rgba(255, 255, 255, ${a})` : `rgba(${r}, ${g}, ${b}, ${a})`;
    air.addColorStop(0, tint(92, 88, 176, 0.05));
    air.addColorStop(0.6, tint(66, 60, 140, 0.28));
    air.addColorStop(1, tint(52, 46, 120, 0.9));
    c.fillStyle = air;
    c.fillRect(0, 0, w, h);
  }
  if (part === "still") return c.restore();
  const wide = Math.max(w * 1.5, 700);
  for (const [k, y, a, v] of [
    [1, 0.66, 0.75, 5],
    [1.25, 0.78, 0.95, -8],
  ] as const) {
    c.globalAlpha = a;
    // Every second one is turned round, so that it goes on where the one before it ends.
    const two = 2 * wide;
    const x = -((((look.x * 14 * k + t * v) % two) + two) % two);
    for (let i = 0; x + i * wide < w; i++) {
      c.save();
      c.translate(x + (i % 2 ? i + 1 : i) * wide, h * y);
      c.scale(i % 2 ? -1 : 1, 1);
      c.drawImage(p.mist, 0, 0, wide + 1, h * (1 - y) * 1.15);
      c.restore();
    }
  }
  c.globalAlpha = 1;

  // The lanterns, and whoever plays. Each light is a little alive.
  const glow = (x: number, y: number, r: number, a: number) => {
    c.globalAlpha = a;
    c.drawImage(p.glow, x - r, y - r, 2 * r, 2 * r);
  };
  const light = (x: number, y: number, i: number) => {
    const lives = 1 + 0.06 * Math.sin(t * 2.1 + i * 1.7) + 0.03 * Math.sin(t * 5.3 + i);
    // On paper a light can only be a colour.
    c.globalCompositeOperation = p.paper ? "multiply" : "lighter";
    glow(x, y + 6, 0.44 * Math.max(U, LEAST) * lives, 0.2);
    glow(x, y, 0.13 * Math.max(U, LEAST) * lives, 0.75);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
  };
  // They stay large enough to be pressed when the mountain itself is small.
  const k = Math.max(1, LEAST / U);
  const near = (x: number) => x > -60 && x < w + 60;
  const [lx, lz] = LIGHT.lamp;
  put(p.lamps, OFF, atX(line.next.x), atY(line.next.z), k);
  for (const [i, { x, z }] of line.lanterns.entries()) {
    if (!near(atX(x))) continue;
    put(p.lamps, ON, atX(x), atY(z), k);
    light(atX(x + lx * k), atY(z + lz * k), i);
  }
  if (!look.empty && near(atX(line.who.x))) {
    const { x, z } = line.who;
    put(p.who, of(0, 1, WHO), atX(x), atY(z), k);
    light(atX(x + LIGHT.who[0] * k), atY(z + LIGHT.who[1] * k), 99);
  }
  // One of them is told about: the rest steps back.
  const one = line.lanterns[chosen] ?? (chosen === line.lanterns.length ? line.next : undefined);
  if (one) {
    c.fillStyle = p.paper ? "rgba(255, 255, 255, 0.55)" : "rgba(8, 10, 38, 0.5)";
    c.fillRect(0, 0, w, h);
    const lit = one !== line.next;
    put(p.lamps, lit ? ON : OFF, atX(one.x), atY(one.z), k);
    if (lit) for (let i = 0; i < 2; i++) light(atX(one.x + lx * k), atY(one.z + lz * k), chosen);
  }
  c.restore();
}

/** Where the light of a lantern is on the screen. */
export const lampAt = (line: Line, look: Look, i: number): [x: number, y: number] => {
  const l = line.lanterns[i] ?? line.next;
  const k = Math.max(1, LEAST / look.unit);
  return [(l.x + LIGHT.lamp[0] * k - look.x) * look.unit, (look.z - l.z - LIGHT.lamp[1] * k) * look.unit];
};
