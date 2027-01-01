import type { Showing } from "@brainy/game-sdk";
import type * as T from "three";
import type { Task } from "../lab/data";

/** What the street of words asks of whoever shows it. */
export interface Hands {
  sound(name: "tap" | "right" | "place" | "throw"): void;
  /** Somebody says a word or a sentence of the language, or some of them one after another. */
  say(what: string, loud?: number): void;
  /** Brings the recording of a shelf of words. */
  more(shelf: string): void;
  /** What is said next from that recording is heard at once. */
  ready(shelf: string): void;
  /** The player is glad for a moment. */
  glad(): void;
  /** The player runs there alone. */
  run(x: number, z: number): void;
}
export interface Shot {
  at: [x: number, y: number, z: number];
  to: [x: number, y: number, z: number];
  fov: number;
}
/** One moment of it. */
export interface Now {
  dt: number;
  her: T.Vector3;
  cam: T.PerspectiveCamera;
  /** The page, in dots. */
  page: readonly [w: number, h: number];
  up: boolean;
  calm: boolean;
  /** Somebody is at it. */
  here: boolean;
  /** Nobody is at any of them. */
  free: boolean;
  /** How much the camera is there, from 0 to 1. */
  look: number;
}
/** Somewhere in the street where one does something. */
export interface Stage {
  readonly ground: T.Object3D;
  /** Whether somebody at this point is at it. `was`: they were until now, and `still`: they have stopped or stand in a circle. */
  holds(x: number, z: number, was: boolean, still: boolean): boolean;
  view(up: boolean): Shot;
  /** How much of the camera it may have, by where somebody is. */
  share(x: number, z: number): number;
  /** Which way somebody there looks. Null: the way they go. */
  facing(x: number, z: number): number | null;
  begin(): void;
  leave(): void;
  step(now: Now): void;
  says(): Task;
  act(): void;
  hint(): void;
  /** Looks at another one of the same kind, and turns its steps. */
  example?(way: Showing): void;
  /** Takes an easier one instead. */
  easier?(): void;
  /** The circles that a finger may send the player to. */
  circles(): readonly { x: number; z: number }[];
  dispose(): void;
}
