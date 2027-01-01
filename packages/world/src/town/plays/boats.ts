import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Shot, Stage } from "../live";
import { boats } from "./boat";
import { Craft, hueOf, INK } from "./craft";
import { GROUNDS } from "./grounds";
import type { Takes } from "./play";
import type { Row } from "./wall";

/** A landing of planks lies over the canal, where one also crosses it: where its middle is, and how deep it is. */
const LANDING = GROUNDS.boats[1];
const DEEP = 3;
const START = -2.2;
const LONG = 12.4;
const WATER = -0.55;
const LANES = [-1.75, 1.75] as const;
const MOST = 13;
const out = (f: number) => START - LONG * f;

/** The boat that lies between the bridges goes along with the play. */
export const boatTakes: Takes = { boat: ([, , z = 0]) => z < 0 && z > -12 };

/** Two lanes of one length on the canal, each cut into parts of its own, and a boat on each. */
export class Race {
  readonly craft: Craft;
  /** Where each boat is. Both are drawn at once, by `#both`. */
  readonly #boats: T.Object3D[];
  readonly #both: T.InstancedMesh;
  readonly #buoys: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  readonly #lines: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  readonly #ways: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[];
  #words: T.Mesh[] = [];
  #was = "";
  /** How far each way is lit, and how far it will be. */
  readonly #lit = [0, 0];
  #to: readonly number[] = [0, 0];
  #time = 0;
  readonly #calm: boolean;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUNDS.boats);
    this.craft = craft;
    this.#land(stage);
    const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.#boats = LANES.map(() => new T.Object3D());
    this.#both = boats(craft, LANES.length);
    for (const b of this.#boats) craft.group.add(b);
    this.#buoys = craft.own(
      new T.InstancedMesh(
        craft.own(new T.SphereGeometry(0.17, 12, 8)),
        craft.plain("#ffffff"),
        MOST * LANES.length * 2,
      ),
    );
    this.#lines = craft.own(
      new T.InstancedMesh(craft.own(flat), craft.plain("#fff6dc", 0.95), MOST * LANES.length),
    );
    this.#lines.renderOrder = 3;
    this.#ways = LANES.map((x) => {
      const way = new T.Mesh(craft.own(flat.clone().translate(0, 0, -0.5)), craft.plain("#ffffff", 0.6));
      way.renderOrder = 2;
      return craft.add(way, x, WATER + 0.02, START);
    });
    for (const o of [this.#buoys, this.#lines]) {
      o.frustumCulled = false;
      craft.group.add(o);
    }
    this.#dock(true);
  }
  /** The landing itself, and a way over the canal where there was none. */
  #land({ data: { walk } }: Stage) {
    const { craft } = this;
    const wood = craft.painted(900, 320, planks);
    // The top and what it floats on are one shape, so they are drawn in one go.
    const float = (x: number) =>
      new T.CylinderGeometry(0.34, 0.34, DEEP + 0.3, 14).rotateX(Math.PI / 2).translate(x, -0.44, 0);
    const top = new T.BoxGeometry(8.9, 0.16, DEEP).translate(0, -0.05, 0);
    craft.add(craft.mesh(mergeGeometries([top, ...[-2.9, -1, 1, 2.9].map(float)]), wood));
    const [near, far] = [LANDING - DEEP / 2, LANDING + DEEP / 2];
    const i = walk.boxes.findIndex(
      ([x, z, , wide, deep]) => Math.abs(x) < 1 && wide > 4 && z - deep < near && z + deep > far,
    );
    const canal = walk.boxes[i];
    if (!canal) return;
    const [x, z, turn, wide, deep] = canal;
    const part = (from: number, to: number): typeof canal => [
      x,
      (from + to) / 2,
      turn,
      wide,
      (to - from) / 2,
    ];
    walk.boxes.splice(i, 1, part(z - deep, near), part(far, z + deep));
  }
  #dock(at: boolean) {
    LANES.forEach((_, i) => {
      this.#sail(i, 0, at);
    });
  }
  #sail(i: number, f: number, now = false) {
    const boat = this.#boats[i];
    if (!boat) return;
    const to = [LANES[i] ?? 0, WATER, out(f)] as const;
    if (now) boat.position.set(...to);
    else if (Math.abs(boat.position.z - to[2]) > 0.01)
      this.craft.send(boat, [...to], { long: 0.9 + f * 1.1 });
  }
  /** The two ways, and whether the boats went out. */
  show(two: readonly [Row, Row], gone: boolean, more: readonly [Row, Row] | null) {
    const key = JSON.stringify([two, gone, more]);
    if (key === this.#was) return;
    const fresh = !this.#was.startsWith(JSON.stringify([two]).slice(0, -1));
    this.#was = key;
    if (fresh) this.#mark(two);
    this.#to = gone ? two.map(({ n, of }) => n / of) : [0, 0];
    if (!gone) this.#lit.fill(0);
    two.forEach(({ n, of }, i) => {
      this.#sail(i, gone ? n / of : 0);
      this.#ways[i]?.material.color.set(hueOf(of));
    });
    for (const w of this.#words) this.craft.group.remove(w);
    const say = (t: Row, x: number, y: number, z: number, high: number, color?: string) =>
      this.craft.add(this.craft.words(`${t.n}/${t.of}`, high, color), x, y, z);
    this.#words = two.map((t, i) =>
      // Over the sail while they wait, and then behind the boat, on the way that it made.
      gone
        ? say(t, LANES[i] ?? 0, 0.4, out(t.n / t.of) + 2.3, 1.35)
        : say(t, LANES[i] ?? 0, 2.9, out(0), 1.35),
    );
    // What each of them still needs to the end.
    more?.forEach((t, i) => {
      const from = (two[i]?.n ?? 0) / (two[i]?.of ?? 1);
      this.#words.push(say(t, LANES[i] ?? 0, 0.5, out((1 + from) / 2), 1.1, "#ffe59a"));
    });
  }
  #mark(two: readonly [Row, Row]) {
    const m = new T.Matrix4();
    const white = new T.Color("#ffffff");
    let [b, l] = [0, 0];
    two.forEach(({ of }, lane) => {
      const x = LANES[lane] ?? 0;
      for (let i = 0; i <= of; i++) {
        for (const side of [-1.5, 1.5]) {
          this.#buoys.setMatrixAt(b, m.makeTranslation(x + side, WATER + 0.08, out(i / of)));
          this.#buoys.setColorAt(b++, i % of ? new T.Color(hueOf(of)) : white);
        }
        m.makeScale(3, 1, i % of ? 0.07 : 0.16).setPosition(x, WATER + 0.035, out(i / of));
        this.#lines.setMatrixAt(l++, m);
      }
    });
    this.#buoys.count = b;
    this.#lines.count = l;
    for (const o of [this.#buoys, this.#lines]) o.instanceMatrix.needsUpdate = true;
    if (this.#buoys.instanceColor) this.#buoys.instanceColor.needsUpdate = true;
  }
  /** Where a circle lies on the landing. */
  pad(x: number, z = 0.1): [x: number, z: number, y: number] {
    return [...this.craft.spot(x, z), 0.03];
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    this.#time += dt;
    // They rock a little on the water.
    this.#boats.forEach((b, i) => {
      if (!this.#calm) b.rotation.z = 0.035 * Math.sin(this.#time * 1.4 + i * 2);
    });
    this.#ways.forEach((way, i) => {
      const to = this.#to[i] ?? 0;
      const now = this.#lit[i] ?? 0;
      // The way is lit behind the boat.
      const next = this.#calm ? to : Math.min(to, now + dt / 2.1);
      this.#lit[i] = next;
      way.visible = next > 0.001;
      way.scale.set(2.7, 1, Math.max(0.001, next * LONG));
      way.material.opacity = this.#calm ? 0.55 : 0.52 + 0.06 * Math.sin(this.#time * 2 + i);
    });
    this.craft.step(dt, cam, on);
    this.#boats.forEach((b, i) => {
      b.updateMatrix();
      this.#both.setMatrixAt(i, b.matrix);
    });
    this.#both.instanceMatrix.needsUpdate = true;
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 12.8, 7], [0, -0.6, -5.6], 62)
      : this.craft.shot([0, 11.8, 5.4], [0, -0.5, -5.1], 46);
  }
  dispose() {
    this.craft.dispose();
  }
}

/** Boards side by side, worn and nailed. */
function planks(c: CanvasRenderingContext2D, w: number, h: number) {
  const many = 18;
  for (let i = 0; i < many; i++) {
    const k = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const [x, wide] = [(i * w) / many, w / many];
    c.fillStyle = `hsl(${26 + k * 6} ${40 + k * 10}% ${48 + k * 10}%)`;
    c.fillRect(x, 0, wide, h);
    c.globalAlpha = 0.22;
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    for (let j = 1; j < 4; j++) {
      c.beginPath();
      c.moveTo(x + (wide * j) / 4, 0);
      c.bezierCurveTo(
        x + wide * (j / 4 + 0.1),
        h * 0.3,
        x + wide * (j / 4 - 0.1),
        h * 0.7,
        x + (wide * j) / 4,
        h,
      );
      c.stroke();
    }
    c.globalAlpha = 1;
    c.lineWidth = 4;
    c.strokeRect(x, 0, wide, h);
    c.fillStyle = INK;
    for (const y of [0.09, 0.91]) {
      c.beginPath();
      c.arc(x + wide / 2, h * y, 3.4, 0, 7);
      c.fill();
    }
  }
}
