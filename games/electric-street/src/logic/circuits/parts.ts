/** A place where parts meet: a post of brass in the street. */
export type Node = string;

/**
 * What can lie between two posts. A current is counted as engineers count it, out of the plus and back to the
 * minus, and it is positive when it runs from `from` to `to`. (The electrons themselves move the other way.)
 */
export type Kind =
  /** Pushes from its minus (`from`) to its plus (`to`). Cells in a row add their push. */
  | { kind: "cell"; volts: number }
  | { kind: "wire" }
  /** Wood or glass: a thing that lies in the gap and lets nothing through. */
  | { kind: "block" }
  | { kind: "switch"; shut: boolean }
  | { kind: "resistor"; ohms: number }
  /** A lamp with a thread. It shines well at `good` amps and burns above `most`. */
  | { kind: "lamp"; ohms: number; good: number; most: number }
  /** One way only, from `from` to `to`, where its band is. It keeps `drop` volts for itself while it is open. */
  | { kind: "diode"; drop: number; most?: number }
  /** A diode that shines. `ohms`: a resistor that is built in with it, as in a street lamp. */
  | { kind: "led"; drop: number; good: number; most: number; ohms?: number }
  /** Feels light: few ohms in the light, very many in the dark. */
  | { kind: "sensor"; light: number; dark: number; lit: boolean }
  /** A gate between `from` and `to`. A small current into `base` opens it for one up to `gain` times as strong. */
  | { kind: "transistor"; base: Node; gain: number };

export type Element = { id: string; from: Node; to: Node } & Kind;

/** What a transistor keeps between its base and its foot while it is open. */
export const BASE_DROP = 7 / 10;
