import { INK } from "./craft";

/** How a plant looks, all from 0 to 1 but how many pairs of leaves it has. */
export interface Plant {
  kind: "leafy" | "cactus" | "papyrus";
  tall: number;
  leaves: number;
  /** How large its leaves are. */
  large: number;
  /** It had no light. */
  pale: number;
  /** It hangs, and it is brown. */
  hangs: number;
  brown: number;
}
type Colour = readonly [number, number, number];
const GREEN: Colour = [72, 168, 74];
const PALE: Colour = [226, 224, 138];
const BROWN: Colour = [164, 112, 52];
const mix = (a: Colour, b: Colour, k: number): Colour =>
  a.map((v, i) => v + ((b[i] as number) - v) * k) as unknown as Colour;
const css = (c: Colour, light = 1) => `rgb(${c.map((v) => Math.min(255, Math.round(v * light))).join(" ")})`;

/** Draws a plant that comes out of the lower edge of its sheet, in the middle. */
export function drawPlant(c: CanvasRenderingContext2D, w: number, h: number, p: Plant) {
  c.clearRect(0, 0, w, h);
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = INK;
  const hue = mix(mix(GREEN, PALE, p.pale), BROWN, p.brown);
  if (p.kind === "cactus") cactus(c, w, h, p, hue);
  else if (p.kind === "papyrus") papyrus(c, w, h, p, hue);
  else leafy(c, w, h, p, hue);
}

/** A leaf that begins at a point and goes out of it. Its upper half has more light. */
function leaf(c: CanvasRenderingContext2D, x: number, y: number, a: number, long: number, hue: Colour) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const wide = long * 0.3;
  const half = (s: number) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(long * 0.25, s * wide * 1.3, long * 0.75, s * wide, long, 0);
    c.closePath();
  };
  // Whichever side of it looks up.
  const up = Math.cos(a) >= 0 ? -1 : 1;
  c.fillStyle = css(hue, 0.82);
  half(-up);
  c.fill();
  c.fillStyle = css(hue, 1.16);
  half(up);
  c.fill();
  c.lineWidth = Math.max(1.6, long * 0.045);
  half(-1);
  c.stroke();
  half(1);
  c.stroke();
  c.restore();
}
function leafy(c: CanvasRenderingContext2D, w: number, h: number, p: Plant, hue: Colour) {
  // The stem, step by step. What hangs bends more and more towards its end.
  const long = p.tall * h * 0.84;
  const steps = 40;
  const at: [x: number, y: number, a: number][] = [];
  let [x, y] = [w / 2, h];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = 0.1 * Math.sin(t * 5) * (1 - p.hangs) + p.hangs * 2.75 * t * t;
    at.push([x, y, a]);
    x += (Math.sin(a) * long) / steps;
    y -= (Math.cos(a) * long) / steps;
  }
  const line = (wide: number, style: string) => {
    c.beginPath();
    at.forEach(([a, b], i) => void (i ? c.lineTo(a, b) : c.moveTo(a, b)));
    c.lineWidth = wide;
    c.strokeStyle = style;
    c.stroke();
  };
  const thick = w * 0.036 * (1 - 0.35 * p.pale);
  line(thick + w * 0.022, INK);
  line(thick, css(hue, 0.9));
  c.strokeStyle = INK;
  const size = w * 0.33 * p.large;
  const whole = Math.ceil(p.leaves);
  for (let i = 0; i < whole; i++) {
    // The last pair is still growing.
    const grows = Math.min(1, p.leaves - i);
    const t = 0.2 + (0.72 * i) / Math.max(1, p.leaves - 0.4);
    const [a, b, turn] = at[Math.min(steps, Math.round(t * steps))] ?? [w / 2, h, 0];
    const big = size * grows * (1 - 0.34 * t);
    for (const side of [-1, 1]) {
      const rises = -Math.PI / 2 + side * (1.02 + 0.16 * (i % 2)) + turn;
      // Hanging leaves look down, wherever they began.
      const down = Math.PI / 2 - side * 0.34;
      leaf(c, a, b, rises + (down - rises) * p.hangs * 0.8, big, mix(hue, GREEN, 0.05 * (i % 3)));
    }
  }
  const [a, b, turn] = at[steps] ?? [w / 2, 0, 0];
  for (const side of [-0.34, 0.34]) leaf(c, a, b, -Math.PI / 2 + side + turn, size * 0.62, hue);
}
function cactus(c: CanvasRenderingContext2D, w: number, h: number, p: Plant, hue: Colour) {
  const high = p.tall * h * 0.62;
  const wide = w * (0.27 - 0.07 * p.brown);
  c.save();
  c.translate(w / 2, h);
  // It leans to a side when its roots have gone.
  c.rotate(p.hangs * 0.42);
  const part = (x: number, y: number, W: number, H: number) => {
    const shape = () => {
      c.beginPath();
      c.roundRect(x - W / 2, y - H, W, H, [W / 2, W / 2, W * 0.2, W * 0.2]);
    };
    shape();
    c.fillStyle = css(hue, 0.86);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = css(hue, 1.14);
    c.fillRect(x - W / 2, y - H, W * 0.46, H);
    c.strokeStyle = css(hue, 0.62);
    c.lineWidth = w * 0.008;
    for (const k of [-0.25, 0, 0.25]) {
      c.beginPath();
      c.moveTo(x + k * W, y);
      c.lineTo(x + k * W, y - H);
      c.stroke();
    }
    c.restore();
    shape();
    c.strokeStyle = INK;
    c.lineWidth = w * 0.015;
    c.stroke();
    c.strokeStyle = "#fff6de";
    c.lineWidth = w * 0.007;
    for (let i = 0; i < Math.round(H / (w * 0.07)); i++) {
      const [a, b] = [x + ((i % 3) - 1) * W * 0.25, y - H + w * 0.06 + i * w * 0.07];
      c.beginPath();
      c.moveTo(a - w * 0.014, b - w * 0.012);
      c.lineTo(a, b);
      c.lineTo(a + w * 0.014, b - w * 0.012);
      c.stroke();
    }
  };
  if (p.leaves > 1) {
    const arm = Math.min(1, p.leaves - 1);
    for (const [side, at] of [
      [-1, 0.42],
      [1, 0.56],
    ] as const) {
      const y = -high * at;
      part(side * wide * 0.95, y - high * 0.02, wide * 0.5, high * 0.3 * arm);
      c.fillStyle = css(hue, 0.9);
      c.strokeStyle = INK;
      c.lineWidth = w * 0.015;
      c.beginPath();
      c.roundRect(side < 0 ? -wide * 1.2 : wide * 0.3, y - high * 0.06, wide * 0.9, high * 0.09, w * 0.03);
      c.fill();
      c.stroke();
    }
  }
  part(0, 0, wide, high);
  // It flowers when it is well.
  if (p.leaves > 1.8) {
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? "#f27aa5" : "#ff9dbf";
      c.beginPath();
      c.ellipse(
        Math.sin(i * 1.05) * w * 0.036,
        -high - w * 0.03 - Math.cos(i * 1.05) * w * 0.036,
        w * 0.032,
        w * 0.032,
        0,
        0,
        7,
      );
      c.fill();
    }
    c.fillStyle = "#ffd75e";
    c.beginPath();
    c.arc(0, -high - w * 0.03, w * 0.02, 0, 7);
    c.fill();
  }
  c.restore();
}
function papyrus(c: CanvasRenderingContext2D, w: number, h: number, p: Plant, hue: Colour) {
  const many = Math.max(2, Math.round(p.leaves + 1));
  for (let i = 0; i < many; i++) {
    const side = many > 1 ? (i / (many - 1)) * 2 - 1 : 0;
    const high = p.tall * h * (0.8 - 0.14 * Math.abs(side) - 0.06 * (i % 2));
    const lean = side * 0.24 + p.hangs * (side < 0 ? -0.8 : 0.8);
    const [x0, y0] = [w / 2 + side * w * 0.05, h];
    const [x, y] = [x0 + Math.sin(lean) * high, y0 - Math.cos(lean) * high + p.hangs * high * 0.35];
    const stem = (wide: number, style: string) => {
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(x0 + Math.sin(lean) * high * 0.2, y0 - high * 0.72, x, y);
      c.lineWidth = wide;
      c.strokeStyle = style;
      c.stroke();
    };
    stem(w * 0.04, INK);
    stem(w * 0.022, css(hue, 0.95));
    // A head like an umbrella.
    const rays = 11;
    for (const [wide, style] of [
      [w * 0.024, INK],
      [w * 0.012, css(hue, 1.2)],
    ] as const) {
      c.strokeStyle = style;
      c.lineWidth = wide;
      for (let k = 0; k < rays; k++) {
        const a = -Math.PI / 2 + ((k / (rays - 1)) * 2 - 1) * 1.45 + lean;
        const r = w * 0.17 * p.large * (1 - 0.2 * Math.abs(k / (rays - 1) - 0.5));
        const droop = r * (0.25 + 1.1 * p.hangs);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(
          x + Math.cos(a) * r * 0.7,
          y + Math.sin(a) * r,
          x + Math.cos(a) * r,
          y + Math.sin(a) * r + droop,
        );
        c.stroke();
      }
    }
  }
}

/** What a plant needs, drawn with a few lines in the middle of a square that is `size` wide. */
export function drawNeed(
  c: CanvasRenderingContext2D,
  what: "light" | "water" | "warm",
  x: number,
  y: number,
  size: number,
  /** It hasn't got it, so there is a line through it. */
  without = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.lineJoin = c.lineCap = "round";
  c.lineWidth = 8;
  c.beginPath();
  if (what === "light") {
    c.arc(0, -10, 27, Math.PI * 0.8, Math.PI * 2.2);
    c.quadraticCurveTo(13, 20, 12, 28);
    c.lineTo(-12, 28);
    c.quadraticCurveTo(-13, 20, -21.8, 5.9);
    c.closePath();
    c.moveTo(-9, 41);
    c.lineTo(9, 41);
  } else if (what === "water") {
    c.moveTo(0, -38);
    c.bezierCurveTo(16, -14, 28, 2, 28, 15);
    c.arc(0, 15, 28, 0, Math.PI);
    c.bezierCurveTo(-28, 2, -16, -14, 0, -38);
    c.closePath();
  } else {
    c.arc(0, 23, 17, -Math.PI * 0.3, Math.PI * 1.3);
    c.lineTo(-10, -30);
    c.arc(0, -30, 10, Math.PI, Math.PI * 2);
    c.closePath();
    c.moveTo(0, 22);
    c.lineTo(0, -12);
  }
  c.stroke();
  if (without) {
    c.beginPath();
    c.moveTo(-36, 38);
    c.lineTo(36, -38);
    c.stroke();
  }
  c.restore();
}
