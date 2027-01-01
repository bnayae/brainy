import * as T from "three";
import { Mark } from "./choices";
import type { Craft } from "./craft";
import { ball, flesh, inside, melon, stripes } from "./fruits";
import { Crowd, chance, flying } from "./inked";
import type { Begins, Seat } from "./juice";

// The watermelons jump out of the box, row after row. A flash goes through the whole row, each of them falls in two, and
// both halves land open where it lay. So one sees the rows again, and the number beside them counts on in steps.

type Point = readonly [x: number, y: number, z: number];
const MOST = 200;
const DROPS = 120;
/** Until the first row jumps, all rows together at most, and one jump: up, cut, and back. */
const FIRST = 0.15;
const ROWS = 1.5;
const JUMPS = 0.95;
const HIGH = 1.15;
const CUT = 0.5;
const M = new T.Matrix4();
const N = new T.Matrix4();
const Q = new T.Quaternion();
const S = new T.Vector3();
const A = new T.Vector3();
const E = new T.Euler();

export class Slices {
  readonly #craft: Craft;
  readonly #whole: Crowd;
  readonly #halves: Crowd;
  readonly #red: Crowd;
  readonly #drops: Crowd;
  readonly #flash: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  readonly #count: Mark;
  #seats: readonly Seat[] = [];
  #drop: { p: T.Vector3; v: T.Vector3; size: number }[] = [];
  #o: Begins = { rows: 1, size: 0.4, prize: false, leans: 0 };
  #apart = 0.4;
  #time = 0;
  #cut = 0;
  #goes = false;

  constructor(craft: Craft) {
    this.#craft = craft;
    const map = stripes(craft);
    this.#whole = new Crowd(craft, melon(), MOST, { shine: 0.7, map });
    this.#halves = new Crowd(craft, melon(true), MOST * 2, { shine: 0.5, map, both: true });
    this.#red = new Crowd(craft, inside(), MOST * 2, { line: 0, both: true, map: flesh(craft) });
    this.#drops = new Crowd(craft, ball(0.5, "#ff4d55", [0, 0, 0], [10, 8]), DROPS, {
      shine: 1,
      line: 0,
    });
    const flash = new T.BufferGeometry();
    flash.setAttribute(
      "position",
      new T.Float32BufferAttribute([-1, 0, 0, 0.2, 0.5, 0, 0.2, -0.5, 0, 1, 0, 0], 3),
    );
    flash.setIndex([0, 2, 1, 1, 2, 3]);
    this.#flash = new T.Mesh(
      craft.own(flash),
      craft.plain("#ffffff", 0.95, { depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending }),
    );
    this.#flash.renderOrder = 8;
    for (const o of [this.#whole.group, this.#halves.group, this.#red.group, this.#drops.group, this.#flash])
      craft.group.add(o);
    this.#count = new Mark("", [0, 0, 0], 0.9);
    for (const m of [this.#count.mesh.material].flat()) m.depthTest = false;
    this.#count.mesh.renderOrder = 9;
    craft.group.parent?.add(this.#count.mesh);
    this.stop();
  }
  /** Nothing of it goes into the bag yet. */
  readonly got = false;
  get goes() {
    return this.#goes;
  }
  stop() {
    this.#goes = false;
    this.#seats = [];
    this.#drop = [];
    for (const c of [this.#whole, this.#halves, this.#red, this.#drops]) c.done(0);
    this.#flash.visible = this.#count.mesh.visible = false;
  }
  start(seats: readonly Seat[], o: Begins) {
    // From the highest row down, so that none jumps before another one.
    this.#seats = seats.map(({ at, row }) => ({ at, row: o.rows - 1 - row }));
    this.#o = o;
    this.#goes = true;
    this.#time = this.#cut = 0;
    this.#apart = Math.min(0.5, ROWS / o.rows);
    this.#count.write("");
  }
  step(dt: number, cam: T.PerspectiveCamera) {
    if (!this.#seats.length) return;
    this.#time += dt;
    const { rows, size, leans } = this.#o;
    let [whole, halves] = [0, 0];
    // The box leans, and what flies goes straight up and towards whoever looks.
    for (const { at, row } of this.#seats) {
      const t = (this.#time - FIRST - row * this.#apart) / JUMPS;
      const k = Math.min(1, Math.max(0, t));
      const up = 4 * k * (1 - k);
      A.copy(at);
      A.y += up * HIGH;
      A.z += up * 0.75;
      if (k < CUT) {
        E.set(0.9 - leans * 0, at.x * 0.3 + k * 5, k * 3);
        this.#whole.set(whole++, M.compose(A, Q.setFromEuler(E), S.setScalar(size * (1 + 0.15 * up))));
        continue;
      }
      const open = Math.min(1, (k - CUT) / (1 - CUT));
      // It jumps once more, a little, when it is down.
      const down = Math.max(0, t - 1) * JUMPS;
      const again = down < 0.22 ? Math.sin((down / 0.22) * Math.PI) * 0.06 : 0;
      for (const side of [-1, 1]) {
        const turn = -Math.PI / 2 + side * (0.15 + 0.3 * open);
        E.set(-leans * open, 0, 0);
        M.makeRotationFromEuler(E);
        // Both show their red side, and lean against each other.
        M.multiply(N.makeRotationY(turn));
        const s = size * (1.05 - 0.27 * open);
        M.scale(S.setScalar(s));
        M.setPosition(
          A.x + side * size * (0.3 * (1 - open) * open * 4 + 0.2 * open),
          A.y + again,
          A.z + again + side * size * (0.05 + 0.13 * open) + size * 0.16,
        );
        this.#halves.set(halves, M);
        this.#red.set(halves++, M);
      }
    }
    this.#whole.done(whole);
    this.#halves.done(halves);
    this.#red.done(halves);
    this.#strike(rows);
    for (const d of this.#drop) {
      d.v.y -= 9 * dt;
      d.p.addScaledVector(d.v, dt);
    }
    this.#drop = this.#drop.filter((d) => d.p.y > 0.02);
    this.#drop.forEach((d, i) => void this.#drops.set(i, flying(M, d.p, d.v, d.size)));
    this.#drops.done(this.#drop.length);
    const last = FIRST + (rows - 1) * this.#apart + JUMPS + 0.3;
    if (this.#cut) this.#count.step(1, cam);
    this.#count.mesh.visible = this.#cut > 0;
    if (this.#time > last && !this.#drop.length) this.#goes = false;
  }
  /** The flash goes through a row when it is up, each time from the other side. */
  #strike(rows: number) {
    const since = this.#time - FIRST - CUT * JUMPS;
    const row = Math.min(rows - 1, Math.floor(since / this.#apart + 0.16));
    const t = (since - row * this.#apart + 0.07) / 0.2;
    const these = this.#seats.filter((s) => s.row === row);
    this.#flash.visible = row >= 0 && t > 0 && t < 1 && these.length > 0;
    if (!these.length || row < 0) return;
    const mid = these.reduce((a, s) => a.add(s.at), new T.Vector3()).divideScalar(these.length);
    const wide = Math.max(...these.map((s) => Math.abs(s.at.x))) + 0.9;
    const way = row % 2 ? -1 : 1;
    if (this.#flash.visible) {
      const e = 1 - (1 - t) ** 2;
      this.#flash.position.set(
        way * (e - 0.5) * wide * 1.3,
        mid.y + HIGH + way * (e - 0.5) * 0.3,
        mid.z + 1.15,
      );
      this.#flash.rotation.set(-0.45, 0, way * 0.12 + (way < 0 ? Math.PI : 0));
      this.#flash.scale.set(
        wide * 1.1 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)),
        0.16 * (1 - t) + 0.02,
        1,
      );
      this.#flash.material.opacity = 0.95 * (1 - t * t);
    }
    if (row + 1 <= this.#cut || t < 0.35) return;
    this.#cut = row + 1;
    this.#count.write(`${these.length * this.#cut}`);
    const edge = Math.max(...this.#seats.map((s) => s.at.x));
    this.#count.move(this.#craft.out([edge + 0.95, mid.y, mid.z + 0.2]));
    for (const { at } of these)
      for (let i = 0; i < 8 && this.#drop.length < DROPS; i++) {
        const [n, m, k] = [0, 1, 2].map((j) => chance(at.x * 31 + row * 7 + i * 3.7 + j)) as [
          number,
          number,
          number,
        ];
        // Out of the cut to all sides, more of it the way the flash went.
        const a = Math.PI * (0.12 + 0.76 * n);
        const fast = 1.6 + 2.9 * m;
        this.#drop.push({
          p: new T.Vector3(at.x + (k - 0.5) * 0.4, at.y + HIGH + (m - 0.5) * 0.2, at.z + 0.85),
          v: new T.Vector3(Math.cos(a) * fast + way * 0.9, Math.sin(a) * fast, 0.3 + 1.7 * k),
          size: 0.035 + k * k * 0.085,
        });
      }
  }
  shot(upright: boolean): [from: Point, to: Point, fov: number] {
    return upright ? [[0, 7.9, 13.6], [0, 1.5, 3.3], 46] : [[0.4, 4.4, 12], [0, 1.9, 3], 38];
  }
  dispose() {
    this.#count.dispose();
  }
}
