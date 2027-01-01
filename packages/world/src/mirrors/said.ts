import type { Flow, Mix } from "../mouth";

/** What moves in a mouth besides the tongue that touches: the jaw, the lips, the throat, and two parts of the tongue. */
export type Spot = "jaw" | "lips" | "throat" | "body" | "root";
/** The mouth in one moment of a word. */
export interface Moment {
  mix: Mix;
  stage: number;
  blow: number;
  hum: number;
  meets?: "touch" | "near";
  still: boolean;
  flow: Flow;
}
/** A word as a mirror says it. Who knows about words makes it, and the hall only shows it. */
export interface Said {
  /** It is also the name of its recording. */
  id: string;
  /** The seconds of the recording until the word is over. */
  end: number;
  /** How long it is when one looks slowly. */
  long: number;
  /** The moment where it differs from the other word. */
  key: number;
  spots: readonly Spot[];
  /** `t`: in the seconds of the recording. */
  at(t: number): Moment;
  /** From the seconds of the slow look to those of the recording, and back. */
  real(slow: number): number;
  slowly(t: number): number;
}
