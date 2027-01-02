import type * as T from "three";
import { type Crop, cropped, framed } from "../country";

/** What one sees from near at the inlet. */
export type Close = "bark" | "forest" | "house" | "fire" | "grain" | "pod" | `pasta-${0 | 1 | 2}`;
const CROPS = {
  forest: { x: 0.02, y: 0.27, of: 0.62 },
  house: { x: 0.16, y: 0.3, of: 0.72 },
} satisfies Record<string, Crop>;
const INK = "#2a1a1c";
const ALL: Crop = { x: 0, y: 0, of: 1 };

const sky = (
  c: CanvasRenderingContext2D,
  wide: number,
  high: number,
  [up, low]: readonly [string, string],
) => {
  const g = c.createLinearGradient(0, 0, 0, high);
  g.addColorStop(0, up);
  g.addColorStop(1, low);
  c.fillStyle = g;
  c.fillRect(0, 0, wide, high);
};
const line = (c: CanvasRenderingContext2D, wide: number, color = INK) => {
  c.lineWidth = wide;
  c.strokeStyle = color;
  c.stroke();
};

/** Wood is a bundle of thin tubes. Between the dry ones there is no room, and between the warm and wet ones there is water. */
function grain(c: CanvasRenderingContext2D, wide: number, high: number) {
  for (const wet of [false, true]) {
    const x0 = wet ? wide / 2 : 0;
    c.save();
    c.beginPath();
    c.rect(x0, 0, wide / 2, high);
    c.clip();
    sky(c, wide, high, wet ? ["#3f95c4", "#2b6f9f"] : ["#6b3a26", "#542b1f"]);
    const many = 7;
    for (let i = -1; i <= many; i++) {
      const y = ((i + 0.5) * high) / many;
      const thick = wet ? 52 : 82;
      const at = (x: number) =>
        y + (wet ? Math.sin(x * 0.009 + i * 0.5) * 24 + Math.sin(x * 0.021 + i) * 5 : 0);
      c.lineCap = "butt";
      for (const [w, color, up] of [
        [thick + 9, INK, 0],
        [thick, wet ? "#d98f58" : "#b56c43", 0],
        [thick * 0.5, wet ? "#eeb682" : "#cb8257", -thick * 0.16],
        [thick * 0.12, wet ? "#ffe2bd" : "#e5a67a", -thick * 0.28],
      ] as const) {
        c.beginPath();
        for (let x = x0 - 20; x <= x0 + wide / 2 + 20; x += 12) c.lineTo(x, at(x) + up);
        line(c, w, color);
      }
    }
    c.restore();
  }
  c.beginPath();
  c.moveTo(wide / 2, 0);
  c.lineTo(wide / 2, high);
  line(c, 16, "#fff8e6");
}
/** A pod of peas that two thumbs are about to press open in its middle. */
function pod(c: CanvasRenderingContext2D, wide: number, high: number) {
  sky(c, wide, high, ["#e9d9a8", "#cfae74"]);
  const [x, y] = [wide / 2, high / 2];
  const half = wide * 0.41;
  const shape = (deep: number) => {
    c.beginPath();
    c.moveTo(x - half, y);
    c.bezierCurveTo(x - half * 0.55, y - deep, x + half * 0.55, y - deep, x + half, y - 6);
    c.bezierCurveTo(x + half * 0.55, y + deep, x - half * 0.55, y + deep, x - half, y);
    c.closePath();
  };
  c.save();
  c.translate(14, 26);
  shape(150);
  c.fillStyle = "rgba(70,40,20,.3)";
  c.fill();
  c.restore();
  shape(150);
  c.fillStyle = "#6fae45";
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 7; i++) {
    const at = x + (i - 3) * 104;
    const r = 62 - Math.abs(i - 3) * 9;
    const g = c.createRadialGradient(at - 18, y - 24, 4, at, y, r);
    g.addColorStop(0, "#c9ec8a");
    g.addColorStop(0.55, "#8dc957");
    g.addColorStop(1, "rgba(111,174,69,0)");
    c.fillStyle = g;
    c.fillRect(at - r, y - r, r * 2, r * 2);
  }
  c.restore();
  shape(150);
  line(c, 9);
  // The seam along which it opens.
  c.beginPath();
  c.moveTo(x - half + 20, y - 2);
  c.quadraticCurveTo(x, y - 14, x + half - 20, y - 6);
  line(c, 6, "#3d6d2c");
  for (const way of [-1, 1]) {
    c.beginPath();
    c.moveTo(x, y + way * 46);
    c.lineTo(x, y + way * 208);
    c.moveTo(x - 42, y + way * 168);
    c.lineTo(x, y + way * 214);
    c.lineTo(x + 42, y + way * 168);
    c.lineCap = c.lineJoin = "round";
    line(c, 34, INK);
    line(c, 20, "#fff8e6");
  }
}
/** Spaghetti: dry it is straight, in hot water it gets soft, and then it bends as one likes. */
function pasta(c: CanvasRenderingContext2D, wide: number, high: number, step: number) {
  sky(c, wide, high, step === 1 ? ["#40617c", "#2b4256"] : ["#8fb9c9", "#5f8ea6"]);
  const strands = (draw: (i: number) => void) => {
    for (let i = 0; i < 17; i++) {
      c.beginPath();
      draw(i);
      c.lineCap = "round";
      c.lineJoin = "round";
      line(c, 21, INK);
      line(c, 14, i % 3 ? "#f0c869" : "#f8dc92");
    }
  };
  if (step === 0)
    strands((i) => {
      c.moveTo(wide * 0.1 + (i % 4) * 14, high * 0.24 + i * 23);
      c.lineTo(wide * 0.9 - (i % 3) * 17, high * 0.2 + i * 24);
    });
  if (step === 1) {
    strands((i) => {
      const x = wide * 0.3 + i * 29;
      c.moveTo(x - 90 + i * 11, high * 0.06 + (i % 3) * 14);
      c.lineTo(x, high * 0.5);
      c.bezierCurveTo(x + 30, high * 0.72, x + 150 - i * 20, high * 0.78, x + 190 - i * 24, high * 0.9);
    });
    const g = c.createLinearGradient(0, high * 0.48, 0, high);
    g.addColorStop(0, "rgba(140,205,230,.78)");
    g.addColorStop(1, "rgba(70,140,180,.72)");
    c.fillStyle = g;
    c.fillRect(0, high * 0.48, wide, high);
    c.beginPath();
    c.ellipse(wide / 2, high * 0.48, wide * 0.6, 26, 0, 0, 7);
    c.fillStyle = "#c5e9f4";
    c.fill();
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.arc((i * 197) % wide, high * 0.54 + ((i * 83) % (high * 0.42)), 7 + ((i * 5) % 13), 0, 7);
      line(c, 4, "rgba(240,252,255,.8)");
    }
  }
  if (step === 2)
    strands((i) => {
      const r = 60 + i * 17;
      const a = i * 0.7;
      const [x, y] = [wide / 2 + Math.cos(i * 2.1) * 34, high / 2 + Math.sin(i * 1.7) * 20];
      c.ellipse(x, y, r * 1.5, r * 0.86, Math.sin(i) * 0.3, a, a + 4.9);
    });
}

/** Draws one of them, in the frame that all such pictures have. */
export function close(near: Close, tex: Record<"tree" | "stones" | "left" | "right", T.Texture>) {
  return framed((c, wide, high) => {
    if (near === "bark") cropped(c, tex.tree, ALL);
    else if (near === "fire") cropped(c, tex.stones, ALL);
    else if (near === "grain") grain(c, wide, high);
    else if (near === "pod") pod(c, wide, high);
    else if (near === "forest") {
      sky(c, wide, high, ["#a9c6cc", "#7d9a72"]);
      cropped(c, tex.left, CROPS.forest);
    } else if (near === "house") {
      sky(c, wide, high, ["#a9cbe0", "#86a47c"]);
      cropped(c, tex.right, CROPS.house);
    } else pasta(c, wide, high, Number(near.slice(-1)));
  });
}
