import * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, INK, paintFace } from "./craft";
import { GROUNDS } from "./grounds";

/** A floor of tiles that one lights from two sides. It lies west of the bridge of the thirds, and one looks at it from the canal. */
const WIDE = 4.4;
const DEEP = 3.6;
/** How high the tiles are over the street: one walks on them. */
const HIGH = 0.05;
const SIDES = { across: "#2aa3ad", down: "#ff9f43", both: "#8cf07a", dark: "#40495e" } as const;
type Side = keyof typeof SIDES;

export class Mosaic {
  readonly craft: Craft;
  readonly #tiles: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  #rows = 1;
  #columns = 1;
  #was = "";
  readonly #now: T.Color[] = [];
  readonly #to: T.Color[] = [];
  #words: T.Mesh[] = [];
  readonly #wrong;

  constructor(stage: Stage) {
    const craft = new Craft(stage, ...GROUNDS.mosaic);
    this.craft = craft;
    const frame = craft.brick({
      wide: WIDE + 0.5,
      high: HIGH - 0.02,
      deep: DEEP + 0.5,
      color: "#d8d0c4",
      seed: 12,
    });
    craft.add(frame, 0, 0, 0);
    const face = craft.own(new T.CanvasTexture(tile()));
    face.colorSpace = T.SRGBColorSpace;
    this.#tiles = craft.own(
      new T.InstancedMesh(
        craft.own(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
        craft.plain("#ffffff", 1, { map: face }),
        60,
      ),
    );
    for (let i = 0; i < 60; i++) {
      this.#now.push(new T.Color(SIDES.dark));
      this.#to.push(new T.Color(SIDES.dark));
      this.#tiles.setColorAt(i, this.#now[i] as T.Color);
    }
    craft.add(this.#tiles, 0, HIGH, 0);
    this.#wrong = craft.dashes("#ff6a5a", 0.09);
  }
  /** Into so many rows and columns it is cut. */
  cut(rows: number, columns: number) {
    if (rows === this.#rows && columns === this.#columns) return;
    this.#rows = rows;
    this.#columns = columns;
    const m = new T.Matrix4();
    const [w, d] = [WIDE / columns, DEEP / rows];
    for (let i = 0; i < rows * columns; i++) {
      const [x, z] = this.#middle(Math.floor(i / columns), i % columns);
      this.#tiles.setMatrixAt(i, m.makeScale(w - 0.06, 1, d - 0.06).setPosition(x, 0, z));
      (this.#now[i] as T.Color).set(SIDES.dark);
    }
    // So that it isn't drawn behind the player.
    this.#tiles.boundingSphere = null;
    this.#tiles.count = rows * columns;
    this.#tiles.instanceMatrix.needsUpdate = true;
  }
  /** Rows are counted from the far side, and columns from the left. */
  #middle(r: number, c: number): [x: number, z: number] {
    return [-WIDE / 2 + ((c + 0.5) * WIDE) / this.#columns, -DEEP / 2 + ((r + 0.5) * DEEP) / this.#rows];
  }
  /** The tile at a point of the street, or null beside them. */
  tileAt(x: number, z: number): { row: number; column: number } | null {
    const [a, b] = this.craft.in(x, z);
    if (Math.abs(a) > WIDE / 2 + 0.1 || Math.abs(b) > DEEP / 2 + 0.1) return null;
    const into = (v: number, size: number, many: number) =>
      Math.min(many - 1, Math.max(0, Math.floor(((v + size / 2) / size) * many)));
    return { row: into(b, DEEP, this.#rows), column: into(a, WIDE, this.#columns) };
  }
  tile(row: number, column: number): [x: number, z: number] {
    return this.craft.spot(...this.#middle(row, column));
  }
  /**
   * So many rows and so many columns are lit, and where they cross it is brighter. `words`: what stands beside the rows and
   * over the columns. `wrong`: a line around what was said and isn't it.
   */
  show(
    rows: number,
    columns: number,
    words: { rows?: string; columns?: string; both?: string },
    wrong: boolean,
  ) {
    const key = JSON.stringify([this.#rows, this.#columns, rows, columns, words, wrong]);
    if (key === this.#was) return;
    this.#was = key;
    for (let i = 0; i < this.#rows * this.#columns; i++) {
      const [r, c] = [Math.floor(i / this.#columns), i % this.#columns];
      const side: Side =
        r < rows && c < columns
          ? "both"
          : r < rows && columns
            ? "down"
            : c < columns && rows
              ? "across"
              : "dark";
      this.#to[i]?.set(SIDES[side]);
    }
    const { craft } = this;
    for (const w of this.#words) craft.group.remove(w);
    this.#words = [];
    const say = (t: string, x: number, z: number, high: number, color: string) => {
      const w = craft.words(t, high, color);
      craft.add(w, x, 0.45, z);
      this.#words.push(w);
    };
    const [w, d] = [(WIDE * columns) / this.#columns, (DEEP * rows) / this.#rows];
    if (words.columns) say(words.columns, -WIDE / 2 + w / 2, -DEEP / 2 - 0.55, 1.05, "#9be9f0");
    if (words.rows) say(words.rows, -WIDE / 2 - 0.45, -DEEP / 2 + d / 2, 1.05, "#ffd0a0");
    if (words.both) say(words.both, -WIDE / 2 + w / 2, -DEEP / 2 + d / 2, 1.5, "#ffffff");
    this.#wrong.show(wrong ? [[-WIDE / 2 + w / 2, -DEEP / 2 + d / 2, w, d, HIGH + 0.03]] : []);
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    const soft = 1 - Math.exp(-dt * 9);
    for (let i = 0; i < this.#tiles.count; i++)
      this.#tiles.setColorAt(i, (this.#now[i] as T.Color).lerp(this.#to[i] as T.Color, soft));
    if (this.#tiles.instanceColor) this.#tiles.instanceColor.needsUpdate = true;
    this.craft.step(dt, cam, on);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 8.9, 8.9], [0, 0, 0.3], 58)
      : this.craft.shot([0, 6.2, 7.5], [0, 0, 0.8], 46);
  }
  dispose() {
    this.craft.dispose();
  }
}
/** One tile: glass over a light, with a worn edge. */
function tile() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  paintFace(c, 128, 128, "#e9eef2", 5, 5);
  const g = c.createRadialGradient(64, 56, 8, 64, 64, 92);
  g.addColorStop(0, "rgb(255 255 255 / 0.55)");
  g.addColorStop(1, "rgb(30 30 60 / 0.32)");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  c.strokeStyle = INK;
  c.lineWidth = 7;
  c.strokeRect(0, 0, 128, 128);
  return canvas;
}
