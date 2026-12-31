import { LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Texture } from "three";
import { lettering, type MarkPaint } from "../street/marks";
import type { Pad } from "./ground";

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** A small picture in the world, drawn again whenever what it says changes. */
export class Board {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  #canvas = document.createElement("canvas");
  #map: Texture;

  constructor(w: number, h: number, order: number) {
    this.#canvas.width = w;
    this.#canvas.height = h;
    this.#map = new Texture(this.#canvas);
    this.#map.colorSpace = SRGBColorSpace;
    this.#map.anisotropy = 4;
    if (order > 5) this.#map.minFilter = LinearFilter;
    this.mesh = new Mesh(
      new PlaneGeometry(w / h, 1),
      new MeshBasicMaterial({ map: this.#map, transparent: true, depthWrite: false }),
    );
    this.mesh.renderOrder = order;
  }
  draw(paint: Draw) {
    const c = this.#canvas.getContext("2d") as CanvasRenderingContext2D;
    const { width, height } = this.#canvas;
    c.clearRect(0, 0, width, height);
    c.save();
    paint(c, width, height);
    c.restore();
    this.#map.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.#map.dispose();
  }
}

/** The length of a side: big, and the same in every look. */
export const lengthOf =
  (text: string, { sign }: MarkPaint): Draw =>
  (c, w, h) =>
    lettering(c, text, [w / 2, h / 2, w, h], h * 0.76, sign);

/** What a circle on the ground is for, painted in its middle. */
export const padDrawing =
  (pad: Pad, line: string, light: string): Draw =>
  (c, w) => {
    const u = w / 100;
    c.scale(u, u);
    c.strokeStyle = line;
    c.fillStyle = light;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = 6;
    if (pad === "aim") {
      // A dial with a hand, and an arrow to the floor.
      c.beginPath();
      c.arc(50, 60, 22, 0, 7);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(50, 60);
      c.lineTo(59, 51);
      c.moveTo(50, 30);
      c.lineTo(50, 10);
      c.moveTo(39, 20);
      c.lineTo(50, 9);
      c.lineTo(61, 20);
      c.stroke();
    }
    if (pad === "line") {
      // A row of tiles with a line of light through it.
      for (const x of [12, 38, 64]) {
        c.beginPath();
        c.roundRect(x, 38, 22, 24, 3);
        c.fill();
        c.stroke();
      }
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(20, 80);
      c.lineTo(80, 80);
      c.moveTo(70, 71);
      c.lineTo(80, 80);
      c.lineTo(70, 89);
      c.stroke();
    }
    if (pad === "split") {
      c.beginPath();
      c.rect(12, 26, 76, 48);
      c.fill();
      c.stroke();
      c.setLineDash([7, 9]);
      c.beginPath();
      c.moveTo(62, 28);
      c.lineTo(62, 73);
      c.stroke();
    }
    const shape = (dots: [number, number][], light_ = false) => {
      c.beginPath();
      for (const [x, y] of dots) c.lineTo(x, y);
      c.closePath();
      if (light_) c.fill();
      c.stroke();
    };
    /** The head of an arrow that comes to this point, in this direction. */
    const head = (x: number, y: number, a: number) => {
      c.beginPath();
      for (const by of [-2.5, 0, 2.5])
        c.lineTo(x + (by ? Math.cos(a + by) * 14 : 0), y + (by ? Math.sin(a + by) * 14 : 0));
      c.stroke();
    };
    if (pad === "twin") {
      // A triangle and its twin that stands on its head, and an arrow that turns.
      shape(
        [
          [12, 78],
          [60, 78],
          [12, 40],
        ],
        true,
      );
      c.setLineDash([7, 9]);
      shape([
        [74, 70],
        [74, 32],
        [26, 32],
      ]);
      c.setLineDash([]);
      c.beginPath();
      c.arc(56, 44, 34, -1.9, -0.35);
      c.stroke();
      head(88, 32, 1.35);
    }
    if (pad === "shift") {
      // A parallelogram: the triangle at its end goes to the other end.
      shape(
        [
          [30, 74],
          [66, 74],
          [88, 40],
          [30, 40],
        ],
        true,
      );
      c.setLineDash([7, 9]);
      shape([
        [8, 74],
        [30, 74],
        [30, 40],
      ]);
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(22, 20);
      c.lineTo(80, 20);
      c.stroke();
      head(80, 20, 0);
    }
  };

/** A wooden post with an arrow to the left, the name of the place there, and a sunflower that grows beside it. */
export const postOf =
  (text: string, inked: boolean, font: string): Draw =>
  (c, w, h) => {
    const ink = inked ? "#111111" : "#2a180c";
    const paint = (color: string) => (inked ? "#ffffff" : color);
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = ink;
    c.lineWidth = 5;
    const shape = (color: string, points: [number, number][]) => {
      c.beginPath();
      points.forEach(([x, y], i) => {
        if (i) c.lineTo(x * w, y * h);
        else c.moveTo(x * w, y * h);
      });
      c.closePath();
      c.fillStyle = paint(color);
      c.fill();
      c.stroke();
    };
    shape("#7d5127", [
      [0.49, 0.2],
      [0.59, 0.19],
      [0.6, 0.985],
      [0.48, 0.985],
    ]);
    // The sunflower: a stem, two leaves and the head.
    c.lineWidth = 9;
    c.strokeStyle = inked ? ink : "#3f8a2c";
    c.beginPath();
    c.moveTo(w * 0.72, h * 0.98);
    c.quadraticCurveTo(w * 0.84, h * 0.8, w * 0.79, h * 0.62);
    c.stroke();
    c.strokeStyle = ink;
    c.lineWidth = 4;
    for (const [x, y, turn] of [
      [0.87, 0.82, -0.5],
      [0.7, 0.86, 3.5],
    ] as const) {
      c.beginPath();
      c.ellipse(w * x, h * y, w * 0.09, h * 0.036, turn, 0, Math.PI * 2);
      c.fillStyle = paint("#57a83a");
      c.fill();
      c.stroke();
    }
    shape("#b57b3f", [
      [0.02, 0.32],
      [0.2, 0.13],
      [0.95, 0.15],
      [0.93, 0.49],
      [0.21, 0.51],
    ]);
    const [x, y, r] = [w * 0.79, h * 0.61, w * 0.1];
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25, r * 0.62, r * 0.3, a, 0, Math.PI * 2);
      c.fillStyle = paint("#ffc51f");
      c.fill();
      c.lineWidth = 2.5;
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y, r * 0.86, 0, Math.PI * 2);
    c.fillStyle = inked ? "#111111" : "#5a3214";
    c.fill();
    c.font = `700 ${h * 0.2}px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = 9;
    c.strokeStyle = inked ? "#ffffff" : "#3a2210";
    c.strokeText(text, w * 0.56, h * 0.335);
    c.fillStyle = inked ? "#111111" : "#fffaf0";
    c.fillText(text, w * 0.56, h * 0.335);
  };
