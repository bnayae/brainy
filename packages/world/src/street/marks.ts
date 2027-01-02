import { dir } from "@brainy/language";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
} from "three";
import { grow } from "./looks/parts";
import { ARC, type Corner, type Point } from "./scenery";

// What is drawn on a thing to talk about it: the corner that decides, the corner of a square laid on it, and a sign.
// All of it is part of the street, so whoever stands in front of a thing is never covered by it.

/** How these marks are painted in a look. */
export interface MarkPaint {
  corner: { fill: string; line: string; edge: string };
  /** The corner of a square. `clear` is how much of the thing is seen through it, from 0 to 1. */
  square: { fill: string; line: string; clear: number };
  /** The line around the thing that is talked about. */
  outline: string;
  /** Words: the shade behind them as #rrggbb, and the letters. */
  sign: { back: string; text: string; font: string };
}

/** Metres. The square reaches past the marked corner, so one sees which of them is wider. */
const SQUARE = [1.3, 1.8] as const;
/** Pixels of the page: the smallest size of a text. */
const TEXT = 16;

/** After the light of an answer, which is drawn at 20: it never hides what is said about the thing. */
const OVER = 22;

const flat = (points: readonly Point[], z: number, color: string, opacity = 1, order = OVER) => {
  const shape = new Shape();
  points.forEach(([x, y], i) => {
    if (i) shape.lineTo(x, y);
    else shape.moveTo(x, y);
  });
  const m = new Mesh(
    new ShapeGeometry(shape),
    new MeshBasicMaterial({
      color: new Color(color),
      side: DoubleSide,
      transparent: true,
      opacity,
      depthWrite: opacity === 1,
    }),
  );
  m.position.z = z;
  m.renderOrder = order;
  return m;
};
/** A line of the same width all around a shape, on its outer side. */
function ring(points: readonly Point[], from: number, to: number, z: number, color: string) {
  const inner = grow(points, from);
  const outer = grow(points, to);
  const xyz: number[] = [];
  inner.forEach((a, i) => {
    const j = (i + 1) % inner.length;
    const [b, c, d] = [inner[j], outer[j], outer[i]] as [Point, Point, Point];
    for (const [x, y] of [a, b, c, a, c, d]) xyz.push(x, y, z);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
  const m = new Mesh(
    g,
    new MeshBasicMaterial({ color: new Color(color), side: DoubleSide, transparent: true }),
  );
  m.renderOrder = OVER + 1;
  return m;
}
const wedge = ({ at, from, sweep }: Corner, r: number): Point[] => [
  at,
  ...Array.from({ length: 19 }, (_, i): Point => {
    const a = from + (sweep * i) / 18;
    return [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r];
  }),
];

/** The marked corner of a thing. `front` is how far its face stands out. */
export function cornerMark(corner: Corner, front: number, { corner: c }: MarkPaint): Group {
  const p = wedge(corner, ARC);
  return new Group().add(
    flat(grow(p, 0.13), front + 0.004, c.edge),
    flat(grow(p, 0.075), front + 0.008, c.line),
    flat(p, front + 0.012, c.fill),
  );
}

/** The corner of a square flies in and lands on the marked corner, one side of it exactly along a side of the thing. */
export class Proof {
  readonly group = new Group();
  #square = new Group();
  #to: { x: number; y: number; turn: number };
  #from: { x: number; y: number };
  #at: number;

  constructor(points: readonly Point[], corner: Corner, front: number, paint: MarkPaint, calm: boolean) {
    const wide = Math.min(SQUARE[1], Math.max(SQUARE[0], corner.side * 0.62));
    // Its tip stays over the lower edge of the thing, so it never lies on the word that hangs there.
    const [sin, cos, up] = [Math.sin(corner.from), Math.cos(corner.from), Math.sign(corner.sweep)];
    const down = -Math.min(0, sin, cos * up, sin + cos * up) * wide;
    const room = corner.at[1] - Math.min(...points.map((p) => p[1]));
    const size = down > room ? wide * Math.max(0.7, room / down) : wide;
    const side = corner.sweep > 0 ? size : -size;
    const box: Point[] = [
      [0, 0],
      [size, 0],
      [size, side],
      [0, side],
    ];
    const { fill, line, clear } = paint.square;
    const small = side * 0.24;
    this.#square.add(
      flat(box, front + 0.03, fill, 1 - clear, OVER + 2),
      ring(box, -0.07, 0, front + 0.035, line),
      // The little square in the corner, as it is drawn in a book.
      flat(
        [
          [Math.abs(small) - 0.05, 0],
          [Math.abs(small), 0],
          [Math.abs(small), small],
          [0, small],
          [0, small - Math.sign(small) * 0.05],
          [Math.abs(small) - 0.05, small - Math.sign(small) * 0.05],
        ],
        front + 0.036,
        line,
        1,
        OVER + 3,
      ),
    );
    this.group.add(ring(points, 0, 0.09, front + 0.02, paint.outline), this.#square);
    this.#to = { x: corner.at[0], y: corner.at[1], turn: corner.from };
    this.#from = { x: 0, y: Math.max(...points.map((p) => p[1])) + 2.4 };
    this.#at = calm ? 1 : 0;
    this.step(0);
  }
  get started() {
    return this.#at > 0;
  }
  step(dt: number) {
    this.#at = Math.min(1, this.#at + dt / 0.8);
    const k = 1 - (1 - this.#at) ** 3;
    const { x, y, turn } = this.#to;
    this.#square.position.set(
      this.#from.x + (x - this.#from.x) * k,
      this.#from.y + (y - this.#from.y) * k,
      0,
    );
    this.#square.rotation.z = turn + (1 - k) * 1.4;
  }
}

/**
 * Words and numbers in the world, like everything that lies over it: no box and no frame, only a soft shade behind them
 * and a dark edge around each letter, so they are read over lights and over any ground.
 */
export function lettering(
  c: CanvasRenderingContext2D,
  text: string,
  [x, y, w, h]: [x: number, y: number, w: number, h: number],
  size: number,
  { back, text: ink, font }: MarkPaint["sign"],
  weight = 700,
  /** How strong the shade behind them is: less where many of them stand close together, such as on a map. */
  shade = 1,
) {
  c.save();
  c.translate(x, y);
  c.save();
  c.scale(w / h, 1);
  const soft = c.createRadialGradient(0, 0, 0, 0, 0, h / 2);
  soft.addColorStop(0, `${back}b8`);
  soft.addColorStop(0.55, `${back}80`);
  soft.addColorStop(1, `${back}00`);
  c.globalAlpha = shade;
  c.fillStyle = soft;
  c.fillRect(-h / 2, -h / 2, h, h);
  c.restore();
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.lineWidth = size * 0.16;
  c.strokeStyle = `${back}d9`;
  c.strokeText(text, 0, size * 0.06);
  c.fillStyle = ink;
  c.fillText(text, 0, size * 0.06);
  c.restore();
}

/** A sign with a word on it. It is always as big on the screen as other text. */
export class Sign {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  #w: number;
  #h: number;

  constructor(text: string, { sign }: MarkPaint) {
    const canvas = document.createElement("canvas");
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    c.font = `600 ${TEXT * 3}px ${sign.font}`;
    this.#w = Math.ceil(c.measureText(text).width / 3) + 18;
    this.#h = TEXT + 9;
    canvas.width = this.#w * 3;
    canvas.height = this.#h * 3;
    c.direction = dir;
    lettering(
      c,
      text,
      [canvas.width / 2, canvas.height / 2, canvas.width, canvas.height],
      TEXT * 3,
      sign,
      600,
    );
    const map = new Texture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.minFilter = LinearFilter;
    map.generateMipmaps = false;
    map.needsUpdate = true;
    this.mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true }));
    // Also over the corner of a square that is laid on the thing above it.
    this.mesh.renderOrder = OVER + 4;
  }
  /** Hangs right under a point of the street. `pixels` is how many of them a metre has there. */
  hang(x: number, top: number, z: number, pixels: number) {
    const h = this.#h / pixels;
    this.mesh.scale.set(this.#w / pixels, h, 1);
    this.mesh.position.set(x, top - h / 2, z);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}
