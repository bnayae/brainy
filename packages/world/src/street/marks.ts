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
import type { Corner, Point } from "./scenery";

// What is drawn on a thing to talk about it: the corner that decides, the corner of a square laid on it, and a sign.
// All of it is part of the street, so whoever stands in front of a thing is never covered by it.

/** How these marks are painted in a look. */
export interface MarkPaint {
  corner: { fill: string; line: string; edge: string };
  /** The corner of a square. `clear` is how much of the thing is seen through it, from 0 to 1. */
  square: { fill: string; line: string; clear: number };
  /** The line around the thing that is talked about. */
  outline: string;
  sign: { back: string; text: string; line: string | null; font: string };
}

/** Metres. The same for every thing, so the mark never tells which one is right. */
const ARC = 0.86;
/** The square reaches past the marked corner, so one sees which of them is wider. */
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
    const size = Math.min(SQUARE[1], Math.max(SQUARE[0], corner.side * 0.62));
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

/** A sign with a word on it. It is always as big on the screen as other text. */
export class Sign {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  #w: number;
  #h: number;

  constructor(text: string, { sign }: MarkPaint) {
    const canvas = document.createElement("canvas");
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    const font = `500 ${TEXT * 3}px ${sign.font}`;
    c.font = font;
    this.#w = Math.ceil(c.measureText(text).width / 3) + 18;
    this.#h = TEXT + 9;
    canvas.width = this.#w * 3;
    canvas.height = this.#h * 3;
    c.scale(3, 3);
    c.fillStyle = sign.back;
    c.beginPath();
    c.roundRect(1, 1, this.#w - 2, this.#h - 2, 6);
    c.fill();
    if (sign.line) {
      c.strokeStyle = sign.line;
      c.lineWidth = 2;
      c.stroke();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.font = font;
    c.direction = "rtl";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = sign.text;
    c.fillText(text, canvas.width / 2, canvas.height / 2 + 3);
    const map = new Texture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.minFilter = LinearFilter;
    map.generateMipmaps = false;
    map.needsUpdate = true;
    this.mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true }));
    this.mesh.renderOrder = OVER + 2;
  }
  /** Hangs right under a point of the street. `pixels` is how many of them a metre has there. */
  hang(x: number, top: number, z: number, pixels: number) {
    const h = this.#h / pixels;
    this.mesh.scale.set(this.#w / pixels, h, 1);
    this.mesh.position.set(x, top - h / 2 - 4 / pixels, z);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}
