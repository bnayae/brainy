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
  silver: string;
  brass: string;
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
/** A round mirror on its foot. */
function glass(c: Pen, fill: string) {
  c.beginPath();
  c.moveTo(50, 74);
  c.lineTo(50, 90);
  c.moveTo(34, 91);
  c.lineTo(66, 91);
  c.stroke();
  ball(c, 50, 42, 32, fill);
}
/** A flower, from in front. */
function blossom(c: Pen, x: number, y: number, r: number, fill: string) {
  for (const [far, wide, off] of [
    [0.62, 0.36, 0],
    [0.34, 0.24, 0.4],
  ] as const)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI + off;
      c.save();
      c.translate(x + Math.sin(a) * r * far, y - Math.cos(a) * r * far);
      c.rotate(a);
      c.beginPath();
      c.ellipse(0, 0, r * wide * 0.72, r * wide, 0, 0, 7);
      c.fillStyle = fill;
      c.fill();
      c.stroke();
      c.restore();
    }
  ball(c, x, y, r * 0.16, fill);
}
/** Scales that lean so much, and a flower on each side. */
function scales(c: Pen, leans: number, left: string, right: string) {
  lines(
    c,
    [
      [50, 18],
      [50, 88],
    ],
    [
      [34, 90],
      [66, 90],
    ],
    [
      [20, 22 - leans],
      [80, 22 + leans],
    ],
    [
      [20, 22 - leans],
      [20, 38 - leans],
    ],
    [
      [80, 22 + leans],
      [80, 38 + leans],
    ],
  );
  c.lineWidth = THIN;
  blossom(c, 20, 54 - leans, 18, left);
  blossom(c, 80, 54 + leans, 18, right);
}
/** A trumpet, in a square of 100. Also in the glass (things.ts). */
export function horn(c: Pen, fill: string) {
  const edge = c.strokeStyle;
  // Its tube is bent: first the line around it, and then the metal.
  for (const [colour, wide] of [
    [edge, 13],
    [fill, 6],
  ] as const) {
    c.strokeStyle = colour;
    c.lineWidth = wide;
    c.beginPath();
    c.moveTo(10, 44);
    c.lineTo(66, 44);
    c.moveTo(60, 44);
    c.lineTo(28, 44);
    c.bezierCurveTo(14, 46, 14, 70, 28, 70);
    c.lineTo(56, 70);
    c.bezierCurveTo(68, 70, 68, 46, 56, 44);
    c.stroke();
    c.beginPath();
    for (const x of [34, 44, 54]) {
      c.moveTo(x, 30);
      c.lineTo(x, 66);
    }
    c.stroke();
  }
  c.strokeStyle = edge;
  c.lineWidth = THIN;
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(64, 40.5);
  c.quadraticCurveTo(82, 40, 92, 22);
  c.lineTo(92, 66);
  c.quadraticCurveTo(82, 48, 64, 47.5);
  c.closePath();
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
  /** Atoms of two metals that are as big as each other: the upper row slides. */
  alike(c, { gold, silver }) {
    arrow(c, [24, 13], [78, 13], 11);
    c.lineWidth = THIN;
    ROW.forEach((x, i) => {
      ball(c, x + 6, 36, 10.5, i === 1 ? silver : gold);
      ball(c, x - 4, 60, 10.5, i === 2 ? silver : gold);
      ball(c, x - 4, 82, 10.5, i === 0 ? silver : gold);
    });
  },
  /** A shield that held. */
  holds(c, { gold }) {
    ball(c, 50, 50, 38, gold);
    c.lineWidth = THIN;
    ball(c, 50, 50, 25, gold);
    ball(c, 50, 50, 8, gold);
  },
  /** One that gave way: where it was hit its edge and its rings went in. */
  dented(c, { gold }) {
    const ring = (far: number, deep: number) => {
      c.beginPath();
      for (let i = 0; i < 72; i++) {
        const turn = (i * Math.PI) / 36;
        const hit = (at: number, wide: number) =>
          Math.exp(-((Math.atan2(Math.sin(turn - at), Math.cos(turn - at)) / wide) ** 2));
        const r = far - deep * (hit(-0.75, 0.34) + 0.75 * hit(2.5, 0.3));
        c.lineTo(50 + r * Math.cos(turn), 50 + r * Math.sin(turn));
      }
      c.closePath();
      c.fillStyle = gold;
      c.fill();
      c.stroke();
    };
    ring(38, 15);
    c.lineWidth = THIN;
    ring(25, 8);
    ball(c, 50, 50, 8, gold);
  },
  /** A bell that is whole, and its sound. */
  rings(c, { bronze }) {
    c.beginPath();
    c.moveTo(24, 74);
    c.bezierCurveTo(36, 62, 30, 24, 50, 22);
    c.bezierCurveTo(70, 24, 64, 62, 76, 74);
    c.closePath();
    c.fillStyle = bronze;
    c.fill();
    c.stroke();
    ball(c, 50, 82, 5, bronze);
    for (const s of [-1, 1])
      for (const far of [33, 43]) {
        c.beginPath();
        c.arc(50, 50, far, s < 0 ? 2.75 : -0.4, s < 0 ? 3.55 : 0.4);
        c.stroke();
      }
  },
  /** A bucket: it is hollow too. */
  bucket(c, { tin }) {
    c.beginPath();
    c.arc(50, 34, 26, Math.PI, 0);
    c.stroke();
    c.beginPath();
    c.moveTo(22, 36);
    c.lineTo(78, 36);
    c.lineTo(69, 86);
    c.lineTo(31, 86);
    c.closePath();
    c.fillStyle = tin;
    c.fill();
    c.stroke();
  },
  /** Oneself in a mirror. */
  mirror(c, { tin, copper }) {
    glass(c, tin);
    c.save();
    c.beginPath();
    c.arc(50, 42, 27, 0, 7);
    c.clip();
    ball(c, 50, 74, 21, copper);
    ball(c, 50, 39, 11.5, copper);
    c.restore();
  },
  /** And one in which there is only a stain. */
  blur(c, { tin, copper }) {
    glass(c, tin);
    c.save();
    c.beginPath();
    c.arc(50, 42, 25, 0, 7);
    c.clip();
    const g = c.createRadialGradient(50, 50, 2, 50, 50, 27);
    g.addColorStop(0, copper);
    g.addColorStop(1, tin);
    c.fillStyle = g;
    c.fillRect(20, 12, 60, 60);
    c.restore();
  },
  /** One that broke. */
  broken(c, { tin }) {
    glass(c, tin);
    c.lineWidth = THIN;
    lines(
      c,
      [
        [55, 46],
        [42, 34],
        [44, 15],
      ],
      [
        [55, 46],
        [68, 36],
        [76, 34],
      ],
      [
        [55, 46],
        [52, 58],
        [58, 68],
      ],
      [
        [55, 46],
        [36, 52],
        [24, 48],
      ],
    );
  },
  /** One that gives no light back. */
  dark(c) {
    glass(c, "#151019");
  },
  /** Light that comes to a rough metal, and goes back from it to everywhere. */
  scatter(c, { tin }) {
    c.beginPath();
    c.moveTo(8, 70);
    for (let i = 0; i < 7; i++) c.lineTo(15 + i * 12, i % 2 ? 72 : 61);
    c.lineTo(92, 70);
    c.lineTo(92, 88);
    c.lineTo(8, 88);
    c.closePath();
    c.fillStyle = tin;
    c.fill();
    c.stroke();
    arrow(c, [34, 56], [12, 34], 9);
    arrow(c, [44, 54], [36, 14], 9);
    arrow(c, [58, 54], [66, 16], 9);
    arrow(c, [68, 56], [90, 40], 9);
  },
  /** Both weigh the same. */
  even(c, { brass, gold }) {
    scales(c, 0, brass, gold);
  },
  /** The one of gold is heavier. */
  heavy(c, { brass, gold }) {
    scales(c, 12, brass, gold);
  },
  /** It shines as on the first day. */
  shines(c, { brass }) {
    c.lineWidth = THIN;
    blossom(c, 46, 56, 38, brass);
    arrow(c, [84, 10], [84, 30], 0);
    arrow(c, [74, 20], [94, 20], 0);
  },
  /** It grew brown and green. */
  dull(c) {
    c.lineWidth = THIN;
    blossom(c, 50, 50, 42, "#5f8a78");
  },
  /** Many atoms of gold, and few of brass. */
  many(c, { gold }) {
    c.lineWidth = THIN;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) ball(c, 20 + x * 18 + (y % 2) * 6, 22 + y * 18, 8, gold);
  },
  /** One atom of gold is as heavy as three of copper. */
  atom(c, { copper, gold }) {
    lines(c, [
      [8, 62],
      [92, 62],
    ]);
    lines(c, [
      [50, 62],
      [38, 86],
      [62, 86],
      [50, 62],
    ]);
    c.lineWidth = THIN;
    ball(c, 24, 42, 17, gold);
    for (const [x, y] of [
      [66, 50],
      [86, 50],
      [76, 32],
    ] as const)
      ball(c, x, y, 9.5, copper);
  },
  /** Only its colour. */
  gold(c, { gold }) {
    c.lineWidth = THIN;
    blossom(c, 50, 50, 42, gold);
  },
  /** A trumpet. */
  horn(c, { brass }) {
    horn(c, brass);
  },
  /** A star: whoever is told about. */
  star(c, { gold }) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const [far, turn] = [i % 2 ? 17 : 40, (i * Math.PI) / 5];
      c.lineTo(50 + far * Math.sin(turn), 53 - far * Math.cos(turn));
    }
    c.closePath();
    c.fillStyle = gold;
    c.fill();
    c.stroke();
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
    letters(c, LETTERS[of], 50, 19, LETTERS[of].length > 2 ? 20 : 26);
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
    silver: metal("silver"),
    brass: metal("brass"),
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
/** That drawing. Its word is under the circle. */
export const placeDrawing = (of: Place) => (c: Pen, wide: number) => {
  c.strokeStyle = token("--line") || "white";
  c.lineCap = c.lineJoin = "round";
  const k = wide / 48;
  c.scale(k, k);
  c.translate(5.5, 5.5);
  c.scale(0.77, 0.77);
  c.lineWidth = 3.2;
  c.stroke(new Path2D(places[of]));
};
