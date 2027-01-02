import type { Act, Task } from "@brainy/world/town";
import type { Around, Choice, Held, PlayCamera } from "@brainy/world/town/plays";
import type { flow } from "../../logic";

export type Point = readonly [x: number, z: number, y?: number];
export interface Words {
  name: string;
  text: string;
}
/** What the button does now. */
export interface Button {
  act: Act;
  ready: boolean;
  /** What is heard when it is pressed. */
  press(): "place" | "throw" | "right";
}
/** Circles to go to, and where they are. */
export interface Pads {
  all: readonly Choice[];
  at: readonly Point[];
  /** When they are larger or smaller than the others of this station. */
  big?: number;
}
/** Any of the stations, for whoever doesn't ask what it is about. */
// biome-ignore lint/suspicious/noExplicitAny: each station has tasks of its own kind
export type AnyFlow = flow.Flow<any, any, any, any>;
// biome-ignore lint/suspicious/noExplicitAny: the same
export type StateOf<G extends AnyFlow> =
  G extends flow.Flow<infer T, infer D, infer M, infer R> ? flow.State<T, D, M, R> : any;

/**
 * One place in the street where something is learned. The street holds what all of them share: the camera, the circles,
 * what is said and the button (street.ts). Here is only what is different.
 */
export interface Station<G extends AnyFlow = AnyFlow> {
  id: string;
  title: string;
  game: G;
  /** The circle that calls one in. It is part of the ground, and one is there when one stands in it. */
  door: Point;
  /** Where its name hangs. */
  name: readonly [x: number, y: number, z: number];
  /**
   * A line of what one learns here, in a square of 24. With it nobody has to look for the station: a sign leads to it
   * while it isn't in the picture, and it calls whoever doesn't get there (Arrive in the SDK).
   */
  drawing?: string;
  /** Somebody is at it. `on`: they were before. */
  holds(x: number, z: number, on: boolean): boolean;
  shot(
    at: Point,
    upright: boolean,
    /** How wide the picture is next to its height. */
    aspect: number,
  ): { from: [number, number, number]; to: [number, number, number]; fov: number };
  /** The place that it belongs to, when it isn't the street. It opens around whoever is at it. */
  around?: Around;
  /** From which side one looks at it, as an angle. */
  side: number;
  /** Which way one faces who stands still there, as an angle, when it isn't towards what one looks at. */
  facing?(): number | null;
  /** How big its circles are, next to those of a game on its own. */
  big?: number;
  /** What one chooses from while it is worked on. */
  doing(): Pads | null;
  /** Where the three reasons lie, and how each of them is drawn. Null: one shows it in another way. */
  reasons: { at: readonly Point[]; big?: number; draw(reason: unknown): Omit<Choice, "off"> } | null;
  /** What the button does while it is worked on. `here`: the circle that one stands in, or -1. */
  button(here: number): Button;
  words(here: number): Words;
  /** What is said in each step of an example, as many as the rules show (logic/fractions/flow.ts). */
  example(task: StateOf<G>["task"]): readonly Words[];
  /**
   * One picture on. `at` is where the player is, and null when nobody is at this station. `player`: where they are,
   * whether or not.
   */
  step(dt: number, at: Point | null, cam: PlayCamera, player: readonly [x: number, z: number]): void;
  /** What one still does with it once it is solved, before the next one. Null: nothing. */
  after?(): Button | null;
  /**
   * What one may learn more of beside it. While it is open it has the circles and the button, and `words` says what it
   * says. It closes when one goes away.
   */
  more?: {
    readonly open: boolean;
    pads(): Pads | null;
    button(here: number): Button;
    /** What is pressed beside the button, by its name. */
    press(id: string): void;
    shows(): Pick<Task, "points" | "steps" | "guide">;
    /** What is asked in it, for the help, and what comes when somebody wants a hint. */
    asks(): Task["asks"];
    hint(): void;
  };
  /** A finger that begins on something that one moves, as a play has it. */
  hold?(x: number, y: number, cam: PlayCamera): Held | null;
  /** Where a jump from here comes down, when one counts with it, as a play has it. */
  leaps?(at: readonly [x: number, z: number], turn: number, runs: boolean): [x: number, z: number] | null;
  /** Where one can go, when a finger points there. */
  tap?(at: Point): [x: number, z: number] | null;
  dispose(): void;
}
