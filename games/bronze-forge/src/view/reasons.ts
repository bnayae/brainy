import { LETTERS, pieces } from "@brainy/world/forge";
import type { Metal, PAIR, Place } from "../logic";

/**
 * What is painted in the circle of a reason: a small drawing, or an exercise written there. Everything is in a square of
 * 100, and the colours are those of the metals (packages/ui/src/tokens.css).
 */
type Pen = CanvasRenderingContext2D;
type Dot = readonly [x: number, y: number];

export const token = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
interface Paints {
  line: string;
  copper: string;
  tin: string;
  bronze: string;
  gold: string;
}

function lines(c: Pen, ...all: (readonly Dot[])[]) {
  c.beginPath();
  for (const dots of all)
    dots.forEach((d, i) => {
      if (i) c.lineTo(...d);
      else c.moveTo(...d);
    });
  c.stroke();
}
export function ball(c: Pen, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fillStyle = fill;
  c.fill();
  c.stroke();
}
/** A bar of metal, from its lower left corner. */
function bar(c: Pen, x: number, y: number, wide: number, fill: string) {
  const high = wide * 0.46;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + wide * 0.16, y - high);
  c.lineTo(x + wide * 0.84, y - high);
  c.lineTo(x + wide, y);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.stroke();
}
/** An arrow from left to right, or down. */
export const arrow = (c: Pen, [x, y]: Dot, [X, Y]: Dot, head = 9) => {
  const turn = Math.atan2(Y - y, X - x);
  const back = (by: number): Dot => [X - Math.cos(turn + by) * head, Y - Math.sin(turn + by) * head];
  lines(
    c,
    [
      [x, y],
      [X, Y],
    ],
    [back(0.7), [X, Y], back(-0.7)],
  );
};
/**
 * What something is made of, in letters, around a point. They stand before a soft shadow, as all letters over the
 * world. `on`: on the metal itself, where only dark letters can be read.
 */
export function letters(c: Pen, formula: string, x: number, y: number, size: number, on = false) {
  c.save();
  const all = pieces(formula);
  c.font = `700 ${size}px ${token("--font-text")}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.direction = "ltr";
  c.shadowColor = token("--shade") || "black";
  c.shadowBlur = on ? 0 : size * 0.4;
  let at = x - c.measureText(formula).width / 2;
  for (const { text, colour } of all) {
    c.fillStyle = on ? token("--metal-line") || "black" : (colour ?? "white");
    c.fillText(text, at, y);
    // The line of the metals is half dark, and letters have to be darker.
    if (on) c.fillText(text, at, y);
    at += c.measureText(text).width;
  }
  c.restore();
}
const ROW = [17, 39, 61, 83];
/** The line around an atom. */
const THIN = 2.2;

export const drawings: Record<string, (c: Pen, p: Paints) => void> = {
  /** A bar of copper over a fire. */
  heated(c, { copper }) {
    bar(c, 18, 50, 64, copper);
    letters(c, LETTERS.copper, 50, 37, 23, true);
    for (const x of [30, 50, 70]) {
      c.beginPath();
      c.moveTo(x, 88);
      c.bezierCurveTo(x - 13, 82, x - 5, 70, x + 1, 62);
      c.bezierCurveTo(x + 2, 71, x + 13, 78, x, 88);
      c.stroke();
    }
  },
  /** Copper and tin that become one. */
  joined(c, { copper, tin, bronze }) {
    bar(c, 6, 40, 42, copper);
    bar(c, 52, 40, 42, tin);
    letters(c, LETTERS.copper, 27, 31, 18, true);
    letters(c, LETTERS.tin, 73, 31, 18, true);
    arrow(c, [50, 44], [50, 62], 8);
    bar(c, 27, 89, 46, bronze);
  },
  /** A coin of gold. */
  coin(c, { gold }) {
    ball(c, 50, 50, 32, gold);
    c.beginPath();
    c.arc(50, 50, 24, 0, 7);
    c.stroke();
    letters(c, LETTERS.gold, 50, 51, 25, true);
  },
  /** Rows of atoms: the upper one slides over the others. */
  slide(c, { copper }) {
    arrow(c, [24, 13], [78, 13], 11);
    c.lineWidth = THIN;
    for (const x of ROW) ball(c, x + 6, 36, 10.5, copper);
    for (const y of [60, 82]) for (const x of ROW) ball(c, x - 4, y, 10.5, copper);
  },
  /** A big atom of tin stands between the rows, and the upper one can't pass. */
  stop(c, { copper, tin }) {
    arrow(c, [6, 15], [34, 15], 11);
    c.lineWidth = THIN;
    for (const x of [15, 88]) ball(c, x, 39, 10.5, copper);
    for (const x of ROW) ball(c, x, 82, 10.5, copper);
    ball(c, 51, 41, 24, tin);
    letters(c, LETTERS.tin, 51, 42, 22, true);
  },
  /** A weight. */
  weight(c, { bronze }) {
    c.beginPath();
    c.arc(50, 27, 11, 0, 7);
    c.stroke();
    c.beginPath();
    c.moveTo(34, 38);
    c.lineTo(66, 38);
    c.lineTo(82, 84);
    c.lineTo(18, 84);
    c.closePath();
    c.fillStyle = bronze;
    c.fill();
    c.stroke();
  },
  /** A plate that gave way. */
  bent(c, { bronze }) {
    c.beginPath();
    c.moveTo(12, 34);
    c.quadraticCurveTo(50, 92, 88, 34);
    c.lineTo(80, 24);
    c.quadraticCurveTo(50, 68, 20, 24);
    c.closePath();
    c.fillStyle = bronze;
    c.fill();
    c.stroke();
    arrow(c, [50, 8], [50, 34], 8);
  },
  /** A bell with a crack, and its sound. */
  bell(c, { bronze }) {
    c.beginPath();
    c.moveTo(24, 74);
    c.bezierCurveTo(36, 62, 30, 24, 50, 22);
    c.bezierCurveTo(70, 24, 64, 62, 76, 74);
    c.closePath();
    c.fillStyle = bronze;
    c.fill();
    c.stroke();
    ball(c, 50, 82, 5, bronze);
    lines(c, [
      [58, 73],
      [51, 61],
      [60, 52],
      [54, 41],
    ]);
    for (const s of [-1, 1]) {
      c.beginPath();
      c.arc(50, 44, 40, s < 0 ? 2.75 : -0.4, s < 0 ? 3.55 : 0.4);
      c.stroke();
    }
  },
  /** The same as before. */
  same(c, { bronze }) {
    bar(c, 6, 60, 34, bronze);
    bar(c, 60, 60, 34, bronze);
    lines(
      c,
      [
        [45, 46],
        [55, 46],
      ],
      [
        [45, 56],
        [55, 56],
      ],
    );
  },
};

/** An exercise, as large as fits. A fraction stands as one writes it. */
function write(c: Pen, text: string, line: string) {
  c.fillStyle = line;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.direction = "ltr";
  const font = (size: number) => {
    c.font = `700 ${size}px ${token("--font-title")}`;
  };
  const [top, low] = text.split("/");
  if (low) {
    font(40);
    c.fillText(top as string, 50, 29);
    c.fillText(low, 50, 75);
    lines(c, [
      [26, 50],
      [74, 50],
    ]);
    return;
  }
  font(50);
  const size = Math.min(50, (50 * 88) / c.measureText(text).width);
  font(size);
  c.fillText(text, 50, 53);
}

/** A square of 100 in the middle of a square canvas: a little smaller, so that no corner comes onto the line of the circle. */
function ready(c: Pen, wide: number): string {
  c.translate(wide * 0.05, wide * 0.05);
  c.scale((wide * 0.9) / 100, (wide * 0.9) / 100);
  const line = token("--line") || "white";
  c.strokeStyle = line;
  c.lineWidth = 4;
  c.lineCap = "round";
  c.lineJoin = "round";
  return line;
}
const metal = (name: string) => token(`--metal-${name}`) || "gray";

/** Paints a bar as it lies on the bench, large: one tells the metal by its colour. `named`: with its letters over it. */
export const barDrawing = (of: Metal, named: boolean) => (c: Pen, wide: number) => {
  ready(c, wide);
  if (named) {
    letters(c, LETTERS[of], 50, 19, of === "bronze" ? 20 : 26);
    c.translate(0, 8);
  }
  c.translate(2, 25);
  c.scale(1.5, 1.5);
  const shape = (fill: string, ...dots: readonly Dot[]) => {
    c.beginPath();
    dots.forEach((d, i) => {
      if (i) c.lineTo(...d);
      else c.moveTo(...d);
    });
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  const front: Dot[] = [
    [4, 32],
    [12, 16],
    [52, 16],
    [60, 32],
  ];
  const top: Dot[] = [
    [12, 16],
    [19, 5],
    [45, 5],
    [52, 16],
  ];
  shape(metal(of), ...front);
  shape(metal(of), ...top);
  // The light falls on it from above.
  c.globalAlpha = 0.3;
  shape("white", ...top);
  c.globalAlpha = 1;
  shape(token("--metal-shine") || "transparent", [17, 28], [22, 19], [28, 19], [23, 28]);
  c.strokeStyle = token("--metal-line") || "black";
  c.lineWidth = 1.6;
  lines(
    c,
    [...front, [4, 32]],
    [
      [12, 16],
      [19, 5],
      [45, 5],
      [52, 16],
    ],
  );
};

/** A plate that was only left to cool, or one that was hammered too. */
export const plateDrawing = (of: (typeof PAIR)[number]) => (c: Pen, wide: number) => {
  ready(c, wide);
  c.lineWidth = 4;
  c.fillStyle = metal("bronze");
  c.beginPath();
  c.moveTo(14, 80);
  c.lineTo(24, 62);
  c.lineTo(76, 62);
  c.lineTo(86, 80);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  if (of === "hammered") {
    c.moveTo(38, 16);
    c.lineTo(62, 28);
    c.lineTo(56, 40);
    c.lineTo(32, 28);
    c.closePath();
    c.moveTo(50, 34);
    c.lineTo(80, 52);
  } else
    for (const x of [34, 50, 66]) {
      c.moveTo(x, 50);
      c.bezierCurveTo(x - 8, 42, x + 8, 32, x, 22);
    }
  c.stroke();
};

/** Paints what a reason shows into a square canvas. */
export const reasonDrawing = (draw: string) => (c: Pen, wide: number) => {
  const line = ready(c, wide);
  const paints = {
    line,
    copper: metal("copper"),
    tin: metal("tin"),
    bronze: metal("bronze"),
    gold: metal("gold"),
  };
  const paint = drawings[draw];
  if (paint) paint(c, paints);
  else write(c, draw, line);
};

/** Where something may come from: waves, a tree, and a pick with what it broke out of the rock. */
const WAVES = "M4 20q5-7 10 0t10 0t10 0t10 0M4 30q5-7 10 0t10 0t10 0t10 0";
const PICK = "M8 20C16 8 32 6 42 14M26 11 12 42M33 38l5-7 6 7zM20 42l3-4 4 4z";
const places: Record<Place, string> = {
  sea: WAVES,
  afar: WAVES,
  forest: "M24 44V30M24 5l11 14h-6l9 12H10l9-12h-6z",
  ground: PICK,
  here: PICK,
};
/** That drawing, and its word under it. */
export const placeDrawing = (of: Place, word: string) => (c: Pen, wide: number) => {
  c.strokeStyle = c.fillStyle = token("--line") || "white";
  c.lineCap = c.lineJoin = "round";
  const k = wide / 48;
  c.save();
  c.scale(k, k);
  c.translate(9, 1.5);
  c.scale(0.62, 0.62);
  c.lineWidth = 3.4;
  c.stroke(new Path2D(places[of]));
  c.restore();
  c.direction = "rtl";
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  // As large as fits where the circle is already narrower.
  const font = (size: number) => {
    c.font = `700 ${size}px ${token("--font-text")}`;
  };
  font(wide * 0.2);
  const size = Math.min(wide * 0.2, (wide * 0.2 * wide * 0.78) / c.measureText(word).width);
  font(size);
  c.fillText(word, wide / 2, wide * 0.83);
};
