import type { Camera, Group, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import type { Paint } from "../characters";
import type { Track } from "../music";
import type { StreetLook } from "../street/looks/look";
import type { Sound } from "../street/sound";
import type { View } from "./film";
import type { FloorPlan, Pad, Plan, Tile, YardState } from "./ground";
import type { Host } from "./host";

/** What a site is told every frame. */
export interface Now {
  camera: Camera;
  /** Seconds since the show began, or null when there is none. */
  show: number | null;
  /** How much of the camera is in the show, from 0 to 1. */
  away: number;
  /** The middle of the floor, and how big it is. */
  floor: { x: number; z: number; w: number; h: number };
  /** Where the explorer is. */
  who: { x: number; z: number };
  calm: boolean;
}
type Point = readonly [x: number, y: number, z: number];
/** The way of the camera in a show, and where it looks meanwhile. */
export interface Way {
  from: Point;
  till: Point;
  look: Point;
  end: Point;
  fov: number;
}
export type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/**
 * What stands in the open around the explorer: a rock stage, or fields. The yard (yard.ts) knows the explorer, the
 * circles, the watch, the lengths and the camera, and a site knows its own ground and all that happens on it.
 */
export interface Site {
  readonly group: Group;
  /** About how many bytes are loaded for it. */
  readonly weight: number;
  /** The colour behind everything. */
  readonly haze: string;
  readonly people: Paint;
  readonly street: StreetLook;
  /** How far down the camera looks and how wide it sees, upright and in a wide picture. */
  readonly tilt: { up: number; wide: number };
  readonly fov: { up: number; wide: number };
  /** The lines of the drawings in the circles, and the drawings of those that this place has. */
  readonly pad: { line: string; fill: string };
  readonly drawings: Partial<Record<Pad, (line: string, fill: string) => Draw>>;
  /** How the length of a side is written, when it isn't as in the street. */
  length?(text: string): Draw;
  /** How high the floor is, and where its near side is in the world. */
  readonly top: number;
  readonly near: number;
  /** How high grows what grows on it. */
  readonly grows?: number;
  /** The left side of a floor in the world. */
  leftOf(floor: FloorPlan): number;
  /** Where the things around a floor are. */
  planOf(floor: FloorPlan, upright: boolean, across?: number): Plan;
  /** Whether a tile is still on the ground that belongs to the game. */
  holds(floor: FloorPlan, tile: Tile): boolean;
  /** How high one stands. */
  heightAt(z: number, x: number): number;
  /** Where in the world one is at first. */
  readonly from?: Tile;
  /** Where one gets from a place that wants to go to another. */
  stand(from: Tile, to: Tile): [x: number, z: number];
  /** The next point on the way. */
  wayTo(from: Tile, to: Tile): Tile;

  /** `max` is the largest side of a picture, in pixels. */
  load(count: (n: number) => void, signal: AbortSignal, max: number): Promise<void>;
  /** Before the first picture. */
  ready?(gl: WebGLRenderer): void;
  /** Everything is there and was seen, so more can come. */
  settle?(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): Promise<void>;
  /** Shows the ground as it is. What is new comes softly, and on another floor everything is there at once. */
  show(s: YardState, fresh: boolean): void;
  /** One more tile gets what was sent, on the floor or outside of it. */
  light(tile: Tile, inside: boolean): void;
  /** Someone else plays from now on, with its own colour of energy. */
  wear(who: string, light: string): void;
  /** A tile is touched for a moment. */
  spark(tile: Tile): void;
  /** What is heard for a tile. */
  readonly drop: { inside: Parameters<Sound["play"]>[0]; outside: Parameters<Sound["play"]>[0] };
  /** Where the ray of the hand goes while the floor is filled, when it isn't the tile itself. */
  readonly source?: Vector3;
  /** How many dots high the picture is now. */
  tall?: number;
  step(dt: number, now: Now): void;

  /** A part of what is on the floor is on its way now, so its lengths can't be written yet. */
  readonly moving?: boolean;

  /** The show after a success. */
  readonly party: {
    seconds: number;
    before: number;
    eye: { up: Way; wide: Way };
    /** The camera stays with whoever plays. */
    stays?: boolean;
  };
  begin(sound: Sound, id: number): void;
  /**
   * Where the camera is in a show that has a film of its own, `t` seconds after it began. `aspect` is how wide the
   * picture is for its height. It is the same all the time for whoever asked for less motion.
   */
  film?(t: number, aspect: number): View | null;
  /** Every moment of a show that goes on, with its time. */
  during?(t: number): void;
  /** `softly`: it came to its end by itself. */
  end(softly: boolean): void;
  /** Somebody who lives there, once they are loaded. */
  readonly host?: Host;
  /** Whether whoever plays is somewhere else in the site now, such as in the band, so they are never in two places. */
  readonly replaced?: boolean;
  dispose(): void;
}
/** What a site is made for. */
export interface SiteOptions {
  look: string;
  /** The colour of the energy of whoever plays. */
  light: string;
  /** Who plays: the id of a character. */
  who: string;
  calm: boolean;
  /** How much this device can draw, from 0. */
  level: number;
  /** Other music for the shows than what is in the app. */
  tracks?: readonly Track[];
}
