import type { Object3D, Texture, Vector3 } from "three";
import type { Host } from "../characters/host";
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
}
/** What moves in a place, or comes and goes there. A game that has a place of its own brings it (forge/forge.ts). */
export interface Live {
  step(dt: number, eye: Vector3): void;
  /** Who lives here has come, a while after the place itself. */
  meet?(host: Host): void;
  /** What throws no shadow, and isn't seen in puddles. */
  glows?: Object3D[];
  dispose(): void;
}
/** Somewhere in a place where one can do something: a circle on the ground. */
export interface Spot {
  id: string;
  x: number;
  z: number;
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
}
