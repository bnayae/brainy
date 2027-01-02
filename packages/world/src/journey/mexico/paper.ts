/** What is cut out of the paper, and with which chisel. */
export type Cut = "circle" | "leaf" | "star" | "triangle" | "diamond" | "square";
export type Edge = "ring" | "gouge" | "flat" | "corner";

/** One blow after the other, each as the line that it leaves. Together they go all round. Up is away from the flower. */
const blows: Record<Cut, readonly string[]> = {
  circle: ["M0-46A46 46 0 1 1-.1-46"],
  leaf: ["M0 76Q62 0 0-76", "M0-76Q-62 0 0 76"],
  star: ["M0-80Q10-10 62 0", "M62 0Q10 10 0 80", "M0 80Q-10 10-62 0", "M-62 0Q-10-10 0-80"],
  triangle: ["M0-70L62 50", "M62 50L-62 50", "M-62 50L0-70"],
  diamond: ["M-52 0L0-78L52 0", "M52 0L0 78L-52 0"],
  square: ["M-50-50L50-50", "M50-50L50 50", "M50 50L-50 50", "M-50 50L-50-50"],
};
/** What the edge of a chisel leaves, by itself. */
export const edges: Record<Edge, string> = {
  ring: "M0-46A46 46 0 1 1-.1-46",
  gouge: "M-76 24Q0-46 76 24",
  flat: "M-66 0L66 0",
  corner: "M-54 38L0-40L54 38",
};
export const blowsOf = (cut: Cut) => blows[cut].length;
/** Where the chisel stands for each blow, from the middle of the form, and how it is turned there. */
export function strikes(cut: Cut, i: number): { x: number; y: number; turn: number } {
  const [n, k] = [blowsOf(cut), i % blowsOf(cut)];
  if (n === 1) return { x: 0, y: 0, turn: 0 };
  const out = { circle: 0, leaf: 30, star: 20, triangle: 32, diamond: 42, square: 50 }[cut];
  const first = { circle: 0, leaf: 0, star: -45, triangle: -28, diamond: -90, square: -90 }[cut];
  const a = ((first + (k * 360) / n) * Math.PI) / 180;
  return { x: Math.cos(a) * out, y: Math.sin(a) * out, turn: a + Math.PI / 2 };
}

/** So large a sheet is drawn, and where the forms of its flower are: around its middle. */
export const SHEET = { wide: 1024, high: 760, x: 512, y: 354, far: 176 } as const;
/** So much larger or smaller than it is written down a form lies in the flower. */
export const LARGE = 0.9;
export const COLOURS = ["#f02f86", "#f4a91d", "#12a093", "#7a45c4", "#ee5a22"] as const;
const INK = "#2a1420";
const SPOTS = 8;
/** Where a form lies on the sheet, and how it is turned: its top is away from the middle. */
export function spotOf(i: number): { x: number; y: number; turn: number } {
  const turn = (i * Math.PI * 2) / SPOTS;
  return { x: SHEET.x + Math.sin(turn) * SHEET.far, y: SHEET.y - Math.cos(turn) * SHEET.far, turn };
}
type Pen = CanvasRenderingContext2D;
/** All the blows as one line, without lifting the pen, so that it can be filled. */
const filled = (cut: Cut) =>
  new Path2D(`${blows[cut].map((d, i) => (i ? d.replace(/^M-?[\d.]+ ?-?[\d.]+/, "") : d)).join("")}Z`);

function at(c: Pen, { x, y, turn }: { x: number; y: number; turn: number }, k: number, f: () => void) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(k, k);
  f();
  c.restore();
}
export interface SheetLook {
  /** From 0 to 4, what lies on top. */
  colour: number;
  cut: Cut;
  /** Where the form isn't cut yet: null, all of it is done. */
  spot: number | null;
  /** So many blows were made there already. */
  done: number;
  /** What was between them fell out. */
  open: boolean;
}
/** All the holes of a sheet but the one that is missing. */
function holes(c: Pen, { cut, spot, open }: SheetLook) {
  const dot = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  const { x, y, wide } = SHEET;
  const form = filled(cut);
  for (let i = 0; i < SPOTS; i++) if (i !== spot || open) at(c, spotOf(i), LARGE, () => c.fill(form));
  // The heart of the flower, and a small leaf between every two.
  dot(x, y, 26);
  for (let i = 0; i < 12; i++) dot(x + Math.sin(i * 0.5236) * 54, y - Math.cos(i * 0.5236) * 54, 8.5);
  const leaf = filled("leaf");
  for (let i = 0; i < SPOTS; i++) {
    const turn = ((i + 0.5) * Math.PI * 2) / SPOTS;
    at(c, { x: x + Math.sin(turn) * 252, y: y - Math.cos(turn) * 252, turn }, 0.4, () => c.fill(leaf));
  }
  // A fan in each corner, and a row at each side.
  for (const q of [-1, 1]) {
    for (const v of [-1, 1]) {
      const [fx, fy] = [x + q * 404, y + v * 232];
      dot(fx, fy, 15);
      const inward = Math.atan2(-q, v);
      for (let i = 0; i < 3; i++) {
        const turn = inward + (i - 1) * 0.72;
        at(c, { x: fx + Math.sin(turn) * 62, y: fy - Math.cos(turn) * 62, turn }, 0.46, () => c.fill(leaf));
      }
    }
    const gem = filled("diamond");
    for (let i = -1; i < 2; i++) at(c, { x: x + q * 424, y: y + i * 66, turn: 0 }, 0.34, () => c.fill(gem));
  }
  const tooth = filled("triangle");
  for (let i = 0; i < 12; i++) at(c, { x: 105 + i * 74, y: 66, turn: 0 }, 0.3, () => c.fill(tooth));
  for (let i = 0; i < 8; i++) dot(85 + i * ((wide - 48) / 8), 690, 15);
}
function edge(c: Pen) {
  const { wide } = SHEET;
  const step = (wide - 48) / 8;
  c.beginPath();
  c.moveTo(24, 18);
  c.lineTo(wide - 24, 18);
  c.lineTo(wide - 24, 656);
  for (let i = 0; i < 8; i++) {
    const s = wide - 24 - i * step;
    c.bezierCurveTo(s, 770, s - step, 770, s - step, 656);
  }
  c.closePath();
}
function canvas(wide: number, high: number): [HTMLCanvasElement, Pen] {
  const el = document.createElement("canvas");
  el.width = wide;
  el.height = high;
  return [el, el.getContext("2d") as Pen];
}
/** One sheet, with its holes. Its colour is flat, as tissue paper is, with a few folds. */
function sheet(color: string, look: SheetLook, folds = true): HTMLCanvasElement {
  const [el, c] = canvas(SHEET.wide, SHEET.high);
  c.fillStyle = color;
  edge(c);
  c.fill();
  if (folds) {
    c.save();
    c.clip();
    // It was folded in four, so each part takes the light a little differently.
    const { x, y } = SHEET;
    c.fillStyle = "rgba(255,255,255,.1)";
    c.fillRect(0, 0, x, y);
    c.fillStyle = "rgba(70,0,40,.07)";
    c.fillRect(x, y, x, 500);
    c.fillStyle = "rgba(255,255,255,.28)";
    c.fillRect(x - 1, 0, 2.5, 800);
    c.fillRect(0, y - 1, 1100, 2.5);
    c.restore();
  }
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "#000";
  holes(c, look);
  return el;
}
/** A line of ink around what was drawn, also inside each hole. */
function inked(el: HTMLCanvasElement, thick: number): HTMLCanvasElement {
  const [dark, d] = canvas(el.width, el.height);
  d.drawImage(el, 0, 0);
  d.globalCompositeOperation = "source-in";
  d.fillStyle = INK;
  d.fillRect(0, 0, el.width, el.height);
  const [out, c] = canvas(el.width, el.height);
  for (let i = 0; i < 16; i++) c.drawImage(dark, Math.cos(i * 0.3927) * thick, Math.sin(i * 0.3927) * thick);
  c.drawImage(el, 0, 0);
  return out;
}
/** The whole pile as one sees it from before: the one on top, and what shows of those under it. */
export function pile(look: SheetLook): HTMLCanvasElement {
  const [out, c] = canvas(SHEET.wide, SHEET.high);
  for (let i = 4; i >= 0; i--) {
    const color = COLOURS[(look.colour + i) % COLOURS.length] as string;
    c.drawImage(inked(sheet(color, look, !i), i ? 2 : 3.6), i * 3.4, i * 3.4);
  }
  if (look.spot === null || look.open) return out;
  const spot = spotOf(look.spot);
  at(c, spot, LARGE, () => {
    c.lineCap = c.lineJoin = "round";
    // Where something is missing: a light place, with a line that isn't closed.
    const form = filled(look.cut);
    c.fillStyle = "rgba(255,255,255,.24)";
    c.fill(form);
    c.setLineDash([17, 15]);
    c.strokeStyle = "rgba(42,20,32,.55)";
    c.lineWidth = 15;
    c.stroke(form);
    c.strokeStyle = "#fff";
    c.lineWidth = 9;
    c.stroke(form);
    c.setLineDash([]);
    for (const d of blows[look.cut].slice(0, look.done)) {
      c.strokeStyle = INK;
      c.lineWidth = 12;
      c.stroke(new Path2D(d));
    }
  });
  return out;
}
/** What falls out of it. */
export function piece(cut: Cut, colour: number): HTMLCanvasElement {
  const [el, c] = canvas(180, 180);
  at(c, { x: 90, y: 90, turn: 0 }, 1, () => {
    const form = filled(cut);
    c.fillStyle = COLOURS[colour] as string;
    c.fill(form);
  });
  return inked(el, 3);
}
/** A sheet that hangs on a string: white here, and each one gets its own colour. */
export function hangs(look: SheetLook): HTMLCanvasElement {
  const big = sheet("#ffffff", { ...look, spot: null }, false);
  const [el, c] = canvas(512, 380);
  c.drawImage(inked(big, 7), 0, 0, 512, 380);
  return el;
}

/** A sheet for trying: brown paper, on which one sees what a chisel leaves, or the pile from the side. */
export type Card =
  | { kind: "edges"; edges: readonly Edge[]; cut: Cut }
  | { kind: "trace"; edge: Edge; cut: Cut; done: boolean }
  | { kind: "side" };
export const CARD = { wide: 1024, high: 470 } as const;
/** Where a chisel strikes on it. */
export const TRY = { x: 700, y: 245 } as const;
export function card(what: Card): HTMLCanvasElement {
  const { wide, high } = CARD;
  const [el, c] = canvas(wide, high);
  c.fillStyle = "#efdcb4";
  c.beginPath();
  c.moveTo(14, 20);
  c.lineTo(400, 12);
  c.lineTo(1008, 18);
  c.lineTo(1012, 300);
  c.lineTo(1006, 456);
  c.lineTo(500, 462);
  c.lineTo(16, 454);
  c.closePath();
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = "rgba(150,110,60,.22)";
  c.lineWidth = 3;
  c.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const [x, y] = [(i * 379) % wide, (i * 197) % high];
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 30 + (i % 5) * 14, y + ((i * 7) % 9) - 4);
    c.stroke();
  }
  c.restore();
  const line = (path: string | Path2D, x: number, y: number, k: number, ink = INK, thick = 13) =>
    at(c, { x, y, turn: 0 }, k, () => {
      c.lineCap = c.lineJoin = "round";
      c.strokeStyle = ink;
      c.lineWidth = thick / k;
      c.stroke(typeof path === "string" ? new Path2D(path) : path);
    });
  if (what.kind === "edges") {
    // At the left what is wanted, and beside it what each of them leaves.
    c.setLineDash([22, 20]);
    line(filled(what.cut), 165, high / 2, 1.6, "#a06a3c", 10);
    c.setLineDash([]);
    line("M0-130L0 130", 318, high / 2, 1, "rgba(150,110,60,.5)", 5);
    what.edges.forEach((e, i) => {
      line(edges[e], 350 + ((i + 0.5) * (wide - 380)) / what.edges.length, high / 2, 1.2);
    });
  }
  if (what.kind === "trace") {
    // What is wanted, and beside it what this one leaves.
    c.setLineDash([22, 20]);
    line(filled(what.cut), wide - TRY.x, TRY.y, 1.75, "#a06a3c", 10);
    c.setLineDash([]);
    if (what.done) line(edges[what.edge], TRY.x, TRY.y, 1.5);
  }
  if (what.kind === "side") {
    // The pile from the side, much larger: thin lines on each other, between two nails.
    const [left, right, top, low] = [150, 874, 200, 330];
    const n = 50;
    for (let i = 0; i < n; i++) {
      c.fillStyle = COLOURS[i % COLOURS.length] as string;
      const y = top + ((low - top) * i) / n;
      const in_ = ((i * 37) % 11) - 5;
      c.fillRect(left + in_, y, right - left, (low - top) / n - 0.7);
    }
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.strokeRect(left - 8, top - 5, right - left + 18, low - top + 9);
    c.fillStyle = "#8a5a34";
    c.fillRect(90, low + 6, 844, 58);
    c.strokeRect(90, low + 6, 844, 58);
    for (const x of [205, 819]) {
      c.fillStyle = "#dfe3ec";
      c.fillRect(x - 6, top - 34, 12, 34);
      c.strokeRect(x - 6, top - 34, 12, 34);
      c.fillRect(x - 24, top - 48, 48, 16);
      c.strokeRect(x - 24, top - 48, 48, 16);
    }
    // And the chisel on it.
    c.fillStyle = "#c3cbd8";
    c.beginPath();
    c.moveTo(486, 90);
    c.lineTo(538, 90);
    c.lineTo(530, top - 6);
    c.lineTo(494, top - 6);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#b9652f";
    c.fillRect(480, 30, 64, 60);
    c.strokeRect(480, 30, 64, 60);
  }
  return inked(el, 3.4);
}
