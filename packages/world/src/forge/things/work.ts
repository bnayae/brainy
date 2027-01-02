import type { Object3D, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { ANVIL, type Cast, type Point } from "../site";

/** How metal sounds under a hammer: dull, short and full, or on and on. `wind`: a cloth goes over it. */
export type Says = "thud" | "clang" | "bell" | "wind";
/** What the forge lends to whoever shows a thing in it: time, and the hammer. */
export interface Hand {
  move(long: number, each: (k: number) => void): Promise<void>;
  /** Strikes at these points, one after the other. `each`: what blow `n` (from 0) does, while `k` goes from 0 to 1. */
  strike(at: readonly Vector3[], each: (n: number, k: number) => void, onHit: () => void): Promise<void>;
}
export interface Told {
  key: string;
  name: string;
  at: Point;
  over: number;
}
/** A thing that is made in the forge, and isn't a part of the giant. */
export interface Work {
  readonly group: Object3D;
  /** It comes out of the mould, as what was mixed made it: `much` is how far from right that is. */
  fresh(cast: Cast, much: number): void;
  /** On its way from the mould, from 0 to 1, when it lies on the anvil and is cold. */
  comes(from: Point, k: number): void;
  /** Blow `n` of three gives it its shape. */
  struck(n: number, k: number): void;
  /** It is polished with a cloth: nobody takes the hammer, and `struck` is one time all over it. */
  readonly rubs?: boolean;
  /** It shows what stands before it, and paints that before the place is drawn. False: not now. */
  paints?(gl: WebGLRenderer, scene: Scene, eye: PerspectiveCamera): boolean;
  /** Where the blows land on it. */
  blows(): Vector3[];
  /** It is ready and stands there, to be looked at. `soon`: without the way there. */
  stands(hand: Hand, soon?: boolean): Promise<void>;
  /** Shows what comes of a try. `onHit`: a blow landed, and how that sounds. */
  tries(id: string, hand: Hand, onHit: (says: Says) => void): Promise<void>;
  /** And how that looks when it is over. */
  tried(id: string): void;
  /** It goes to its place in the forge, and stays there. */
  fits(hand: Hand): Promise<void>;
  /** `on`: it was made already, and stands in its place. */
  kept(on: boolean): void;
  /** What lies on the anvil is gone, and what stands in its place stays. */
  clear(): void;
  letters(): Told[];
  dispose(): void;
}

export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const soft = (k: number) => k * k * (3 - 2 * k);
/** From one place to another, over an arch that is so high. */
export const between = (a: Point, b: Point, k: number, high = 0): Point => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k) + high * 4 * k * (1 - k),
  mix(a[2], b[2], k),
];
/** Whoever looks at the anvil stands on that side of it. */
export const FACES = Math.atan2(2.5, 2.95);
/** On the side of the anvil, under what stands there. Letters are clear on it, and over it is the fire. */
export const under = ([x, , z]: Point): Point => [
  x + Math.sin(FACES) * 0.4,
  ANVIL.y - 0.1,
  z + Math.cos(FACES) * 0.4,
];
/** The middle of the top of the anvil. */
export const TOP: Point = [ANVIL.x, ANVIL.y, ANVIL.z];
