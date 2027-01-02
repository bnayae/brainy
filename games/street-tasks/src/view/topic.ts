import type { Act, Task } from "@brainy/world/town";
import type { Choice, Sent } from "@brainy/world/town/plays";
import type { LabTask } from "../logic";

/** Something to do in the laboratory that has its own picture on the glass. */
export interface Topic {
  /** How it is drawn in the circle that leads to it. */
  readonly sign: Choice;
  on: boolean;
  /** Its picture covers the glass, so that nothing behind it has to be drawn. */
  readonly covers: boolean;
  readonly hints: number;
  /** One went through it to its end. */
  readonly over: boolean;
  open(): void;
  back(): void;
  words(): { name: string; text: string };
  /** What lies in the circles. It stays the same thing until something of it changes. */
  readonly circles: readonly Choice[];
  /** What a press does for whoever stands in this circle, and whether it can. */
  readonly act: Act;
  ready(here: number): boolean;
  /** It may send the light of the player somewhere first. Gives what in the laboratory it leads to, if it ends there. */
  press(here: number, sent: Sent, sound: (name: "right" | "place" | "tap") => void): LabTask["id"] | null;
  /** One sets an amount now: what it is, and how much. `turn` gives how much really changed. */
  readonly amount?: Task["amount"];
  turn?(by: number): number;
  /** The points at the sides, and how far an explanation is. */
  readonly points?: Task["points"];
  readonly steps?: Task["steps"];
  point?(id: string): void;
  hint(): void;
  leave(): void;
  step(dt: number, now: { on: boolean; strip: number; low: boolean; here: number }): void;
}
