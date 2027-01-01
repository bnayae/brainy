import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Craft, INK } from "./craft";

/** A rowing boat with a small sail. Its bow looks towards -z, and the water reaches its sides at 0. */
const LONG = 3;
const WIDE = 0.68;
const DEEP = 0.42;
const MAST = -0.74;
/** Where each thing is in the painting: from the left and the top, and how wide and high, all from 0 to 1. */
const PARTS = {
  out: [0, 0, 1, 0.3],
  in: [0, 0.3, 1, 0.3],
  rim: [0, 0.6, 0.5, 0.1],
  wood: [0.5, 0.6, 0.5, 0.1],
  sail: [0, 0.7, 0.6, 0.3],
  pole: [0.6, 0.7, 0.4, 0.3],
} as const;
type Part = keyof typeof PARTS;
type At = readonly [x: number, y: number, z: number];

/** How far the side is from the middle at a point between the stern (-1) and the bow (1), and how high it is there. */
const side = (t: number) => WIDE * (t < 0 ? 1 - 0.32 * t ** 2 : Math.cos((t * Math.PI) / 2) ** 0.72);
const edge = (t: number) => 0.3 + (t > 0 ? 0.24 : 0.1) * t ** 2;

/** A sheet that is bent: `at` says where each point of it is, and `part` what is painted on it. */
function sheet(part: Part, many: number, across: number, at: (a: number, b: number) => At) {
  const g = new T.PlaneGeometry(1, 1, many, across);
  const [p, uv] = [g.getAttribute("position"), g.getAttribute("uv")];
  const [x, y, w, h] = PARTS[part];
  for (let i = 0; i < p.count; i++) {
    const [a, b] = [uv.getX(i), uv.getY(i)];
    p.setXYZ(i, ...at(a, b));
    uv.setXY(i, x + (0.01 + a * 0.98) * w, 1 - (y + (0.02 + (1 - b) * 0.96) * h));
  }
  g.deleteAttribute("normal");
  return g;
}
/** A bar from one point to another. */
function bar(part: Part, from: At, to: At, thick: number) {
  const [a, b] = [new T.Vector3(...from), new T.Vector3(...to)];
  const g = new T.CylinderGeometry(thick, thick, a.distanceTo(b), 7);
  const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(turn).translate(...a.add(b).multiplyScalar(0.5).toArray());
  return put(part, g);
}
const plank = (wide: number, high: number, deep: number, [x, y, z]: At) =>
  put("wood", new T.BoxGeometry(wide, high, deep).translate(x, y, z));
function put(part: Part, g: T.BufferGeometry) {
  const uv = g.getAttribute("uv");
  const [x, y, w, h] = PARTS[part];
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, x + (0.05 + uv.getX(i) * 0.9) * w, 1 - (y + (0.05 + (1 - uv.getY(i)) * 0.9) * h));
  g.deleteAttribute("normal");
  return g;
}
/** The side of the boat, from rim to rim under it. `less`: how much smaller, for the inside. */
const hull = (part: Part, less: number, up: number) =>
  sheet(part, 22, 12, (a, b) => {
    const t = (a * 2 - 1) * (1 - less * 0.5);
    const round = (b - 0.5) * Math.PI;
    const half = side(t) * (1 - less);
    const low = DEEP * (1 - 0.55 * Math.max(0, t) ** 3);
    const y = edge(t) - (edge(t) + low) * Math.cos(round) ** 0.7 + up * Math.cos(round);
    return [Math.sin(round) * half, y, (-t * LONG) / 2];
  });
const rim = (s: 1 | -1) =>
  sheet("rim", 22, 1, (a, b) => {
    const t = a * 2 - 1;
    const half = side(t);
    return [s * (half + 0.045 - b * 0.16 * Math.min(1, half * 4)), edge(t) + 0.02, (-t * LONG) / 2];
  });

/** Out to one side of the mast, so that whoever looks from behind sees the sail. */
const turned = (g: T.BufferGeometry) => g.rotateY(0.95).translate(0, 0, MAST);

/** All of a boat is one shape and one painting, so each is drawn in one go. */
export function boats(craft: Craft, many: number): T.Mesh[] {
  const stern = -1;
  const shape = mergeGeometries([
    hull("out", 0, 0),
    hull("in", 0.1, 0.07),
    rim(1),
    rim(-1),
    // The flat end, where one sits.
    sheet("out", 1, 4, (a, b) => {
      const x = (b * 2 - 1) * side(stern);
      return [x, a ? edge(stern) + 0.03 : -DEEP * 0.5 * (1 - (b * 2 - 1) ** 2), LONG / 2 + 0.01];
    }),
    plank(side(-0.62) * 2, 0.06, 0.34, [0, edge(-0.62) - 0.1, 0.62 * 1.5]),
    plank(side(0) * 2 - 0.06, 0.06, 0.3, [0, edge(0) - 0.08, 0.08]),
    plank(side(0.5) * 2 - 0.06, 0.06, 0.24, [0, edge(0.5) - 0.1, -0.74]),
    // The oars rest on the rim.
    ...([1, -1] as const).flatMap((s) => [
      bar("wood", [s * 0.34, 0.36, 0.95], [s * 1.02, 0.4, -0.35], 0.032),
      plank(0.14, 0.03, 0.42, [0, 0, 0])
        .rotateY(s * -0.48)
        .translate(s * 1.1, 0.41, -0.52),
    ]),
    bar("wood", [0, -0.1, MAST], [0, 2, MAST], 0.042),
    turned(bar("wood", [0, 0.72, -0.02], [0, 0.66, 1.16], 0.03)),
    // The sail is full of wind.
    turned(
      sheet("sail", 8, 8, (a, b) => {
        const wide = a * (1 - b);
        return [Math.sin(wide * Math.PI) * 0.16, 0.74 - wide * 0.05 + b * 1.18, 0.04 + wide * 1.08];
      }),
    ),
  ] as T.BufferGeometry[]);
  if (!shape) throw new Error("The parts of the boat don't fit together");
  const paint = craft.painted(512, 512, painting);
  const first = craft.mesh(shape, paint);
  return Array.from({ length: many }, (_, i) => (i ? new T.Mesh(first.geometry, paint) : first));
}

function painting(c: CanvasRenderingContext2D, size: number) {
  const into = (part: Part, draw: (w: number, h: number) => void) => {
    const [x, y, w, h] = PARTS[part];
    c.save();
    c.translate(x * size, y * size);
    c.beginPath();
    c.rect(0, 0, w * size, h * size);
    c.clip();
    draw(w * size, h * size);
    c.restore();
  };
  const line = (x: number, y: number, a: number, b: number, thick: number, color: string = INK) => {
    c.strokeStyle = color;
    c.lineWidth = thick;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  };
  const boards = (w: number, h: number, colors: readonly string[], ink: number) =>
    colors.forEach((color, i) => {
      const y = (i * h) / colors.length;
      c.fillStyle = color;
      c.fillRect(0, y, w, h / colors.length + 1);
      c.globalAlpha = ink;
      line(0, y, w, y, 2);
      c.globalAlpha = 1;
    });
  // Both sides are in it, and the keel is in the middle.
  into("out", (w, h) => {
    boards(
      w,
      h,
      ["#f6ead2", "#c9493c", "#a93a33", "#7f2c30", "#7f2c30", "#a93a33", "#c9493c", "#f6ead2"],
      0.5,
    );
    line(0, 1, w, 1, 7);
    line(0, h - 1, w, h - 1, 7);
  });
  into("in", (w, h) => {
    boards(
      w,
      h,
      ["#c98f55", "#b97f48", "#a8703e", "#8f5c33", "#8f5c33", "#a8703e", "#b97f48", "#c98f55"],
      0.55,
    );
    for (let x = w * 0.12; x < w; x += w * 0.13) line(x, 0, x, h, 7, "rgb(94 58 36 / 0.85)");
  });
  into("rim", (w, h) => {
    c.fillStyle = "#f0c98a";
    c.fillRect(0, 0, w, h);
    line(0, 0, w, 0, 14);
    line(0, h, w, h, 9);
  });
  into("wood", (w, h) => {
    c.fillStyle = "#dba765";
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.4;
    line(0, h * 0.5, w, h * 0.45, 2);
    c.globalAlpha = 1;
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.strokeRect(0, 0, w, h);
  });
  into("sail", (w, h) => {
    c.fillStyle = "#fbf3df";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#e9a23b";
    c.fillRect(0, h * 0.58, w, h * 0.16);
    c.globalAlpha = 0.35;
    for (const k of [0.3, 0.62]) line(w * k, 0, w * k, h, 2);
    c.globalAlpha = 1;
    line(0, 0, 0, h, 8);
    line(0, h, w, h, 10);
  });
}
