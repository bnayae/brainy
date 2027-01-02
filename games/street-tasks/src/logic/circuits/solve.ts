import { clean } from "./numbers";
import { BASE_DROP, type Element, type Node } from "./parts";

/** Above this, in amps, a cell is joined to itself with nothing in between. No lamp of the street comes near it. */
export const SHORT = 100;

/**
 * The ohms of copper, of a cell and of an open diode. Too few to be seen in any number of the street, and yet not
 * zero, so that a short circuit too has an answer: a huge current, and hardly any push left for what is beside it.
 */
const COPPER = 1e-9;
const CELL = 1e-5;
const DIODE = 1e-5;
const SMALL = 1e-6;

export interface Solution {
  /** How strong the current is in each part, in amps. Positive from `from` to `to`. */
  amps: Record<string, number>;
  /** The push that each part uses up, in volts. A cell gives instead of using, so there it is negative. */
  volts: Record<string, number>;
  /** A plus is joined straight to its own minus. Everything there gets hot, and nothing works. */
  short: boolean;
  /** The parts that got more than they can bear. */
  burnt: string[];
}

/** Whether a diode is shut or open, and a transistor shut, partly open (it holds the current back) or wide open. */
type State = "shut" | "open" | "wide";
const states = (e: Element): readonly State[] =>
  e.kind === "transistor" ? ["shut", "wide", "open"] : ["open", "shut"];
const gate = (e: Element) => e.kind === "diode" || e.kind === "led" || e.kind === "transistor";

/**
 * The currents and the pushes in a circuit, by Kirchhoff's two laws: what comes into a post also leaves it, and
 * round every loop the pushes come to nothing. A diode is either shut or open, so each way is tried until one
 * agrees with itself. Meant for the circuits of the street: a few dozen parts, and up to six diodes or transistors.
 */
export function solve(parts: readonly Element[]): Solution {
  const gates = parts.filter(gate);
  if (gates.length > 6) throw new Error("too many diodes and transistors for one circuit");
  const ways = gates.reduce<State[][]>(
    (all, e) => all.flatMap((way) => states(e).map((s) => [...way, s])),
    [[]],
  );
  for (const way of ways) {
    const held = new Map(gates.map((e, i) => [e.id, way[i] as State]));
    const at = push(parts, held);
    const amps = flows(parts, held, at);
    if (gates.every((e) => agrees(e, held.get(e.id) as State, at, amps))) return tell(parts, at, amps);
  }
  throw new Error("this circuit has no rest");
}

/** Solves again and again, each time without what has burnt, until nothing more does: a picture for each moment. */
export function settle(parts: readonly Element[]): Solution[] {
  const moments: Solution[] = [];
  let left = [...parts];
  for (;;) {
    const now = solve(left);
    moments.push(now);
    if (!now.burnt.length) return moments;
    left = left.map((e) => (now.burnt.includes(e.id) ? { ...e, kind: "block" } : e));
  }
}

/** The ohms of a part that obeys Ohm's law. Nothing for one that lets nothing through. */
function ohms(e: Element, state?: State): number | null {
  switch (e.kind) {
    case "wire":
      return COPPER;
    case "cell":
      return CELL;
    case "switch":
      return e.shut ? COPPER : null;
    case "resistor":
    case "lamp":
      return e.ohms;
    case "sensor":
      return e.lit ? e.light : e.dark;
    case "diode":
      return state === "open" ? DIODE : null;
    case "led":
      return state === "open" ? (e.ohms ?? DIODE) : null;
    case "transistor":
      return state === "wide" ? COPPER : null;
    case "block":
      return null;
  }
}
/** What a part adds on its way from `from` to `to`, in volts. */
const lift = (e: Element) =>
  e.kind === "cell" ? e.volts : e.kind === "diode" || e.kind === "led" ? -e.drop : 0;

/** How high each post stands, in volts: one equation for each post, that what comes in goes out. */
function push(parts: readonly Element[], held: ReadonlyMap<string, State>): Map<Node, number> {
  const nodes = [
    ...new Set(parts.flatMap((e) => [e.from, e.to, ...(e.kind === "transistor" ? [e.base] : [])])),
  ];
  const index = new Map(nodes.map((n, i) => [n, i]));
  const of = (n: Node) => index.get(n) as number;
  const n = nodes.length;
  const rows = nodes.map(() => new Float64Array(n + 1));
  // Which posts hang together. Heights are only compared, so one post of each piece is called zero.
  const piece = nodes.map((_, i) => i);
  const root = (i: number): number => (piece[i] === i ? i : root(piece[i] as number));
  const join = (a: number, b: number) => {
    piece[root(a)] = root(b);
  };
  const add = (r: number, c: number, v: number) => {
    const row = rows[r] as Float64Array;
    row[c] = (row[c] as number) + v;
  };
  /** A current of `g` times the push between a and b (and `up` more) that leaves `out` and comes into `into`. */
  const flow = (out: number, into: number, a: number, b: number, g: number, up: number) => {
    for (const [r, s] of [
      [out, 1],
      [into, -1],
    ] as const) {
      add(r, a, s * g);
      add(r, b, -s * g);
      add(r, n, -s * g * up);
    }
  };
  for (const e of parts) {
    const [a, b] = [of(e.from), of(e.to)];
    const state = held.get(e.id);
    const r = ohms(e, state);
    if (r !== null) {
      flow(a, b, a, b, 1 / r, lift(e));
      join(a, b);
    }
    if (e.kind === "transistor" && state !== "shut") {
      const c = of(e.base);
      flow(c, b, c, b, 1 / DIODE, -BASE_DROP);
      join(c, b);
      if (state === "open") flow(a, b, c, b, e.gain / DIODE, -BASE_DROP);
    }
  }
  for (let i = 0; i < n; i++) if (root(i) === i) rows[i]?.fill(0).fill(1, i, i + 1);
  const x = eliminate(rows);
  return new Map(nodes.map((name, i) => [name, x[i] as number]));
}

/** Gauss: takes one unknown after another out of the equations. */
function eliminate(rows: Float64Array[]): number[] {
  const n = rows.length;
  const row = (i: number) => rows[i] as Float64Array;
  const cell = (i: number, j: number) => row(i)[j] as number;
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(cell(r, i)) > Math.abs(cell(best, i))) best = r;
    [rows[i], rows[best]] = [row(best), row(i)];
    for (let r = i + 1; r < n; r++) {
      const k = cell(r, i) / cell(i, i);
      if (k) for (let c = i; c <= n; c++) row(r)[c] = cell(r, c) - k * cell(i, c);
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = cell(i, n);
    for (let c = i + 1; c < n; c++) sum -= cell(i, c) * (x[c] as number);
    x[i] = sum / cell(i, i);
  }
  return x;
}

type Flows = Map<string, { main: number; base: number }>;
const between = (at: ReadonlyMap<Node, number>, a: Node, b: Node) =>
  (at.get(a) as number) - (at.get(b) as number);

function flows(
  parts: readonly Element[],
  held: ReadonlyMap<string, State>,
  at: ReadonlyMap<Node, number>,
): Flows {
  return new Map(
    parts.map((e) => {
      const state = held.get(e.id);
      const r = ohms(e, state);
      const base =
        e.kind === "transistor" && state !== "shut" ? (between(at, e.base, e.to) - BASE_DROP) / DIODE : 0;
      const main =
        e.kind === "transistor" && state === "open"
          ? e.gain * base
          : r === null
            ? 0
            : (between(at, e.from, e.to) + lift(e)) / r;
      return [e.id, { main, base }];
    }),
  );
}

/** Whether what was supposed of a diode or a transistor fits what came out. */
function agrees(e: Element, state: State, at: ReadonlyMap<Node, number>, amps: Flows): boolean {
  const { main, base } = amps.get(e.id) as { main: number; base: number };
  if (e.kind === "diode" || e.kind === "led")
    return state === "open" ? main > -SMALL : between(at, e.from, e.to) < e.drop + SMALL;
  if (e.kind !== "transistor") return true;
  if (state === "shut") return between(at, e.base, e.to) < BASE_DROP + SMALL;
  if (state === "wide") return base > -SMALL && main > -SMALL && main <= e.gain * base + SMALL;
  return base > -SMALL && between(at, e.from, e.to) > -SMALL;
}

function tell(parts: readonly Element[], at: ReadonlyMap<Node, number>, flow: Flows): Solution {
  const amps: Solution["amps"] = {};
  const volts: Solution["volts"] = {};
  for (const e of parts) {
    amps[e.id] = clean(flow.get(e.id)?.main ?? 0);
    volts[e.id] = clean(between(at, e.from, e.to));
  }
  const strong = (id: string) => Math.abs(amps[id] as number);
  const burnt = parts.filter((e) => "most" in e && e.most && strong(e.id) > e.most + SMALL).map((e) => e.id);
  // A diode or a lamp on the way burns first and opens the circuit again. Only bare copper is a short circuit.
  const short = !burnt.length && parts.some((e) => e.kind === "cell" && strong(e.id) > SHORT);
  return { amps, volts, short, burnt };
}
