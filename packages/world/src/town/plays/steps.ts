import * as T from "three";
import { unmirrored } from "../reflected";
import type { Craft } from "./craft";
import { ball } from "./fruits";
import { Crowd, chance, flying } from "./inked";
import { metals } from "./metal";
import type { Mood } from "./monkey";

// What is done by hand with one of the fruits once it is solved: how it goes on step after step with a press, the drops that
// fly, the light along a cut, and the small ways to move things that all of it shares.

export type Point = readonly [x: number, y: number, z: number];
/** What a press does now. */
export type Does =
  "take" | "toss" | "twist" | "catch" | "split" | "give" | "press" | "serve" | "five" | "dip";
/** Something that is done by hand with what lies in the box. */
export interface ByHand {
  /** Which of them it is. */
  readonly feat: string;
  /** The number of the task that is in it. */
  many: number;
  /** Which way one looks meanwhile, as this stand sees it. Null: as one likes. */
  readonly faces: number | null;
  /** It takes the fruit that is nearest to this. */
  readonly near: T.Vector3;
  /** What somebody else does because of it, if anybody does. */
  readonly mood?: Mood | null;
  /** What the next press does, and null when there is nothing left to do. */
  readonly does: Does | null;
  /** It waits for that press, and nothing moves meanwhile. */
  readonly waits: boolean;
  /** What one gets of it is on its way, or is there. */
  readonly got: boolean;
  /** It has begun, and isn't over. */
  readonly on: boolean;
  /** The fruit isn't in the box any more, and all of it is over. */
  readonly took: boolean;
  readonly over: boolean;
  /** Where a finger may begin to do it too, as the stand sees it, and how large that is. Null: there is nothing there. */
  readonly under: { at: T.Vector3; wide: number } | null;
  /** Another one comes now, when there are several. */
  another?(): void;
  /** A fruit that lies there, as the ground of this stand sees it, and as wide as that. */
  start(at: T.Vector3, wide: number): void;
  press(): void;
  stop(): void;
  step(dt: number, cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null): void;
  shot(upright: boolean): [from: Point, to: Point, fov: number];
}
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
export class Steps {
  readonly craft: Craft;
  /** What is worked with. Its height counts from the ground. */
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

  constructor(craft: Craft, calm: boolean) {
    this.craft = craft;
    this.calm = calm;
    this.map = metals(craft);
    craft.group.add(this.group);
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
    this.group.add(unmirrored(this.#shades));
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
    this.#shades.visible = false;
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
  /** What lies on something, or right over it, darkens it there: where, how wide, and from how high. */
  shades(all: readonly (readonly [x: number, z: number, wide: number, from: number, high?: number])[]) {
    all.forEach(([x, z, wide, from, high = 0], i) => {
      const s = wide * 1.7 * Math.max(0, 1 - high * 1.6);
      this.#shades.setMatrixAt(
        i,
        M.makeScale(s, 1, s * 0.8).setPosition(x + 0.03 + high * 0.2, from + 0.002, z + 0.015),
      );
    });
    this.#shades.count = all.length;
    this.#shades.visible = all.length > 0;
    this.#shades.instanceMatrix.needsUpdate = true;
  }
}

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
