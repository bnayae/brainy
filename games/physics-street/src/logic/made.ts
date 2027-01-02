import type { Load } from "./cart";
import { type Act, type Id, onBoard, onRails, type Round } from "./round";
import { type Layer, LOWER, slips, stops } from "./slope";

/**
 * The rounds of this street are made up on the spot, so that whoever comes again meets other
 * ones. The question, the answers and the explanation follow from what came out, and physics says what is right.
 */
export interface Made {
  /** What one can choose, from right to left. */
  offers?: readonly Act[];
  ride?: Ride;
  board?: Board;
  wet?: Wet;
  tree?: Tree;
  /** Around the small earth, in kilometres a second: one that comes down, one that goes around, and one that leaves. */
  throws?: Record<"5" | "8" | "12", number>;
}
/** Under the apple tree. */
export interface Tree {
  /** How many times as heavy as the apple the ball of iron is. */
  times?: number;
  /** How many apples are tied together. */
  tied?: 2 | 3;
  /** The single apple is to the right. */
  swapped?: boolean;
  /** How much every line between two moments stands for. */
  unit?: number;
}
/** At the board. */
export interface Board {
  /** What lies on it, or what moves at the mark. */
  on: Layer;
  /** Which one is asked for. */
  ask?: "most" | "least";
  /** To how many degrees it is lowered. */
  to?: number;
}
export type Floats = "apple" | "ice" | "candle";
export type Sinks = "coin" | "iron" | "gold" | "aluminium";
/** At the water: one that floats, one that doesn't, and about which of them one is asked. */
export interface Wet {
  floats: Floats;
  sinks: Sinks;
  asks?: Floats | Sinks;
  /** The one that floats is to the right. */
  swapped?: boolean;
}
/** At the cart: where the mouth points, how big the balloon is, how many stones there are, and what it is compared with. */
export interface Ride {
  /** Where the mouth points, and the air goes. */
  mouth: "right" | "left";
  /** The one that is known already, and the one that goes now. */
  before: Load | null;
  now: Load;
}
export type Chance = () => number;

const MOST = 6;
/** One of these, all equally likely. */
const one = <T>(chance: Chance, all: readonly T[]): T =>
  all[Math.min(all.length - 1, Math.floor(chance() * all.length))] as T;

function drawn(id: Id, chance: Chance): Ride {
  const mouth = one(chance, ["right", "left"] as const);
  const big = one(chance, [true, false]);
  const swaps = one(chance, [true, false]);
  const pair = (a: Load, b: Load) => (swaps ? { before: b, now: a } : { before: a, now: b });
  if (id === "wall")
    // The wall always stands to the right. To the left it would be under the points of the side.
    return { mouth: "right", ...pair({ stones: 0, big, wall: false }, { stones: 0, big, wall: true }) };
  if (id === "stones") {
    const few = one(chance, [0, 0, 2, 3]);
    const many = few ? MOST : one(chance, [3, 4, 5, 6]);
    return { mouth, ...pair({ stones: few, big: true, wall: false }, { stones: many, big: true, wall: false }) }; // biome-ignore format: in a line
  }
  if (id === "size")
    return { mouth, ...pair({ stones: 0, big: false, wall: false }, { stones: 0, big: true, wall: false }) };
  return { mouth, before: null, now: { stones: 0, big, wall: false } };
}
/** All of them in any order. */
function mixed<T>(chance: Chance, all: readonly T[]): T[] {
  const left = [...all];
  return all.map(() => left.splice(Math.min(left.length - 1, Math.floor(chance() * left.length)), 1)[0] as T);
}
/** Almost flat, so that whatever slides on it stops. */
const FLAT = 5;
function laid(id: Id, chance: Chance): Made | null {
  const all = <T extends Layer>(...on: T[]) => one(chance, on);
  switch (id) {
    case "first":
    case "twins": {
      const swapped = one(chance, [false, true]);
      const [other, apple] = id === "first" ? (["iron", "apple"] as const) : (["two", "one"] as const);
      const tree: Tree = id === "first" ? { times: one(chance, [20, 5, 10, 40]) } : { tied: one(chance, [2, 3] as const) }; // biome-ignore format: in a line
      return { tree: { ...tree, swapped }, offers: swapped ? [apple, "together", other] : [other, "together", apple] }; // biome-ignore format: in a line
    }
    case "next":
      return { tree: { unit: one(chance, [1, 2, 3, 4, 5, 10]) }, offers: mixed(chance, ["7", "6", "5"]) };
    case "around":
      return {
        throws: { 5: one(chance, [5, 6, 7]), 8: one(chance, [8, 9]), 12: one(chance, [12, 13, 15]) },
        offers: mixed(chance, ["12", "8", "5"]),
      };
    case "layer":
    case "grain":
      return {
        board: { on: id === "grain" ? "smooth" : "wood", ask: one(chance, ["most", "least"] as const) },
        offers: mixed(chance, id === "layer" ? ["rubber", "wood", "ice"] : ["smooth", "rough", "coarse"]),
      };
    case "tilt":
      return { board: { on: all("wood", "rubber", "smooth") } };
    case "load":
      return {
        board: { on: all("wood", "rubber", "coarse", "smooth") },
        offers: one(chance, [["light", "together", "heavy"], ["heavy", "together", "light"]] as const), // biome-ignore format: in a line
      };
    case "start": {
      const on = all("wood", "coarse", "rubber");
      // A little: it wouldn't have begun there, and doesn't stop there either.
      const little = on === "wood" ? LOWER : Math.round((slips(on) + stops(on)) / 2);
      return { board: { on, to: one(chance, [little, FLAT]) }, offers: mixed(chance, ["goes", "stays"]) };
    }
    case "dare": {
      // A mark lower than these would be behind the board.
      const on = all("rough", "coarse", "rubber");
      const others = mixed(chance, (["rubber", "ice", "smooth", "coarse", "rough"] as const).filter((l) => l !== on)).slice(0, 2); // biome-ignore format: in a line
      const three = (["rubber", "rough", "ice", "smooth", "coarse"] as const).filter((l) => l === on || others.includes(l)); // biome-ignore format: in a line
      return { board: { on }, offers: mixed(chance, three) };
    }
    case "float": {
      const wet = { floats: one(chance, ["apple", "ice"] as const), sinks: one(chance, ["coin", "iron"] as const) }; // biome-ignore format: in a line
      const swapped = one(chance, [false, true]);
      const [right, left] = swapped ? [wet.floats, wet.sinks] : [wet.sinks, wet.floats];
      return { wet: { ...wet, swapped }, offers: [right, "both", left] };
    }
    case "same": {
      const asks = one(chance, ["ice", "gold", "candle", "aluminium", "iron"] as const);
      const floats = asks === "ice" || asks === "candle";
      const wet: Wet = floats ? { floats: asks, sinks: "iron", asks } : { floats: "ice", sinks: asks, asks };
      return { wet, offers: mixed(chance, ["sinks", "floats"]) };
    }
    default:
      return onRails.includes(id) ? { ride: drawn(id, chance) } : null;
  }
}
/** Another one than the last one of this round. Nothing: this round is always the same. */
export function make(id: Id, chance: Chance, last?: Made): Made | null {
  let it = laid(id, chance);
  // The same in another order is the same again.
  const same = () => JSON.stringify({ ...it, offers: id === "dare" ? it?.offers : 0 }) === JSON.stringify({ ...last, offers: id === "dare" ? last?.offers : 0 }); // biome-ignore format: in a line
  for (let i = 0; it && last && i < 9 && same(); i++) it = laid(id, chance);
  return it;
}

/** Which of the ways to say it fits. */
function kindOf(id: Id, { ride, board, wet, tree }: Made) {
  if (tree) return tree.tied === 3 ? "three" : (tree.unit ?? 1) > 1 ? "lines" : "";
  if (ride) {
    const { before, now } = ride;
    if (id === "wall") return now.wall ? "walled" : "open";
    if (id === "size") return now.big ? "big" : "small";
    if (id !== "stones") return "";
    return before?.stones && now.stones ? "two" : now.stones ? "full" : "empty";
  }
  if (wet) return wet.asks ?? `${wet.floats}-${wet.sinks}`;
  if (board?.ask) return board.ask;
  if (board?.to !== undefined) return board.to < stops(board.on) ? "stops" : "goes";
  return board?.on ?? "";
}
const surfaces: Record<Layer, string> = {
  ...{ ice: "קרח", wood: "עץ", rubber: "גומי" },
  ...{ smooth: "עץ חלק", rough: "עץ מחוספס", coarse: "עץ גס" },
};
/** The round as it came out. */
export function told(round: Round, made: Made): Round {
  const { ride, board, offers, tree, throws } = made;
  const unit = tree?.unit ?? 1;
  const both = [ride?.before?.stones ?? 0, ride?.now.stones ?? 0];
  const words: Record<string, string | number> = {
    mouth: ride?.mouth === "left" ? "שמאלה" : "ימינה",
    few: Math.min(...both),
    many: Math.max(...both),
    was: both[0] as number,
    now: both[1] as number,
    on: board ? surfaces[board.on] : "",
    times: tree?.times ?? "",
    ...Object.fromEntries([1, 2, 3, 5, 6, 7].map((n) => [`x${n}`, n * unit])),
  };
  const { kinds, ...plain } = round;
  /** What is written in the circle. */
  const word = (act: Act) =>
    throws && act in throws
      ? throws[act as keyof typeof throws]
      : round.id === "next"
        ? Number(act) * unit
        : null;
  const { words: named, points, tells, ...kind } = kinds?.[kindOf(round.id, made)] ?? {};
  const all: Round = {
    ...plain,
    ...kind,
    tells: { ...round.tells, ...tells },
    choices: (offers ?? round.choices.map((c) => c.act)).flatMap((act) => {
      const c = round.choices.find((it) => it.act === act);
      return c ? [{ ...c, word: named?.[act] ?? `${word(act) ?? c.word}` }] : [];
    }),
    points: round.points?.map((p) => ({ ...p, ...points?.[p.id] })),
  };
  return JSON.parse(JSON.stringify(all), (_, v) =>
    typeof v === "string" ? v.replace(/\{(\w+)\}/g, (was, key: string) => String(words[key] ?? was)) : v,
  ) as Round;
}

/**
 * All of the rounds in their order. At the board one begins with what it is made of and ends with the dare, and what is
 * between them is in any order. At the cart there are three: first where it goes, and then the wall, and either the stones
 * or the size of the balloon. `now`: this one has to be there. `was`: those that one did already, which stay before it.
 */
export function ordered(
  rounds: readonly Round[],
  chance: Chance,
  now?: string,
  was: (id: Id) => boolean = () => false,
): Round[] {
  const late = (id: Id) => (was(id) && id !== now ? 0 : id === now ? 1 : 2);
  const inTurn = (ids: readonly Id[]) => mixed(chance, ids).sort((a, b) => late(a) - late(b));
  const others = onRails.filter((id) => id !== "puff" && id !== "wall" && rounds.some((r) => r.id === id));
  const other = others.find((id) => id === now) ?? others.find(was) ?? one(chance, others);
  const board = onBoard.filter((id): id is Id => id !== "layer" && id !== "dare");
  const after = (id: Id) =>
    id === "layer" ? inTurn(board) : id === "puff" && other ? inTurn(["wall", other]) : [];
  return rounds.flatMap((r) => {
    if (board.includes(r.id) || (onRails.includes(r.id) && r.id !== "puff")) return [];
    return [r, ...after(r.id).flatMap((id) => rounds.find((q) => q.id === id) ?? [])];
  });
}
