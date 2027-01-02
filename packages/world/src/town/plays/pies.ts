import * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, INK } from "./craft";
import { GROUNDS } from "./grounds";

/** Before the stall: a long table with plates, and the slices that wait on it. */
const R = 0.86;
const HIGH = 0.8;
export const plateAt = (i: number, many: number) => (i - (many - 1) / 2) * 1.95;
const PLATES = 3;
/** Three plates of six, and those that wait. */
const MOST = 24;
/** So many wait in one row. */
const ROW = 8;

/** Plates, each of them one whole, and slices that go onto them. */
export class Pies {
  readonly craft: Craft;
  readonly #plates: T.Mesh[];
  readonly #gaps: T.LineSegments[];
  /** Where each slice is. All of them are drawn at once, by `#all`. */
  #slices: { mesh: T.Object3D; at: string }[] = [];
  #all: T.InstancedMesh | null = null;
  #of = 0;
  #many = 0;
  #was = "";

  constructor(stage: Stage) {
    const craft = new Craft(stage, ...GROUNDS.pies);
    this.craft = craft;
    craft.add(craft.brick({ wide: 6.3, high: HIGH, deep: 3.3, color: "#b98a5c", seed: 4 }), 0, 0, -0.5);
    craft.solid(0, -0.5, 6.3, 3.3);
    const plates = craft.painted(256, 256, china);
    this.#plates = Array.from({ length: PLATES }, () => {
      const plate = craft.mesh(dish(), plates);
      return craft.add(plate, 0, HIGH, 0.25);
    });
    const white = craft.own(new T.LineBasicMaterial({ color: "#2b7d83", transparent: true, opacity: 0.75 }));
    this.#gaps = Array.from({ length: PLATES }, () =>
      craft.add(new T.LineSegments(new T.BufferGeometry(), white), 0, HIGH + 0.075, 0.25),
    );
  }
  #cut(of: number) {
    if (of === this.#of) return;
    this.#of = of;
    const { craft } = this;
    for (const { mesh } of this.#slices) craft.group.remove(mesh);
    this.#slices = [];
    const g = slice(of);
    const paint = craft.painted(512, 512, crust(of));
    if (this.#all) craft.group.remove(this.#all);
    this.#all = craft.many(g, paint, MOST);
    // All the slices are somewhere over the table, and nobody draws them who doesn't look there.
    this.#all.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 4.6);
    this.#all.frustumCulled = true;
    const lines: number[] = [];
    for (let i = 0; i < of; i++) {
      const a = (i / of) * 2 * Math.PI;
      lines.push(0, 0, 0, Math.sin(a) * R, 0, -Math.cos(a) * R);
    }
    for (const gap of this.#gaps) {
      gap.geometry.dispose();
      gap.geometry = new T.BufferGeometry();
      gap.geometry.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
    }
  }
  /** Something else is on the table now: what belongs to this is there only while it is asked for. */
  away(gone: boolean) {
    const { craft } = this;
    if (gone) this.#was = "";
    for (const o of [...this.#plates, ...this.#gaps]) o.visible &&= !gone;
    if (this.#all) this.#all.visible = !gone;
    craft.group.updateMatrix();
  }
  /** `on`: how many slices lie on each plate. `wait`: how many wait behind them. `plates`: how many plates there are. */
  show(of: number, on: readonly number[], wait: number, plates: number) {
    const key = JSON.stringify([of, on, wait, plates]);
    if (key === this.#was) return;
    this.#was = key;
    const { craft } = this;
    this.#cut(of);
    if (plates !== this.#many) {
      this.#many = plates;
      for (const { mesh } of this.#slices) craft.group.remove(mesh);
      this.#slices = [];
    }
    for (let i = 0; i < PLATES; i++)
      for (const o of [this.#plates[i], this.#gaps[i]]) {
        if (!o) continue;
        o.visible = i < plates;
        o.position.x = plateAt(i, plates);
      }
    // Each slice has a place, and keeps it as long as that place is asked for.
    const want: string[] = [];
    on.forEach((n, p) => {
      for (let i = 0; i < n; i++) want.push(`p${p}-${i}`);
    });
    for (let i = 0; i < wait; i++) want.push(`w-${i}`);
    const stays = this.#slices.filter((s) => want.includes(s.at));
    const free = this.#slices.filter((s) => !want.includes(s.at)).reverse();
    const open = want.filter((w) => !stays.some((s) => s.at === w));
    for (const at of open) {
      const old = free.shift();
      const mesh = old?.mesh ?? new T.Object3D();
      if (!old) craft.group.add(mesh);
      const [x, y, z, turn] = this.#place(at, of);
      mesh.rotation.y = turn;
      craft.send(mesh, [x, y, z], old ? { long: 0.5, high: 0.8 } : { from: [x, y, z], born: 0, long: 0.3 });
      stays.push({ mesh, at });
    }
    for (const { mesh } of free) craft.group.remove(mesh);
    this.#slices = stays;
  }
  #place(at: string, of: number): [x: number, y: number, z: number, turn: number] {
    const [where = "", i = "0"] = at.split("-");
    const n = Number(i);
    if (where !== "w") {
      const turn = -(n / of) * 2 * Math.PI;
      const a = ((n + 0.5) / of) * 2 * Math.PI;
      const x = plateAt(Number(where.slice(1)), this.#many);
      return [x + Math.sin(a) * 0.07, HIGH + 0.07, 0.25 - Math.cos(a) * 0.07, turn];
    }
    // They wait in a row at the back, two high when there are many.
    return [-2.75 + (n % ROW) * 0.72, HIGH + 0.02 + Math.floor(n / ROW) * 0.3, -1.25, 0.35];
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    this.craft.step(dt, cam, on);
    const all = this.#all;
    if (!all) return;
    all.count = 0;
    for (const { mesh } of this.#slices) {
      if (!mesh.visible) continue;
      mesh.updateMatrix();
      all.setMatrixAt(all.count++, mesh.matrix);
    }
    all.instanceMatrix.needsUpdate = true;
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 8.6, 10.2], [0, 0.4, 1.5], 60)
      : this.craft.shot([0, 5.2, 8.4], [0, 0.4, 1], 48);
  }
  dispose() {
    for (const g of this.#gaps) g.geometry.dispose();
    this.craft.dispose();
  }
}
/** How much of the painting its corner takes, which no slice reaches: it has the colour of the sides. */
const EDGE = 0.12;
/** A plate, and its painting. */
export const dish = () => new T.CylinderGeometry(R * 1.14, R * 1.05, 0.06, 40).translate(0, 0.03, 0);
export function china(c: CanvasRenderingContext2D, w: number) {
  c.fillStyle = "#f4efe2";
  c.fillRect(0, 0, w, w);
  c.strokeStyle = "#2b7d83";
  c.lineWidth = 8;
  c.beginPath();
  c.arc(w / 2, w / 2, w * 0.45, 0, 7);
  c.stroke();
}
/** One of so many slices of a pie, or all of it. It begins at the far side and goes on as a clock does. */
export function slice(of: number) {
  const s = new T.Shape();
  const many = Math.max(4, Math.round(48 / of));
  const point = (i: number): [number, number] => {
    const a = (i / many) * ((2 * Math.PI) / of);
    return [Math.sin(a) * R, Math.cos(a) * R];
  };
  if (of > 1) s.moveTo(0, 0);
  else s.moveTo(...point(0));
  for (let i = of > 1 ? 0 : 1; i <= many; i++) s.lineTo(...point(i));
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const [at, uv] = [g.getAttribute("position"), g.getAttribute("uv")];
  // What is above and under comes first, and then the sides, which are all of one colour: that of a corner.
  const sides = g.groups[1]?.start ?? at.count;
  for (let i = 0; i < at.count; i++)
    if (i < sides) uv.setXY(i, at.getX(i) / (2 * R) + 0.5, -at.getZ(i) / (2 * R) + 0.5);
    else uv.setXY(i, EDGE / 2, 1 - EDGE / 2);
  g.clearGroups();
  return g;
}
/** What is in a pie. */
export const FILLINGS = { red: "#c9382f", blue: "#6a4bb0" } as const;
export const crust =
  (of: number, filling: string = FILLINGS.red) =>
  (c: CanvasRenderingContext2D, w: number) => {
    c.fillStyle = "#d9964a";
    c.fillRect(0, 0, w, w);
    for (const color of ["#c47f38", "rgb(51 32 46 / 0.28)"]) {
      c.fillStyle = color;
      c.fillRect(0, 0, w * EDGE, w * EDGE);
    }
    c.fillStyle = filling;
    c.beginPath();
    c.arc(w / 2, w / 2, w * 0.4, 0, 7);
    c.fill();
    c.strokeStyle = "#f0bd72";
    c.lineWidth = w * 0.05;
    for (let i = -3; i <= 3; i++) {
      const at = w * (0.5 + i * 0.13);
      c.beginPath();
      c.moveTo(at, 0);
      c.lineTo(at, w);
      c.moveTo(0, at);
      c.lineTo(w, at);
      c.stroke();
    }
    c.strokeStyle = INK;
    c.lineWidth = w * 0.014;
    for (const r of [0.49, 0.4]) {
      c.beginPath();
      c.arc(w / 2, w / 2, w * r, 0, 7);
      c.stroke();
    }
    for (const k of of > 1 ? [0, 1] : []) {
      const a = (k / of) * 2 * Math.PI - Math.PI / 2;
      c.beginPath();
      c.moveTo(w / 2, w / 2);
      c.lineTo(w / 2 + Math.cos(a) * w * 0.5, w / 2 + Math.sin(a) * w * 0.5);
      c.lineWidth = w * 0.022;
      c.stroke();
    }
  };
