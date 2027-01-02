import * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, type Dashes, INK, paintFace, type Round } from "./craft";
import { GROUNDS } from "./grounds";

/** A floor of tiles that one lights from two sides. It lies west of the bridge of the thirds, and one looks at it from the canal. */
const WIDE = 4.4;
const DEEP = 3.6;
/** How high the tiles are over the street: one walks on them. */
const HIGH = 0.05;
const SIDES = { across: "#2aa3ad", down: "#ff9f43", both: "#8cf07a", dark: "#40495e" } as const;
type Side = keyof typeof SIDES;
/** With a hundred of them each is a light: on or off. */
const HUNDRED = { on: "#3be3ea", off: "#33405c", glad: "#f2ffff" } as const;
/** The most tiles that it is cut into: ten rows of ten. */
const MOST = 100;
/** So long the lights are glad once it is solved, in seconds, and how they are: each time in another way. */
const GLAD = 1.7;
const WAYS: readonly ((x: number, z: number, i: number) => number)[] = [
  // From one side to the other, out of the middle, and here and there.
  (x) => x,
  (x, z) => Math.hypot(x - 0.5, z - 0.5) * 1.35,
  (_x, _z, i) => ((i * 37) % 101) / 101,
];
/** What a hundred lights show. */
export interface Hundred {
  /** So many are lit: whole columns from the left, and then from the far side. */
  lit: number;
  /** What is written over the floor or beside it. `at`: over which column, from 0 to 10. `row`: beside it, at which row. */
  says?: readonly { text: string; at: number; row?: number; color?: string }[];
  /** Broken lines around as many lights as another number would be. */
  around?: readonly { lights: number; from?: number; wrong?: boolean; color?: string }[];
}

const shine = new T.Color();
const white = new T.Color(HUNDRED.glad);
const OFF = new T.Color(HUNDRED.off).getHex();

export class Mosaic {
  readonly craft: Craft;
  readonly #tiles: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  #rows = 1;
  #columns = 1;
  #was = "";
  readonly #now: T.Color[] = [];
  readonly #to: T.Color[] = [];
  #words: T.Mesh[] = [];
  readonly #wrong: Dashes;
  readonly #other: Dashes;
  /** What is written over a hundred lights. It changes with every step that one takes on them. */
  readonly #says: { mesh: T.Mesh; say(text: string, color?: string): void }[] = [];
  readonly #calm: boolean;
  #glad = GLAD;
  #way = 0;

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
        MOST,
      ),
    );
    for (let i = 0; i < MOST; i++) {
      this.#now.push(new T.Color(SIDES.dark));
      this.#to.push(new T.Color(SIDES.dark));
      this.#tiles.setColorAt(i, this.#now[i] as T.Color);
    }
    craft.add(this.#tiles, 0, HIGH, 0);
    this.#wrong = craft.dashes("#ff6a5a", 0.09);
    this.#other = craft.dashes("#fff3d6", 0.06);
    this.#calm = stage.calm;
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
  /** The tile at a point of the street, or null beside them. `near`: so far before them is still the last one of its column. */
  tileAt(x: number, z: number, near = 0.1): { row: number; column: number } | null {
    const [a, b] = this.craft.in(x, z);
    if (Math.abs(a) > WIDE / 2 + 0.1 || b < -DEEP / 2 - 0.1 || b > DEEP / 2 + near) return null;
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
    this.#clear();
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
  /** Nothing is written there any more. */
  #clear() {
    for (const w of this.#words) this.craft.group.remove(w);
    this.#words = [];
    for (const { say } of this.#says) say("");
    this.#other.around([]);
    this.#wrong.around([]);
  }
  /** It is cut into ten columns of ten, and each of them is a light. */
  hundred(look: Hundred) {
    const key = JSON.stringify(look);
    if (key === this.#was) return;
    this.#was = key;
    this.cut(10, 10);
    for (let i = 0; i < MOST; i++)
      this.#to[i]?.set((i % 10) * 10 + Math.floor(i / 10) < look.lit ? HUNDRED.on : HUNDRED.off);
    this.#clear();
    look.says?.forEach(({ text, at, row, color }, i) => {
      this.#says[i] ??= this.craft.label(5, 1);
      const { mesh, say } = this.#says[i];
      say(text, color);
      if (mesh.parent !== this.craft.group) this.craft.add(mesh);
      mesh.scale.setScalar(row === undefined ? 1 : 0.8);
      const x = -WIDE / 2 + (at * WIDE) / 10;
      mesh.position.set(x, 0.5, row === undefined ? -DEEP / 2 - 0.55 : -DEEP / 2 + (row * DEEP) / 10);
    });
    const round = ({ lights, from = 0 }: { lights: number; from?: number }): Round => {
      const [c, r] = [Math.floor(lights / 10), lights % 10];
      // The last column may be only a part of one.
      const way = r
        ? [
            [0, 0],
            [c + 1, 0],
            [c + 1, r],
            ...(c
              ? [
                  [c, r],
                  [c, 10],
                ]
              : []),
            [0, c ? 10 : r],
          ]
        : [
            [0, 0],
            [c, 0],
            [c, 10],
            [0, 10],
          ];
      return {
        y: HIGH + 0.04,
        at: way.map(
          ([a = 0, b = 0]) => [-WIDE / 2 + ((from + a) * WIDE) / 10, -DEEP / 2 + (b * DEEP) / 10] as const,
        ),
      };
    };
    this.#wrong.around(look.around?.filter((a) => a.wrong).map(round) ?? []);
    const others = look.around?.filter((a) => !a.wrong) ?? [];
    this.#other.around(others.map(round), others[0]?.color ?? "#fff3d6");
  }
  /** What is lit shines once, in another way each time. */
  glad() {
    if (this.#calm) return;
    this.#glad = 0;
    this.#way = (this.#way + 1) % WAYS.length;
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    const soft = 1 - Math.exp(-dt * 9);
    this.#glad += dt;
    const way = this.#glad < GLAD ? WAYS[this.#way] : null;
    for (let i = 0; i < this.#tiles.count; i++) {
      const now = (this.#now[i] as T.Color).lerp(this.#to[i] as T.Color, soft);
      if (!way || this.#to[i]?.getHex() === OFF) {
        this.#tiles.setColorAt(i, now);
        continue;
      }
      const [x, z] = [
        ((i % this.#columns) + 0.5) / this.#columns,
        (Math.floor(i / this.#columns) + 0.5) / this.#rows,
      ];
      const far = Math.abs((this.#glad / GLAD) * 1.5 - 0.25 - way(x, z, i));
      this.#tiles.setColorAt(i, shine.copy(now).lerp(white, Math.max(0, 1 - far * 4)));
    }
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
