import type { ExamplePage } from "@brainy/game-sdk";
import type * as T from "three";

export type Three = [number, number, number];
/** A tube or a flask: what kind, x, height, z, how wide and how high, the colour of what is in it, and how full it is. */
export type Glassware = [
  kind: "tube" | "jar" | "beaker" | "cone" | "flask",
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  colour: Three,
  full?: number,
];
/** A sign of glass tubes full of light. `out` is where its front looks, and `back` how far its board is behind it. */
export interface Neon {
  tubes: [red: number, green: number, blue: number, thick: number, points: Three[]][];
  bubbles: [x: number, y: number, z: number, size: number][];
  out: Three;
  back: number;
}
/** The line of light in the ground that shows the way through the street, from its beginning to its end. */
export interface Trail {
  points: [x: number, z: number][];
  colours: Three[];
}
/** A thing that wakes when somebody is near: where it is, and from how far. */
export interface Spot {
  at: Three;
  far: number;
  r?: number;
  side?: Three;
  out?: Three;
}
export type Kind = "pool" | "air" | "candle" | "gold" | "gate";
/** The house that is the periodic table: where it stands, and for each element its sign, its name, where one meets it, and its colour. */
export interface Table {
  spot: [x: number, y: number, z: number, turn: number];
  words: [symbol: string, name: string, where: string, colour: string][];
}
/** What the street of chemistry has and no other place: written by packages/world/model/town.mjs. */
export interface LabData {
  glass: Glassware[];
  neon: Neon;
  trail: Trail;
  wakes: Record<Kind, Spot>;
  wall: Table;
}
/** What the place itself knows: the hour of the clock, what is under the ground, and the street upside down. */
export interface LabUniforms {
  time: { value: number };
  low: { value: number };
  mirror: { value: T.Texture };
  mirrored: { value: T.Matrix4 };
}
/** What a touch says: its name, and a sentence or two. */
export interface Told {
  key: string;
  name: string;
  text: string;
}
/** What has just come about, for whoever wants to say more about it: where it is, how far it reaches, and from 0 to 1 how much of it is there. */
export interface Made {
  name: "water" | "carbon" | "oxygen" | "air" | "candle" | "gold" | "rust" | "ice" | "proteins";
  at: T.Vector3;
  far: number;
  show: number;
}
/** What the button does in a street with a task of its own (plays/): its name for whoever hears the page, and its drawing. */
export interface Act {
  name: string;
  drawing: string;
}
/** What is asked: its id, whether something went wrong with it, and how many hints there were. */
export interface Asks {
  id: string;
  missed: boolean;
  hints: number;
  /** There is another hint. Without it there always is. */
  more?: boolean;
  /** One can look at another one of the same kind. */
  example?: boolean;
  /** It went wrong more than once, so one may also take an easier one. */
  easier?: boolean;
  /** How it goes (SoFar of the SDK): what was wrong in this one, and how many were solved. Over: nothing new was begun. */
  so?: { wrong: number; right: number; over?: boolean; at?: string };
}
/** A point at the side that tells more about what one looks at. */
export interface TaskPoint {
  id: string;
  /** One word under it. */
  name: string;
  drawing: string;
  side: "left" | "right";
  /** It is open, and a press closes it, or shows its next picture. */
  open?: "last" | "more";
  seen?: boolean;
  /** The one that helps most now. */
  next?: boolean;
}
/** What a stage asks for and what its button does. The page shows it as long as somebody stands there. */
export interface Task {
  /** The aim in a few words, and what one does now. */
  name: string;
  text: string;
  act:
    | "send"
    | "take"
    | "bond"
    | "cold"
    | "heat"
    | "thaw"
    | "bring"
    | "join"
    | "part"
    | "pick"
    | "hear"
    | "next"
    | "go"
    | Act;
  /** What the button is about now, for whoever hears the page: the element that is pointed at. */
  of?: string;
  /** What a voice says there, for whoever reads the page. */
  heard?: string;
  /** The button does something now. */
  ready: boolean;
  /** To press it is the one thing to do now. */
  calls?: boolean;
  /** What one looks at reaches up to the top, so in a picture that is wider than high the words stand beside it. */
  aside?: true;
  /** A page that one sees whole, over the world: its picture, and what is written there. The stick still walks. */
  paper?: { src: string; says: string };
  /** An amount is set now, in the place of the stick: what it is, and how much, from 0 to 100. */
  amount?: { name: string; value: number };
  /** What is asked, for the help. */
  asks?: Asks;
  /** This is another one of the same kind, and which step of it one looks at. The button goes on. */
  example?: ExamplePage;
  /** Points at both sides of what one looks at, that one may press to learn more. */
  points?: readonly TaskPoint[];
  /**
   * An explanation that whoever wants to may open. Its sign stands at a point of the world as long as it is closed, and
   * while it is open one goes back in it, or closes it.
   */
  guide?: { name: string; at: readonly [x: number, y: number, z: number]; open: boolean; back: boolean };
  /** How far an explanation is, from 0, and how many steps it has. */
  steps?: { step: number; of: number };
}
/** The cloud over the pool: its middle, and how far it reaches to each side and down from there, in metres. */
export interface Cloud {
  at: T.Vector3;
  wide: number;
  low: number;
}
