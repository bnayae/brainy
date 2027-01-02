import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { shuffled } from "./ladder";
import type { Kind, Need, NightsTask } from "./nights-item";

/** A plant and seven nights: what one changes, and what one can tell from it afterwards. */
export const LEVELS = 5;
export const NIGHTS = 7;
export type Offer = string;

/** One pot: what it has, and the plant in it. */
export interface Pot {
  kind: Kind;
  has: Readonly<Record<Need, boolean>>;
  /** So many glasses of water, where that is what one asks. */
  cups?: number;
  /** It was ill before anything was done to it. */
  ill?: boolean;
}
/** How a plant is after seven nights. */
export type Fate = "well" | "pale" | "dry" | "small" | "drowned";

const pot = (without: readonly Need[] = [], more: Partial<Pot> = {}): Pot => ({
  kind: "leafy",
  has: {
    light: !without.includes("light"),
    water: !without.includes("water"),
    warm: !without.includes("warm"),
  },
  ...more,
});
/** How many glasses are best for each kind, out of none to three. */
export const BEST: Readonly<Record<Kind, number>> = { cactus: 1, leafy: 2, papyrus: 3 };
export function fateOf({ kind, has, cups, ill }: Pot): Fate {
  if (ill) return "dry";
  if (cups !== undefined)
    return cups > BEST[kind] ? "drowned" : cups === BEST[kind] ? "well" : cups ? "small" : "dry";
  // Without water it withers, whatever else it has. In the cold it hardly grows, not even towards the light.
  return !has.water ? "dry" : !has.warm ? "small" : !has.light ? "pale" : "well";
}

export const partsOf = (change: Offer) => change.split("+") as Need[];
export function answerOf(t: NightsTask): Offer {
  switch (t.ask) {
    case "change":
      return t.about;
    case "fair":
      return t.also;
    case "read":
      return t.lost;
    case "dose":
      return `${BEST[t.kind]}`;
    case "design":
      // Some of each, and more than one of them.
      return t.offers.find((o) => o.split(":").every((many) => +many > 1)) ?? "3:3";
  }
}
export const rightOf = (t: NightsTask) => (t.offers as readonly string[]).indexOf(answerOf(t));

/** The pots that stand there, before anything was chosen or after it. `grown`: the nights are over. */
export function potsOf(t: NightsTask, offer: Offer | null): { pots: Pot[]; grown: boolean } {
  const grown = offer !== null;
  switch (t.ask) {
    case "change":
      return { pots: [pot(), pot(offer ? partsOf(offer) : [])], grown };
    case "fair":
      return { pots: [pot(), pot([t.about, t.also].filter((n) => n !== offer))], grown };
    case "read":
      return { pots: [pot(), pot([t.lost])], grown: true };
    case "dose":
      return { pots: [0, 1, 2, 3].map((cups) => pot([], { kind: t.kind, cups })), grown };
    case "design": {
      const many = (n: number, without: Need[], ill: boolean) =>
        Array.from({ length: n }, (_, i) => pot(without, { ill: ill && i === 0 }));
      // One of those that got everything is ill. Alone it tells something wrong, and among three one sees what it is.
      const [has, lacks] = (offer ?? "1:1").split(":").map(Number) as [number, number];
      return { pots: [...many(has, [], grown), ...many(lacks, [t.about], false)], grown };
    }
  }
}

/** Why it grew like that, or how one knows. */
export type Reason =
  | "seeks"
  | "thirsty"
  | "slow"
  | "healthy"
  | `only-${Need}`
  | "both"
  | `looks-${Fate}`
  | "air"
  | "desert"
  | "swamp"
  | "dark"
  | "cold"
  | "chance"
  | "faster"
  | "nicer";
const WHY: Readonly<Record<Need, Reason>> = { light: "seeks", water: "thirsty", warm: "slow" };
const LOOKS: Readonly<Record<Need, Reason>> = {
  light: "looks-pale",
  water: "looks-dry",
  warm: "looks-small",
};
/** Only looked at, as an example: with fewer pots than in all that is asked. */
const FEWER = (["light", "water", "warm"] as const).map(
  (about): NightsTask => ({
    id: `fewer-${about}`,
    level: 4,
    ask: "design",
    about,
    offers: ["1:1", "2:2", "0:4"],
  }),
);
const rules: PickRules<NightsTask, Offer, Reason> = {
  levels: LEVELS,
  options: (t) => t.offers,
  right: (t, offer) => offer === answerOf(t),
  reasons(t, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    switch (t.ask) {
      case "change": {
        const others = (["seeks", "thirsty", "slow", "healthy"] as const).filter((r) => r !== WHY[t.about]);
        // The one that fits least comes too, and of the others one.
        return mix(WHY[t.about], others[Math.floor(random() * 2)] as Reason, "healthy");
      }
      case "fair":
        return mix(`only-${t.about}`, `only-${t.also}`, "both");
      case "read":
        return mix(LOOKS[t.lost], ...Object.values(LOOKS).filter((r) => r !== LOOKS[t.lost]));
      case "dose":
        return t.kind === "leafy"
          ? mix("air", "dark", "cold")
          : t.kind === "cactus"
            ? mix("desert", "swamp", "dark")
            : mix("swamp", "desert", "dark");
      case "design":
        return mix("chance", "faster", "nicer");
    }
  },
  example: {
    among: (t) => (t.ask === "design" ? FEWER : null),
    kind: ({ ask }) => ask,
    answer: answerOf,
    tells: (t) => [answerOf(t)],
    size: ({ level }) => level,
    steps: () => [false, true, true],
  },
};
export type State = PickState<NightsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Nights extends Picks<NightsTask, Offer, Reason> {
  constructor(o: Options<NightsTask>) {
    super(rules, o);
  }
}
