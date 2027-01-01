import * as T from "three";
import type { Shot, Stage } from "../live";
import { height } from "../walk";
import { Craft, hueOf } from "./craft";
import type { Takes } from "./play";
import { Many } from "./things";
import type { Row } from "./wall";

/** The bridge of the thirds: one stands on it, and two boats go out from under it. */
const BRIDGE = -17.5;
const START = -3.4;
const LONG = 13.5;
const WATER = -0.55;
const LANES = [-1.75, 1.75] as const;
const MOST = 13;
const out = (f: number) => START - LONG * f;

/** The boat that lies between the bridges goes along with the play. */
export const boatTakes: Takes = { boat: ([, , z = 0]) => z < 0 && z > -12 };

/** Two lanes of one length on the canal, each cut into parts of its own, and a boat on each. */
export class Race {
  readonly craft: Craft;
  readonly #boats: Many;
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
  readonly #walk;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    this.#walk = stage.data.walk;
    const craft = new Craft(stage, 0, BRIDGE, Math.PI);
    this.craft = craft;
    const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.#boats = craft.own(Many.of(stage, "boat", 2));
    stage.scene.scene.add(this.#boats.mesh);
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
  #dock(at: boolean) {
    LANES.forEach((_, i) => {
      this.#sail(i, 0, at);
    });
  }
  #sail(i: number, f: number, now = false) {
    const [x, , z] = this.craft.out([LANES[i] ?? 0, 0, out(f) + 0.2]);
    const to = { x, y: WATER - 0.27, z, turn: Math.PI / 2 };
    if (now) this.#boats.put(i, to);
    else this.#boats.send(i, to, { long: 0.9 + f * 1.1 });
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
    this.#words = two.map((t, i) => say(t, LANES[i] ?? 0, 2, out(gone ? t.n / t.of : 0), 1.35));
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
  /** Where a circle lies on the bridge. */
  pad(x: number, z = 0): [x: number, z: number, y: number] {
    const [a, b] = this.craft.spot(x, z);
    return [a, b, height(this.#walk, a, b) + 0.02];
  }
  step(dt: number, cam: T.Camera) {
    this.#time += dt;
    this.#boats.step(dt);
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
    this.craft.step(dt, cam);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 12.6, 9.2], [0, -0.6, -7.6], 64)
      : this.craft.shot([0, 8.4, 7.6], [0, -0.5, -7.4], 50);
  }
  dispose() {
    this.craft.dispose();
  }
}
