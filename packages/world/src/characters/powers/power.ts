import type { Group, Vector3 } from "three";
import type { Point } from "../../street/scenery";
import type { Motion } from "../motion";
import type { Paint } from "../paint";

/** Where a character is and how it goes, at one moment. */
export interface Going {
  x: number;
  y: number;
  z: number;
  /** Which way it faces: 0 is towards us. */
  facing: number;
  /** Metres and radians a second. */
  speed: number;
  turn: number;
}
/** How the picture is held now, for what is drawn in the air. */
export interface View {
  /** Pixels of the canvas for a metre, at a distance of one metre. */
  pixels: number;
  /** A small picture gets a bigger drawing. */
  upright: boolean;
}

/** What an answer is sent to: its corners around the middle of its base, and where that stands. */
export interface Target {
  points: readonly Point[];
  at: Vector3;
}
export type Heard = "draw" | "throw" | "hit";

/** What a power gets when it is made. */
export interface Hands {
  motion: Motion;
  paint: Paint;
  color: string;
  /** How much bigger than life the character is. */
  tall: number;
  /** Less motion was asked for: no sparks, no flash and no shaking. */
  calm(): boolean;
  hear(name: Heard): void;
}

/**
 * The move of a character: how it answers from far and from close. Another move is a file here, and a line in
 * index.ts. It moves the body only through `motion`, and has to end by itself.
 */
export interface Power {
  /** What it draws in the street. */
  readonly group: Group;
  /** The light that falls from it on the character: from where, and how strong, from 0 to 1. */
  readonly lamp: Vector3;
  readonly bright: number;
  /** From where one stands, or from next to the thing. Ends when it is there. */
  start(kind: "send" | "touch", target: Target): Promise<void>;
  /**
   * One frame of the answer: which way to face, and how much the hand follows `motion.reach`.
   * Null when there is none now.
   */
  act(dt: number, go: Going, view: View): { facing: number; reach: number } | null;
  /** Every frame, after the body has moved. */
  step(dt: number, view: View): void;
  dispose(): void;
}
