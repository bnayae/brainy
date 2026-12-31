import type { Three } from "../data";
import type { Form } from "../glass";

/** The atoms that wait on the ground. */
export type Atom = "H" | "O" | "C";
export const atoms: Record<Atom, { name: string; colour: Three }> = {
  H: { name: "מימן", colour: [0.93, 0.98, 1] },
  O: { name: "חמצן", colour: [1, 0.3, 0.22] },
  C: { name: "פחמן", colour: [0.66, 0.7, 0.78] },
};
/** A molecule to build. Another one is another entry here, and no code. */
export interface Goal {
  /** As in names.ts, when it is finished. */
  id: "water" | "carbon";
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
}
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
