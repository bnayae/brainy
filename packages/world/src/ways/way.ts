import type * as T from "three";
import type { Doer, Doing } from "../characters/strike";
import type { Far } from "./far";
import type { Kit } from "./kit";

/**
 * A way through to another street: an ordinary thing that stands in this one, and wakes when somebody comes close. All
 * lengths are seen from it: x to the right of whoever stands before it, y up, and z towards them.
 */
export interface Way {
  group: T.Group;
  /** One more picture that it shows. It comes once one can already walk. */
  readonly shows?: { url: string; far: Far };
  /** While somebody is near, before the picture: a mirror looks at the player, who is alone in layer 1 of the scene. */
  look?(gl: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera): void;
  /** What it still brings once one can already walk, such as the boat that waits there. */
  brings?(bring: Bring): Promise<T.Object3D>;
  /** Lets go of what only `look` needs. */
  forget?(): void;
  /** Moves it to where the show is now. */
  step(s: Show): void;
  /** What the player does with its whole body while it waits there. */
  act?(o: Doer): Doing;
  /** Where the player walks to by itself while it waits. Without it, it goes straight to `stand`. */
  lead?(s: Show): readonly [x: number, z: number] | null;
  /** It was closed until now, and somebody has found out what opens it. */
  opens?(): void;
  /** Whether its own part of the wait is over, and it may open. Without it, it is over with the wait. */
  ready?(): boolean;
}
/** Brings a file from the network, and a picture that is ready to be drawn. */
export interface Bring {
  bytes(url: string): Promise<ArrayBuffer>;
  picture(url: string): Promise<T.Texture>;
}
/** A way that is a secret, for whoever plays there. */
export interface Door {
  /** How far it is open, from 0 to 1. It closes again when one walks away. */
  readonly open: number;
  /** Somebody is at it, on whatever side. */
  readonly beside: boolean;
  unlock(): void;
  lock(): void;
}
/** What opens a way through that is closed at first. It is on the button until it is open, and then there is a door. */
export interface Tool {
  /** What one does with it, for whoever hears the button and doesn't see it. */
  name: string;
  /** Its drawing, in lines, in a square of 24. */
  drawing: string;
}
/** What a way through is told, picture by picture. */
export interface Show {
  /** Seconds, and how many since the last picture. */
  t: number;
  dt: number;
  /** From 0, asleep, to 1, somebody is close. */
  near: number;
  /** How much of the wait is over, from 0 to 1. It never runs ahead of the street that is on its way. */
  load: number;
  /** From 0 to 1 once everything is here: now one can step through. */
  open: number;
  /** From 0 to 1 while one goes through. */
  through: number;
  /** Someone stands there, and leaves it to the player to act. */
  acts: boolean;
  /** Everything is here, and someone wants to go in now. */
  hurry: boolean;
  /** Less motion. */
  calm: boolean;
  /** How many pixels high the picture is. */
  pixels: number;
  /** Where the player is, seen from the way. */
  who: { x: number; z: number };
}
export interface Shot {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  fov: number;
}
/** Where the player is on the way through, at `k` from 0 to 1. */
export interface Step {
  x: number;
  y: number;
  z: number;
  hidden?: boolean;
  /** Which way the player looks, in radians from the way, when it isn't straight into it. */
  turn?: number;
  /** Something carries the player, whose legs rest. */
  rides?: boolean;
}
export interface WayKind {
  /** The pictures that it is painted with, from assets/ways/. */
  pictures: readonly string[];
  /** Its light, as it falls on the stones and on whoever stands there. */
  light: string;
  /** The middle of its opening: how high, and how far from there the edge is. */
  hole: readonly [high: number, wide: number];
  /** Where one waits. */
  stand: readonly [x: number, z: number];
  /** From how near one stands at it, in metres. Without it, as at all the others: less where something else is close. */
  reach?: number;
  /** From how near its edge it is open from every side (town/crossings.ts). Less where something else is close. */
  opens?: number;
  /** The button means it already from so far, in a place that is made to choose from several. */
  calls?: number;
  /** What the camera sees meanwhile, in a tall picture and in a wide one. */
  tall: Shot;
  wide: Shot;
  /** How far before it one stands who has come out of it, where the camera needs more room behind (`COMES`). */
  out?: number;
  /** How far behind it one arrives. */
  beyond: number;
  /** Where one arrives when it isn't behind it: x, height, z, and how that is turned. */
  ends?: readonly [x: number, y: number, z: number, turn: number];
  /** From where the new street opens, when it isn't the middle of its opening. */
  mouth?: readonly [x: number, y: number, z: number];
  /**
   * How long one goes through, in seconds, and from when to when the new street opens, as parts of that. Until then the
   * camera goes aside with the player, by so much.
   */
  pace?: { long: number; opens: number; open: number; aside: number };
  /** What the place has there otherwise: things of a name that stand closer than so many metres. */
  clears?: { names: readonly string[]; near: number };
  /** A hole in what is painted there: x from and to, z from and to, and how high it goes. */
  gap?: readonly [number, number, number, number, number];
  /** That hole is there only once what fills it has come (`brings`). Until then one sees what is painted there. */
  fills?: true;
  /** The shortest wait, in seconds. */
  least: number;
  /** What stops one there: x, z, half width, half depth, and how high it is. */
  stops: readonly (readonly [number, number, number, number, number])[];
  /** It is round, and so far it reaches from its middle: its light lies all around it. Without it, it stands there flat. */
  round?: number;
  /** What stops one there stands in the place already, and this is half of how wide and of how deep it is. */
  size?: readonly [number, number];
  /** One opens it first, with this. Then `ready` says when that is done. */
  tool?: Tool;
  /** Where the sign with its name hangs, if the place has one. */
  sign?: readonly [number, number, number];
  /** One jumps into it: it is a pool. */
  leaps?: true;
  /** Otherwise one walks straight through. */
  step?(k: number, from: readonly [number, number]): Step;
  /** `place`: from the way to the world. */
  build(kit: Kit, far: Far, place: T.Matrix4): Way;
}
/** The same for all the others, in metres. */
export const COMES = 7.2;
/** How far the camera follows behind the player in a tall picture and in a wide one, in metres. */
export const FAR = { tall: 5.98, wide: 4.784 };
/** Where the camera stands once one has arrived in a street, from the feet of the player, and what it sees from there. */
export interface Arrival {
  high: number;
  back: number;
  /** How far down it looks, in radians. */
  tilt: number;
  /** How far away the houses are. */
  deep: number;
  /** The picture: the tangent of half its height, and how wide it is next to that. */
  tall: number;
  wide: number;
}
