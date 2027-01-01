import type { Sound } from "@brainy/world/street";
import type { Pad, Yard, YardOptions } from "@brainy/world/yard";
import type { ComponentType, ReactNode } from "react";
import type { GroundOf, Kind, Options, Reason, Round, SceneOf } from "../logic";

export interface Drawn {
  /** For a screen reader. */
  name: string;
  drawing: ReactNode;
}
/** A place where areas are learned, as the screen needs it. The screen itself is the same in all of them. */
export interface Place<K extends Kind, G extends GroundOf<K>> {
  title: string;
  begin(options: Options<K>): Round<K, G>;
  /** What stands around the explorer in 3D, and how it is told what happens. */
  site: YardOptions["site"];
  scene(yard: Yard, sound: Sound): SceneOf<K, G>;
  /** The circle on the ground of each spot, and what it is called. */
  pads: Record<K["spot"], Pad>;
  spotName: Record<K["spot"], string>;
  /** What the action button does in the other circles. In the first one, and while it is sent, it is up to whoever plays. */
  actions: Record<Exclude<K["spot"], "aim">, Drawn>;
  subjects: readonly K["subject"][];
  subjectName: Record<K["subject"], string>;
  /** The stage where a subject is practiced. */
  stageOf(subject: K["subject"]): K["stage"];
  say: {
    /** On to the next one, and back to it. */
    next: string;
    back: string;
    /** While one like it is solved together: what it is, the end of it, and what it was for. */
    like: string;
    found(n: number): string;
    also: string;
    /** What is set. */
    amount: string;
    /** The one that is lost when another stage is chosen in its middle. */
    current: string;
    /** What the action does with it, where it isn't the light itself that is needed. */
    send?: string;
    /** What waits here, for the map: kind, and with no word of something that is lost. */
    waits: string;
    /** This device can't show the place. */
    flat: string;
  };
  /** The same on paper: the ground now, a step of solving together, and an answer of a test. */
  Ground: ComponentType<{ ground: G }>;
  Step: ComponentType<{ together: K["together"] }>;
  Answer: ComponentType<{ item: K["item"] }>;
  /** What a way to calculate counts, where one tells how one knows it. */
  Reason?: ComponentType<{ item: K["item"]; reason: Reason }>;
  /** Somebody who lives here and likes some of what is found here: who it is, what is done, and with what. */
  host?: { name: string; likes: readonly string[]; give: Drawn };
  /** The explorer walks over a tile. */
  onStep?(round: Round<K, G>, x: number, y: number): void;
}
