import { INK as ELEMENTS } from "../../lab/elements";
import { sign } from "../paint";
import { drawNeed } from "../plant";
import { clear, GREEN, leaf, PALE, type Pen, SICK, type Spot, through, tube } from "./brush";
import type { Lines, PlantsPicture } from "./look";
import { cactus, fern, leafy, papyrus } from "./plants";
import { beam, bell, cut, LENSES, type Lens, lamp, POT, pot } from "./things";

/** The picture in units of its own, which are about the pixels of a page on a phone. */
export interface Room {
  w: number;
  h: number;
  upright: boolean;
  /** Where the three circles on the floor are seen, from the left. */
  across: readonly [number, number, number];
  /** So many pixels has a unit. */
  fine: number;
}
/** Something small that goes its way over the picture, again and again. */
export interface Flow {
  way: readonly [Spot, Spot, Spot];
  color: string;
  size: number;
}
/** What is painted once and then used: it is named by what it is and how large. Null: it isn't there yet. */
export type Painted = (
  name: string,
  w: number,
  h: number,
  paint: (w: number, h: number) => HTMLCanvasElement,
) => HTMLCanvasElement | null;

const WATER = "#9fd8ff";
const LIGHT = "#ffd766";
/** Words in the air, with a soft shade. */
function say(c: Pen, text: string, x: number, y: number, size: number, weight = 700, color = "#ffffff") {
  c.save();
  c.font = `${weight} ${size}px ${sign.font}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.direction = /[א-ת]/.test(text) ? "rtl" : "ltr";
  c.fillStyle = color;
  c.shadowColor = "rgb(6 10 20 / 0.95)";
  for (const k of [0.5, 0.25, 0.12]) {
    c.shadowBlur = size * k * 2;
    c.fillText(text, x, y);
  }
  c.restore();
}
const lines = (c: Pen, [first, second]: Lines, x: number, y: number) => {
  say(c, first, x, y, 15);
  say(c, second, x, y + 20, 14, 500);
};
/** A formula, or a whole line of them: each element in the colour that it has in the street of chemistry. */
function formula(c: Pen, text: string, x: number, y: number, size: number) {
  c.save();
  let color = "#ffffff";
  let after = false;
  const all = [...text.matchAll(/([A-Z])|(\d+)|([^A-Z\d]+)/g)].map(([part, element, many]) => {
    if (element) color = ELEMENTS[element] ?? "#ffffff";
    // A number before the letters is as large as they are, and one after them is small and low.
    const low = !!many && after;
    after = !!element;
    return {
      text: part,
      color: element || low ? color : "#ffffff",
      size: size * (low ? 0.64 : part.includes("→") ? 1.3 : 1),
      down: low ? size * 0.24 : 0,
    };
  });
  const wide = all.map((p) => {
    c.font = `800 ${p.size}px ${sign.font}`;
    return c.measureText(p.text).width;
  });
  c.restore();
  let at = x - wide.reduce((a, b) => a + b, 0) / 2;
  all.forEach((p, i) => {
    const w = wide[i] ?? 0;
    if (p.text.trim()) say(c, p.text, at + w / 2, y + p.down, p.size, 800, p.color);
    at += w;
  });
}
/** The garden steps back while one learns: darker above, where the words are. `low`: how dark it is at the floor. */
function dim(c: Pen, { w, h }: Room, low = 0.1) {
  const g = c.createLinearGradient(0, 0, 0, h);
  for (const [at, much] of [
    [0, 0.9],
    [0.2, 0.88],
    [0.42, Math.max(0.68, low)],
    [0.58, Math.max(0.42, low)],
    [0.72, low],
    [1, low],
  ] as const)
    g.addColorStop(at, `rgb(7 12 32 / ${much})`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
/** So many of three that are lit. */
function many(c: Pen, what: "sun" | "water", x: number, y: number, size: number, n: number) {
  for (let i = 0; i < 3; i++) {
    const at = x + (i - 1) * size * 0.86;
    c.save();
    c.shadowColor = "rgb(6 10 20 / 0.95)";
    c.shadowBlur = 5;
    c.strokeStyle = i >= n ? "rgb(255 255 255 / 0.34)" : what === "sun" ? LIGHT : WATER;
    if (what === "sun") sun(c, at, y, size);
    else drawNeed(c, "water", at, y, size);
    c.restore();
  }
}
function sun(c: Pen, x: number, y: number, size: number) {
  const k = size / 100;
  c.lineWidth = 9 * k;
  c.lineCap = "round";
  c.beginPath();
  c.arc(x, y, 18 * k, 0, 7);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [Math.cos((i * Math.PI) / 4) * k, Math.sin((i * Math.PI) / 4) * k];
    c.moveTo(x + a * 30, y + b * 30);
    c.lineTo(x + a * 41, y + b * 41);
  }
  c.stroke();
}
interface Stands {
  x: number;
  /** The ground that the pot stands on. */
  y: number;
  /** How wide the pot is. */
  size: number;
  /** A plant, and how wide it is next to the pot. */
  plant?: { sheet: HTMLCanvasElement | null; wide: number };
  /** How high the lamp is next to the pot, and how much light it gives. */
  up?: number;
  light?: number;
  under?: "dark" | "cold" | "hot";
}
/** A pot on the ground with a plant in it, and a lamp over it. */
function stands(c: Pen, get: Painted, { x, y, size, plant, up = 3.1, light = 0.5, under }: Stands) {
  const top = y - size * POT.high * 0.985;
  const [w, h] = [size * 1.36, size * up];
  const draw = (sheet: HTMLCanvasElement | null, from: number, to: number, wide: number, high: number) => {
    if (sheet) c.drawImage(sheet, from, to, wide, high);
  };
  draw(get("lamp", w, h, lamp), x - w * 0.42, y - h, w, h);
  const from = y - h * 0.8;
  if (light) {
    const [bw, bh] = [w * 1.15, top + size * 0.1 - from];
    const sheet = get("beam", bw, bh, beam);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = light;
    draw(sheet, x - bw / 2, from, bw, bh);
    if (under === "hot") {
      const g = c.createRadialGradient(x, top, 0, x, top, size * 1.1);
      g.addColorStop(0, "rgb(255 110 40 / 0.75)");
      g.addColorStop(1, "rgb(255 90 30 / 0)");
      c.fillStyle = g;
      c.fillRect(x - size * 1.1, top - size * 1.1, size * 2.2, size * 2.2);
    }
    c.restore();
  }
  const bells = (kind: "dark" | "cold") => {
    const [bw, bh] = [size * 1.5, size * up * 0.86];
    draw(
      get(kind, bw, bh, (a, b) => bell(a, b, kind)),
      x - bw / 2,
      y - bh + size * 0.04,
      bw,
      bh,
    );
  };
  // The dark stands behind the plant, and the mist before it.
  if (under === "dark") bells("dark");
  draw(
    get("pot", size * POT.wide, size * POT.high * POT.tall, (a) => pot(a / POT.wide)),
    x - size * 0.65,
    y - size * POT.high,
    size * POT.wide,
    size * POT.high * POT.tall,
  );
  if (plant?.sheet) {
    const wide = size * plant.wide;
    const high = (wide * plant.sheet.height) / plant.sheet.width;
    draw(plant.sheet, x - wide / 2, top + size * 0.15 - high, wide, high);
  }
  if (under === "cold") bells("cold");
}
/** The three plants, each under its own lamp. */
function row(c: Pen, get: Painted, r: Room, y: number, size: number) {
  const all = [
    [papyrus, 1.4, 1.32],
    [fern, 1.75, 0.697],
    [cactus, 1.3, 1.32],
  ] as const;
  all.forEach(([paint, wide, tall], i) => {
    const w = size * wide;
    stands(c, get, {
      x: (r.across[i] as number) - (i - 1) * (r.upright ? 5 : 0),
      y,
      size,
      plant: { sheet: get(paint.name, w, w * tall, paint), wide },
    });
  });
}
/** A round glass over the picture, which stands still meanwhile. */
function glass(c: Pen, get: Painted, r: Room, what: Lens) {
  c.fillStyle = "rgb(7 12 32 / 0.55)";
  c.fillRect(0, 0, r.w, r.h);
  const [x, y, round] = r.upright ? [r.w / 2, 306, 106] : [r.w / 2, 212, 104];
  const sheet = get(`lens ${what}`, round * 2, round * 2, (w) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.ceil(w);
    const on = canvas.getContext("2d");
    if (on) LENSES[what](on, w);
    return canvas;
  });
  c.save();
  c.shadowColor = "rgb(0 0 0 / 0.7)";
  c.shadowBlur = 30;
  c.fillStyle = "#071423";
  c.beginPath();
  c.arc(x, y, round, 0, 7);
  c.fill();
  c.restore();
  c.save();
  c.beginPath();
  c.arc(x, y, round, 0, 7);
  c.clip();
  if (sheet) c.drawImage(sheet, x - round, y - round, round * 2, round * 2);
  c.restore();
  const edge = c.createLinearGradient(x - round, y - round, x + round, y + round);
  edge.addColorStop(0, "#d6ecff");
  edge.addColorStop(0.5, "#8fb9ea");
  edge.addColorStop(1, "#5f86c4");
  c.lineWidth = 6;
  c.strokeStyle = edge;
  c.beginPath();
  c.arc(x, y, round, 0, 7);
  c.stroke();
  if (what === "stem") formula(c, "H2O", x, y + 2, 25);
}
/** A line with a head, which bends towards a point on its way. */
function arrow(c: Pen, [from, by, to]: Flow["way"], color: string) {
  c.save();
  c.shadowColor = "rgb(6 10 20 / 0.95)";
  c.shadowBlur = 5;
  c.strokeStyle = color;
  c.lineWidth = 2.6;
  c.lineCap = c.lineJoin = "round";
  const a = Math.atan2(to[1] - by[1], to[0] - by[0]);
  c.beginPath();
  c.moveTo(...from);
  c.quadraticCurveTo(...by, ...to);
  c.moveTo(to[0] - 11 * Math.cos(a - 0.5), to[1] - 11 * Math.sin(a - 0.5));
  c.lineTo(...to);
  c.lineTo(to[0] - 11 * Math.cos(a + 0.5), to[1] - 11 * Math.sin(a + 0.5));
  c.stroke();
  c.restore();
}

/** Where everything is around the leaf, in a room that is higher than wide, and in one that is wider. */
const LEAF = {
  up: {
    stem: [
      [104, 560],
      [106, 520],
      [118, 480],
      [134, 448],
    ],
    leaf: [128, 452, -0.66, 236],
    sun: [64, 206, 62],
    light: [
      [96, 226],
      [130, 256],
      [158, 300],
    ],
    air: [298, 196],
    takes: [
      [288, 250],
      [276, 272],
      [252, 296],
    ],
    water: [48, 496],
    drinks: [
      [76, 486],
      [96, 470],
      [116, 462],
    ],
    sugar: [206, 388],
    oxygen: [306, 490],
    gives: [
      [272, 410],
      [300, 430],
      [306, 462],
    ],
    all: [180, 584],
  },
  /** From the middle of the room. */
  wide: {
    stem: [
      [-72, 330],
      [-70, 305],
      [-62, 280],
      [-48, 258],
    ],
    leaf: [-52, 261, -0.5, 190],
    sun: [-146, 128, 54],
    light: [
      [-116, 140],
      [-80, 150],
      [-46, 176],
    ],
    air: [112, 112],
    takes: [
      [104, 164],
      [96, 174],
      [80, 182],
    ],
    water: [-134, 268],
    drinks: [
      [-108, 272],
      [-92, 276],
      [-76, 284],
    ],
    sugar: [12, 226],
    oxygen: [124, 262],
    gives: [
      [72, 208],
      [104, 216],
      [120, 238],
    ],
    all: [0, 356],
  },
} as const;
/** Paints one picture, and gives what moves over it. */
export function paint(c: Pen, get: Painted, look: PlantsPicture, r: Room): Flow[] {
  c.clearRect(0, 0, r.w, r.h);
  c.imageSmoothingQuality = "high";
  /** The middle of two things that stand beside each other, without circles on the floor. */
  const two = r.upright ? ([r.w / 2 - 82, r.w / 2 + 82] as const) : ([r.w / 2 - 98, r.w / 2 + 98] as const);
  switch (look.show) {
    case "homes": {
      // Whoever plays stands where the words are, as long as there are no circles to go to.
      dim(c, r, look.needs ? 0.84 : 0.1);
      const size = r.upright ? 52 : 54;
      if (look.needs) {
        const y = r.upright ? 386 : 262;
        row(c, get, r, y, size);
        look.needs.forEach(({ sun: light, water, name }, i) => {
          const x = (r.across[i] as number) + (i - 1) * 2;
          many(c, "sun", x, y + 23, 20, light);
          many(c, "water", x, y + 45, 20, water);
          say(c, name, x, y + 70, 14);
        });
      } else {
        row(c, get, r, r.upright ? 402 : 278, size);
        if (!r.upright)
          look.names?.forEach((name, i) => {
            // Longer ones stand further apart.
            const out = name.length > 8 ? 22 : 8;
            say(c, name, (r.across[i] as number) + (i - 1) * out, 298, 15);
          });
      }
      if (look.lens) glass(c, get, r, look.lens);
      return [];
    }
    case "dark": {
      dim(c, r, 0.84);
      const [size, y] = r.upright ? [92, 462] : [66, 298];
      const good = get("good", size * 1.36, size * 1.9, (w, h) => leafy(w, h));
      const pale = get("pale", size * 1.1, size * 1.89, (w, h) =>
        leafy(w, h, { hue: PALE, large: 0.44, tall: 1, pairs: 5, thin: 0.8, lit: 0.4 }),
      );
      stands(c, get, { x: two[0], y, size, plant: { sheet: good, wide: 1.36 }, up: 3.15 });
      stands(c, get, {
        x: two[1],
        y,
        size,
        plant: { sheet: pale, wide: 1.1 },
        up: 3.15,
        light: 0,
        under: "dark",
      });
      look.under.forEach((l, i) => void lines(c, l, two[i] as number, y + (r.upright ? 32 : 24)));
      return [];
    }
    case "sugar": {
      dim(c, r, 0.84);
      const at = LEAF[r.upright ? "up" : "wide"];
      const mid = r.upright ? (r.w - 360) / 2 : r.w / 2;
      const put = ([x, y]: Spot): Spot => [x + mid, y];
      const way = ([a, b, d]: readonly [Spot, Spot, Spot]): Flow["way"] => [put(a), put(b), put(d)];
      const [x, y, turn, long] = at.leaf;
      const k = r.fine;
      const sheet = get("leaf", r.w, r.h, (w, h) => {
        const canvas = document.createElement("canvas");
        [canvas.width, canvas.height] = [Math.ceil(w), Math.ceil(h)];
        const on = canvas.getContext("2d");
        if (!on) return canvas;
        const stem = at.stem.map((p) => put(p).map((v) => v * k) as unknown as Spot);
        tube(on, through(stem, 12), (r.upright ? 8 : 6.5) * k, GREEN, { line: 1.6 * k });
        leaf(on, (x + mid) * k, y * k, turn, long * k, {
          wide: 0.56,
          veins: 9,
          line: 1.9 * k,
          seed: 4,
          curve: 0.1,
        });
        return canvas;
      });
      if (sheet) c.drawImage(sheet, 0, 0, r.w, r.h);
      const [sx, sy] = put([at.sun[0], at.sun[1]]);
      const g = c.createRadialGradient(sx, sy, 0, sx, sy, at.sun[2]);
      g.addColorStop(0, "rgb(255 226 130 / 0.75)");
      g.addColorStop(1, "rgb(255 226 130 / 0)");
      c.fillStyle = g;
      c.fillRect(sx - 66, sy - 66, 132, 132);
      c.strokeStyle = LIGHT;
      sun(c, sx, sy, at.sun[2]);
      say(c, look.light, sx, sy + at.sun[2] * 0.84, 15);
      const named = (what: string, [a, b]: Spot, l: Lines, size = 23) => {
        const [u, v] = put([a, b]);
        formula(c, what, u, v, size);
        say(c, l[0], u, v + 23, 14, 600);
        if (l[1]) say(c, l[1], u, v + 41, 14, 500);
      };
      named("CO2", at.air, look.air);
      named("H2O", at.water, look.water);
      named("C6H12O6", at.sugar, [look.sugar, ""], 22);
      named("O2", at.oxygen, look.oxygen);
      formula(c, "6CO2 + 6H2O → C6H12O6 + 6O2", ...put(at.all), r.upright ? 18 : 17);
      const flows: Flow[] = [
        { way: way(at.light), color: LIGHT, size: 7 },
        { way: way(at.takes), color: ELEMENTS.C ?? "#d3d7de", size: 7 },
        { way: way(at.drinks), color: WATER, size: 7 },
        { way: way(at.gives), color: ELEMENTS.O ?? "#ff8272", size: 7 },
      ];
      for (const f of flows) arrow(c, f.way, clear(f.color, 0.95));
      return flows;
    }
    case "seeds": {
      dim(c, r, look.came ? 0.84 : 0.1);
      const size = r.upright ? 54 : 54;
      const y = r.upright ? (look.came ? 386 : 396) : look.came ? 270 : 286;
      r.across.forEach((across, i) => {
        const x = across - (i - 1) * (r.upright ? 3 : 0);
        const under = (["cold", undefined, "hot"] as const)[i];
        const sprout =
          look.came && i === 1
            ? get("sprout", size * 1.07, size * 1.15, (w, h) =>
                leafy(w, h, { pairs: 2, tall: 1, large: 1.1, seed: 5 }),
              )
            : null;
        stands(c, get, { x, y, size, up: 3, light: 0.42, under, plant: { sheet: sprout, wide: 1.07 } });
        if (!look.came) say(c, "?", x, y - size * 1.24, 30, 800);
        if (look.names && (look.came || !r.upright)) say(c, look.names[i] ?? "", x, y + 26, 21, 800);
        if (look.came) say(c, look.came[i] ?? "", x, y + 50, 15);
      });
      if (look.lens) glass(c, get, r, look.lens);
      return [];
    }
    case "roots": {
      dim(c, r, 0.84);
      const [size, y, k] = r.upright ? [158, 512, 1] : [112, 316, 0.68];
      const over = y - size * 1.038;
      const good = get("well", 118 * k, 150 * k, (w, h) => leafy(w, h, { pairs: 5 }));
      const ill = get("ill", 176 * k, 128 * k, (w, h) =>
        leafy(w, h, { hue: SICK, hang: 0.92, pairs: 5, lit: 0.4, tall: 1.05, large: 0.74, thin: 0.74 }),
      );
      if (good) c.drawImage(good, two[0] - 59 * k, over - 150 * k, 118 * k, 150 * k);
      if (ill) c.drawImage(ill, two[1] - 88 * k, over - 128 * k, 176 * k, 128 * k);
      [false, true].forEach((wet, i) => {
        const sheet = get(wet ? "wet" : "airy", size, size * 1.2, (w, h) => cut(w, h, wet));
        if (sheet) c.drawImage(sheet, (two[i] as number) - size / 2, y - size * 1.2, size, size * 1.2);
        lines(c, look.under[i] as Lines, two[i] as number, y + 18);
      });
      // What the root breathes comes to it between the crumbs. In the water there is none left.
      const [x] = two;
      const air = (a: number, b: number): Flow => ({
        way: [
          [x + a * size, y - size * 1.16],
          [x + a * size * 1.1, y - size * (0.7 + b)],
          [x + a * size * 0.25, y - size * b],
        ],
        color: "#e8f4fa",
        size: 6,
      });
      return [air(-0.26, 0.5), air(0.27, 0.6)];
    }
  }
}
