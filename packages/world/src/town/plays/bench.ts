import * as T from "three";
import type { Craft } from "./craft";
import { ball } from "./fruits";
import { Crowd, chance, flying, joined, thing } from "./inked";
import { made, metals } from "./metal";

// A small table beside the box, where one fruit is worked on by hand. Whoever plays does each step with a press, and sees
// it from near. What both stands share is here: the table, the drops, the light, and how a step goes on.

export type Point = readonly [x: number, y: number, z: number];
/** What a press does now. */
export type Does =
  | "take"
  | "squeeze"
  | "cut"
  | "again"
  | "bite"
  | "share"
  // What the one who plays does in its own hands, beside the box.
  | "toss"
  | "split"
  | "give"
  | "press"
  | "serve";
/** Something that is done by hand at the table. */
export interface ByHand {
  /** Which of them it is, when it happens in the hands of those who are there, and not at a table. */
  readonly feat?: string;
  /** The number of the task that is in it. */
  readonly many?: number;
  /** Where one stands for it, and which way one looks, as this stand sees it. Null: as one likes. */
  readonly faces?: number | null;
  /** It takes the fruit that is nearest to this. */
  readonly near?: T.Vector3;
  /** What the next press does, and null when there is nothing left to do. */
  readonly does: Does | null;
  /** It waits for that press, and nothing moves meanwhile. */
  readonly waits: boolean;
  /** What one gets of it is on its way, or is there. */
  readonly got: boolean;
  /** The fruit isn't in the box any more, and all of it is over. */
  readonly took: boolean;
  readonly over: boolean;
  /** Where a finger may begin to go over it, as the table sees it, and how large that is. Null: there is nothing there. */
  readonly under: { at: T.Vector3; wide: number } | null;
  /** A fruit that lies there, as the ground of this stand sees it, and as wide as that. */
  start(at: T.Vector3, wide: number): void;
  press(): void;
  stop(): void;
  step(dt: number, cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null): void;
  shot(upright: boolean): [from: Point, to: Point, fov: number];
}
/** How high the table is. */
export const TOP = 0.86;
const DROPS = 64;
const SHADES = 6;
const G = 5.5;

export const upto1 = (v: number) => Math.min(1, Math.max(0, v));
/** Slow at both ends. */
export const ease = (k: number) => k * k * (3 - 2 * k);
/** A little further than it should, and back. */
export const pops = (k: number) => (k <= 0 ? 0 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
const X = new T.Vector3(1, 0, 0);
const Y = new T.Vector3(0, 1, 0);
const Z = new T.Vector3(0, 0, 1);
/** Turned around itself, then to the side, then around what is upright. */
export const turned = (x: number, y = 0, z = 0) =>
  new T.Quaternion()
    .setFromAxisAngle(Y, y)
    .multiply(new T.Quaternion().setFromAxisAngle(Z, z))
    .multiply(new T.Quaternion().setFromAxisAngle(X, x));
/** Where something is, and how it lies. */
export interface Lies {
  at: T.Vector3;
  turn: T.Quaternion;
}
export const lies = (at: Point, turn = new T.Quaternion()): Lies => ({ at: new T.Vector3(...at), turn });
const M = new T.Matrix4();
const P = new T.Vector3();
const Q = new T.Quaternion();
const S = new T.Vector3();
/** On the way from one place to another, in an arc that is so high. */
export const between = (a: Lies, b: Lies, k: number, high = 0, size: number | Point = 1) => {
  P.lerpVectors(a.at, b.at, k);
  P.y += Math.sin(Math.PI * k) * high;
  Q.slerpQuaternions(a.turn, b.turn, k);
  if (typeof size === "number") S.setScalar(size);
  else S.set(...size);
  return M.compose(P, Q, S);
};

interface Drop {
  p: T.Vector3;
  v: T.Vector3;
  age: number;
  size: number;
  color: T.Color;
}
export class Bench {
  readonly craft: Craft;
  /** What stands on the table. Its height counts from the top of the table. */
  readonly group = new T.Group();
  readonly calm: boolean;
  /** Worn wood and metal, on one sheet. */
  readonly map: T.Texture;
  readonly light: T.Sprite;
  readonly #flash: T.Sprite;
  readonly #drops: Crowd;
  readonly #shades: T.InstancedMesh;
  #drop: Drop[] = [];
  /** The step that goes on, and for how long. */
  now = "";
  t = 0;
  #shone = 9;
  #many = 0;

  /** `bare`: without the table, for what happens in the air. Then its height counts from the ground. */
  constructor(craft: Craft, at: readonly [x: number, z: number], calm: boolean, bare = false) {
    this.craft = craft;
    this.calm = calm;
    this.map = metals(craft);
    this.group.position.set(at[0], bare ? 0 : TOP, at[1]);
    craft.group.add(this.group);
    const [w, d] = [1.5, 1.02];
    const box = (x: number, y: number, z: number) => new T.BoxGeometry(x, y, z);
    const legs = [-1, 1].flatMap((e) =>
      [-1, 1].map((f) =>
        made(
          "wood",
          box(0.08, TOP - 0.05, 0.08),
          [e * (w / 2 - 0.1), -TOP / 2, f * (d / 2 - 0.1)],
          [f * -0.05, 0, e * 0.05],
          "#a5826c",
        ),
      ),
    );
    if (!bare)
      this.group.add(
        thing(
          craft,
          joined([
            made("wood", box(w, 0.06, d), [0, -0.03, 0]),
            made("wood", box(w - 0.14, 0.1, d - 0.14), [0, -0.1, 0], [0, 0, 0], "#94705f"),
            made("wood", box(w - 0.2, 0.04, 0.07), [0, -0.62, 0], [0, 0, 0], "#94705f"),
            ...legs,
          ]),
          { map: this.map, line: 0.0014 },
        ),
      );
    const glow = craft.own(soft());
    this.#shades = craft.own(
      new T.InstancedMesh(
        craft.own(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
        craft.own(
          new T.MeshBasicMaterial({
            map: glow,
            color: "#24100a",
            transparent: true,
            opacity: 0.62,
            depthWrite: false,
          }),
        ),
        SHADES,
      ),
    );
    this.#shades.frustumCulled = false;
    this.group.add(this.#shades);
    const shines = (color: string, over = false) =>
      new T.Sprite(
        craft.own(
          new T.SpriteMaterial({
            map: glow,
            color,
            transparent: true,
            depthWrite: false,
            depthTest: !over,
            blending: T.AdditiveBlending,
          }),
        ),
      );
    this.light = shines("#ffcd6e");
    this.#flash = shines("#fff6dc", true);
    this.#flash.renderOrder = 9;
    this.#drops = new Crowd(craft, ball(0.5, "#ffffff", [0, 0, 0], [9, 7]), DROPS, { shine: 0.8, line: 0 });
    this.group.add(this.#drops.group, this.light, this.#flash);
    this.stop();
  }
  stop() {
    this.go("");
    this.#drop = [];
    this.#drops.done(0);
    this.light.visible = this.#flash.visible = false;
    this.#shone = 9;
  }
  go(step: string) {
    this.now = step;
    this.t = 0;
  }
  /** How far a part of this step is, from 0 to 1: it begins after so many seconds, and takes so many. */
  part(after: number, long: number) {
    return this.calm ? 1 : upto1((this.t - after) / long);
  }
  over(long: number) {
    return this.calm || this.t >= long;
  }
  /** Drops fly out of a point, mostly up and to whoever looks. */
  spurt([x, y, z]: Point, many: number, fast: number, size: number, colors: readonly string[]) {
    if (this.calm) return;
    for (let i = 0; i < many && this.#drop.length < DROPS; i++) {
      const [n, m, k] = [0, 1, 2].map((j) => chance(++this.#many * 1.7 + j)) as [number, number, number];
      const a = Math.PI * (0.08 + 0.84 * n);
      const v = fast * (0.45 + 0.75 * m);
      this.#drop.push({
        p: new T.Vector3(x + (k - 0.5) * 0.08, y + (m - 0.5) * 0.03, z + (n - 0.5) * 0.06),
        v: new T.Vector3(Math.cos(a) * v, Math.sin(a) * v, (k - 0.25) * fast * 0.7),
        age: 0,
        size: size * (0.45 + k * k * 1.1),
        color: new T.Color(colors[i % colors.length]),
      });
    }
  }
  /** A short light along a cut, aslant by so much as one sees it. */
  flash([x, y, z]: Point, aslant: number) {
    this.#shone = this.calm ? 9 : 0;
    this.#flash.position.set(x, y, z);
    this.#flash.material.rotation = aslant;
  }
  step(dt: number) {
    this.t += dt;
    for (const d of this.#drop) {
      d.age += dt;
      d.v.y -= G * dt;
      d.p.addScaledVector(d.v, dt);
    }
    this.#drop = this.#drop.filter((d) => d.p.y > 0.004 && d.age < 1.2);
    this.#drop.forEach((d, i) => {
      this.#drops.set(i, flying(M, d.p, d.v, d.size));
      this.#drops.tint(i, d.color);
    });
    this.#drops.done(this.#drop.length);
    this.#shone += dt;
    const k = this.#shone / 0.2;
    this.#flash.visible = k < 1;
    this.#flash.scale.set(1.5 * Math.min(1, k * 3 + 0.2), 0.11 * (1 - k) + 0.008, 1);
    this.#flash.material.opacity = 1 - k * k;
  }
  /** What lies on the table, or right over it, darkens it there: where, how wide, and from how high. */
  shades(all: readonly (readonly [x: number, z: number, wide: number, from: number, high?: number])[]) {
    all.forEach(([x, z, wide, from, high = 0], i) => {
      const s = wide * 1.7 * Math.max(0, 1 - high * 1.6);
      this.#shades.setMatrixAt(
        i,
        M.makeScale(s, 1, s * 0.8).setPosition(x + 0.03 + high * 0.2, from + 0.002, z + 0.015),
      );
    });
    this.#shades.count = all.length;
    this.#shades.instanceMatrix.needsUpdate = true;
  }
  /** A point of the ground of this stand, as the table sees it. */
  in(at: T.Vector3) {
    return at.clone().sub(this.group.position);
  }
  /** Where whoever plays holds their bag. */
  bag(me: readonly [x: number, z: number] | null) {
    const { x, z } = this.group.position;
    return me ? new T.Vector3(me[0] - x, 0.2, me[1] - z) : new T.Vector3(-1.2, 0.2, 1.4);
  }
  /** From near, so that one sees what the hand does. */
  /** `high`: how much room there has to be over what stands on it, when the picture is wide and the words are near. */
  shot(upright: boolean, high = 0): [from: Point, to: Point, fov: number] {
    const { x, z } = this.group.position;
    return upright
      ? [[x - 0.1, TOP + 2.35, z + 2.55], [x, TOP + 0.06, z - 0.02], 41]
      : [[x - 0.35, TOP + 1.75, z + 2.3], [x, TOP + 0.14 + high, z - 0.02], 32 + high * 20];
  }
}
/** A round board of wood. */
export const board = (r: number, at: Point) => made("wood", rodded(r, 0.03), at, [0, 0, 0], "#f0d2b4");
const rodded = (r: number, high: number) => new T.CylinderGeometry(r, r, high, 36);

/** A soft light. */
function soft(): T.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  if (c) {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [
      [0, 0.95],
      [0.4, 0.34],
      [1, 0],
    ] as const)
      g.addColorStop(at, `rgb(255 255 255 / ${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.NoColorSpace;
  return t;
}
