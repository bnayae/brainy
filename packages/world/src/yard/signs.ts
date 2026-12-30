import { LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Texture } from "three";
import type { MarkPaint } from "../street/marks";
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

/** The length of a side: big, dark on light or light on dark, the same in every look. */
export const lengthOf =
  (text: string, { sign }: MarkPaint): Draw =>
  (c, w, h) => {
    c.fillStyle = sign.back;
    c.strokeStyle = sign.line ?? "rgb(255 255 255 / 0.55)";
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(6, 6, w - 12, h - 12, 22);
    c.fill();
    c.stroke();
    c.font = `700 ${h * 0.68}px ${sign.font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = sign.text;
    c.fillText(text, w / 2, h / 2 + h * 0.05);
  };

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
      c.moveTo(18, 14);
      c.lineTo(46, 14);
      c.lineTo(46, 46);
      c.lineTo(84, 46);
      c.lineTo(84, 84);
      c.lineTo(18, 84);
      c.closePath();
      c.fill();
      c.stroke();
      c.setLineDash([7, 9]);
      c.beginPath();
      c.moveTo(20, 46);
      c.lineTo(46, 46);
      c.stroke();
    }
  };

export interface DialPaint {
  inked: boolean;
  light: string;
  font: string;
}
/**
 * The dial over the wrist: tens around the outside, ones inside them, and the number in the middle. The arrows show
 * what the stick does.
 */
export const dialOf =
  (amount: number, { inked, light, font }: DialPaint): Draw =>
  (c, w) => {
    const u = w / 200;
    c.scale(u, u);
    c.translate(100, 100);
    const [ink, back, on, off] = inked
      ? ["#111111", "#ffffff", "#111111", "#d5d5d5"]
      : ["#ffffff", "rgb(14 10 30 / 0.93)", light, "rgb(255 255 255 / 0.16)"];
    c.fillStyle = back;
    c.beginPath();
    c.arc(0, 0, 76, 0, 7);
    c.fill();
    c.lineWidth = inked ? 4 : 2.5;
    c.strokeStyle = inked ? ink : "rgb(255 255 255 / 0.85)";
    c.stroke();
    const arcs = (r: number, wide: number, n: number) => {
      c.lineWidth = wide;
      for (let i = 0; i < 9; i++) {
        const from = -Math.PI / 2 + (i * 2 * Math.PI) / 9 + 0.05;
        c.beginPath();
        c.arc(0, 0, r, from, from + (2 * Math.PI) / 9 - 0.1);
        c.strokeStyle = i < n ? on : off;
        c.stroke();
        if (i >= n || inked) continue;
        c.strokeStyle = "rgb(255 255 255 / 0.55)";
        c.lineWidth = wide * 0.28;
        c.stroke();
        c.lineWidth = wide;
      }
    };
    arcs(66, 11, Math.floor(amount / 10));
    arcs(52, 6, amount % 10);
    c.fillStyle = ink;
    c.font = `700 58px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(`${amount}`, 0, 4);
    // Up and down is ten, right and left is one.
    const arrow = (turn: number, big: boolean) => {
      c.save();
      c.rotate(turn);
      c.beginPath();
      c.moveTo(-(big ? 13 : 9), -82);
      c.lineTo(0, big ? -97 : -93);
      c.lineTo(big ? 13 : 9, -82);
      c.closePath();
      c.fillStyle = inked ? ink : "#ffe11f";
      c.fill();
      c.strokeStyle = inked ? "#ffffff" : "rgb(14 10 30 / 0.9)";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    };
    arrow(0, true);
    arrow(Math.PI, true);
    arrow(Math.PI / 2, false);
    arrow(-Math.PI / 2, false);
  };
