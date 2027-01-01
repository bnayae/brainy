import type { Three } from "../data";
import type { Form } from "../glass";

/** The atoms that wait on the ground. */
export type Atom = "H" | "O" | "C";
/** `hands`: with how many other hands it holds. */
export const atoms: Record<Atom, { name: string; colour: Three; hands: number }> = {
  H: { name: "מימן", colour: [0.93, 0.98, 1], hands: 1 },
  O: { name: "חמצן", colour: [1, 0.3, 0.22], hands: 2 },
  C: { name: "פחמן", colour: [0.66, 0.7, 0.78], hands: 4 },
};
/** A molecule to build. Another one is another entry here, and no code. */
export interface Goal {
  /** As in names.ts, when it is finished. */
  id: "water" | "carbon" | "oxygen";
  /** The aim, and what the player sees: how many hands are free at first, and after the first atom. */
  ask: string;
  free: string;
  left: string;
  name: string;
  text: string;
  /** The atom in the middle is there from the beginning. */
  middle: Atom;
  /** What it lacks: which atom, where it belongs, with bonds one long, and how many hands hold it. */
  parts: { atom: Atom; at: Three; hands: 1 | 2 }[];
  size: number;
  /** What comes of many of them, once somebody has built one from the wall: which of the effects, and what is said then. */
  becomes?: { effect: Effect; name: string; text: string };
}
/** What a molecule can turn into. Several goals may share one. Each has its own file, which comes only when it is needed. */
export type Effect = "fall";
// Half of the angle between the two hydrogens of water, 104.5 degrees.
const a = (104.5 / 360) * Math.PI;
export const goals: readonly [Goal, ...Goal[]] = [
  {
    id: "water",
    ask: "להרכיב מים",
    free: "לחמצן יש שתי ידיים פנויות",
    left: "נשארה יד אחת פנויה",
    name: "H₂O",
    text: "מים. חמצן אחד ושני מימנים, וכל הידיים תפוסות.",
    middle: "O",
    parts: [
      { atom: "H", at: [-Math.sin(a), -Math.cos(a), 0], hands: 1 },
      { atom: "H", at: [Math.sin(a), -Math.cos(a), 0], hands: 1 },
    ],
    size: 1,
    becomes: { effect: "fall", name: "מים!", text: "מים הם המון מולקולות כאלה יחד." },
  },
  {
    id: "oxygen",
    ask: "להרכיב מולקולת חמצן",
    free: "לחמצן יש שתי ידיים פנויות",
    left: "",
    name: "O₂",
    text: "חמצן. שני אטומים, שמחזיקים זה בזה בשתי ידיים.",
    middle: "O",
    parts: [{ atom: "O", at: [1.15, 0, 0], hands: 2 }],
    size: 0.9,
  },
  {
    id: "carbon",
    ask: "להרכיב פחמן דו-חמצני",
    free: "לפחמן יש ארבע ידיים פנויות",
    left: "נשארו שתי ידיים פנויות",
    name: "CO₂",
    text: "פחמן דו-חמצני. לפחמן ארבע ידיים, וכל חמצן תופס שתיים.",
    middle: "C",
    parts: [
      { atom: "O", at: [-1.1, 0, 0], hands: 2 },
      { atom: "O", at: [1.1, 0, 0], hands: 2 },
    ],
    size: 0.86,
  },
];

/** The atom in the middle with what it holds, and its free hands for what it lacks. */
export function formOf({ middle, parts }: Goal, got: readonly boolean[]): Form {
  const form: Form = { atoms: [[middle, 0, 0, 0]], bonds: [] };
  parts.forEach(({ atom, at: [x, y, z], hands }, i) => {
    if (got[i]) {
      form.bonds.push([0, form.atoms.length, hands]);
      form.atoms.push([atom, x, y, z]);
      return;
    }
    for (const s of hands === 2 ? [-1, 1] : [0]) {
      form.bonds.push([0, form.atoms.length, 1]);
      // Where two hands go to the same atom one is a little above the other.
      form.atoms.push(["hand", x * 0.7 - y * s * 0.14, y * 0.7 + x * s * 0.14, z]);
    }
  });
  return form;
}

/**
 * One step of the laboratory: what it is about, and what one does there. Its atoms wait on the stones, or are looked for on
 * the wall, or what was built gets colder and warmer, or it is brought to the iron gate.
 */
export interface Rung {
  goal: Goal["id"];
  from: "stones" | "wall" | "change" | "gate";
  /** What was built before and goes along. */
  has?: readonly Goal["id"][];
  /** What is said when it is built, when one keeps it for the next step. */
  keeps?: string;
}
export const rungs: readonly [Rung, ...Rung[]] = [
  { goal: "water", from: "stones" },
  { goal: "water", from: "wall" },
  { goal: "water", from: "change" },
  { goal: "carbon", from: "stones" },
  { goal: "oxygen", from: "wall", keeps: "חמצן. שומרים אותו, ומרכיבים עכשיו מים." },
  {
    goal: "water",
    from: "wall",
    has: ["oxygen"],
    keeps: "מים. עכשיו הולכים עם שניהם אל שער הברזל.",
  },
  { goal: "water", from: "gate", has: ["oxygen", "water"] },
];
const KEY = "brainy.lab.rung";
/** Where a player is on the way up. It stays on the device, and after the last rung it goes on from the second one. */
export class Ladder {
  #at = 0;
  constructor() {
    try {
      const at = Number(localStorage.getItem(KEY));
      if (rungs[at]) this.#at = at;
    } catch {
      // Without a place to keep it, one begins at the bottom.
    }
  }
  get now(): Rung {
    return rungs[this.#at] ?? rungs[0];
  }
  get goal(): Goal {
    return goals.find((g) => g.id === this.now.goal) ?? goals[0];
  }
  next() {
    this.#at = this.#at + 1 < rungs.length ? this.#at + 1 : 1;
    try {
      localStorage.setItem(KEY, String(this.#at));
    } catch {
      // It stays until the street is left.
    }
  }
}

/** What comes of the atoms that somebody took from the wall, when they try to hold each other. */
export interface Tried {
  /** Which of them stands in the middle, or -1, and for each part of the goal which one fills it, or -1. */
  middle: number;
  parts: number[];
  /** Those with no free hand for them. */
  extra: number[];
  /** How many hands of the one in the middle are still free. */
  free: number;
  whole: boolean;
}
export function tryOut(goal: Goal, taken: readonly string[]): Tried {
  let middle = -1;
  const parts = goal.parts.map(() => -1);
  const extra: number[] = [];
  taken.forEach((symbol, i) => {
    if (symbol === goal.middle && middle < 0) {
      middle = i;
      return;
    }
    const at = goal.parts.findIndex((p, j) => p.atom === symbol && parts[j] === -1);
    if (at < 0) extra.push(i);
    else parts[at] = i;
  });
  const free = goal.parts.reduce((sum, p, i) => sum + (parts[i] === -1 ? p.hands : 0), 0);
  return { middle, parts, extra, free, whole: middle >= 0 && free === 0 };
}
/** How one says a number of hands. */
export const handsOf = (n: number) => (n === 1 ? "יד אחת" : n === 2 ? "שתי ידיים" : `${n} ידיים`);
