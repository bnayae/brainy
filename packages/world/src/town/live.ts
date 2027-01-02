import type { Object3D, PerspectiveCamera, Texture, Vector3 } from "three";
import type { Host } from "../characters/host";
import type { Skeletons } from "./body/bones";
import type { Part, PlaceData } from "./data";
import type { PlaceScene } from "./scene";

/** A place that is ready, for whoever makes something in it move. */
export interface Stage {
  scene: PlaceScene;
  data: PlaceData;
  /** All of its parts. Those that are `live` aren't drawn by the place. */
  parts: readonly Part[];
  tex: Record<string, Texture>;
  /** Less motion: nothing moves by itself. */
  calm: boolean;
  /** Makes ready what comes later, so that the first picture of it doesn't stop everything. */
  compile?(what: Object3D): Promise<unknown>;
  /** Only in the hall of skeletons. */
  bones?: Skeletons;
}
/** How high somebody is carried, in metres, and how much of the way from the ground to the ground is behind them, from 0 to 1. */
export interface Lifted {
  high: number;
  /** Null: still on the ground, and the knees bend. */
  way: number | null;
}
/** What moves in a place, or comes and goes there. A game that has a place of its own brings it (forge/forge.ts). */
export interface Live {
  /** `page`: how wide and how high the picture is on the page, and how many real pixels each of its pixels has. */
  step(dt: number, eye: Vector3, camera: PerspectiveCamera, page: readonly [number, number, number]): void;
  /** Who lives here has come, a while after the place itself. */
  meet?(host: Host): void;
  /** The button at what leads on means this one now. */
  means?(to: string | null): void;
  /** Something here carries whoever plays through the air, such as a spring in another world. Null: nothing does. */
  lifts?(): Lifted | null;
  /** One is somewhere else for a while, where nothing of this place is. */
  readonly elsewhere?: boolean;
  /** What throws no shadow, and isn't seen in puddles. */
  glows?: Object3D[];
  /** The circles of this place, when they aren't like those of the streets. */
  rings?: Rings;
  dispose(): void;
}
/** Circles on the ground. Standing in one turns its light on. */
export interface Rings {
  readonly group: Object3D;
  /** This one calls, until someone stands in it. -1: none. */
  next: number;
  /** And this one is what the place is for, so it goes on standing out. -1: none. */
  leads?: number;
  /** How much of one is seen, from 0 to 1: it may wake only when one comes near. */
  wake(index: number, seen: number): void;
  /** `inside` is the one that someone stands in, or -1. */
  step(dt: number, inside: number, calm: boolean): void;
}
/** Somewhere in a place where one can do something: a circle on the ground. */
export interface Spot {
  id: string;
  x: number;
  z: number;
  /** How big its circle is, in metres, when it isn't like those of the streets. */
  r?: number;
  /** From which side the camera looks while one stands there, when that matters. 0 is from the front. */
  side?: number;
  /** What is there, in two or three words. It stands by the circle when one comes near. */
  name?: string;
  /** The same as a drawing in the circle: a line in a square of 48, as on the buttons. */
  drawing?: string;
  /** This is what the place is for. It stands out, and the other circles are quiet next to it. */
  leads?: boolean;
}
type Point = [x: number, y: number, z: number];
export interface Shot {
  from: Point;
  to: Point;
  /** How much of the world it sees, up and down, in degrees. */
  fov: number;
}
/** The camera leaves the player for a while, and looks at something. In a tall picture it stands elsewhere. */
export interface View {
  wide: Shot;
  tall: Shot;
  /** Where the player walks to meanwhile, and which way it turns there. */
  stand?: { wide: [x: number, z: number, turn: number]; tall: [x: number, z: number, turn: number] };
  /** The player walks around in this picture, and the camera stays. */
  free?: true;
  /** What one chooses from is in this picture, so its circles are there as well, and one walks into them. */
  circles?: true;
}
