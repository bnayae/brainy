import type { ReactNode } from "react";
import { characterById } from "../list";
import type { powers } from ".";

/** What the action button says about a power: a drawing for the eyes, and a name for a screen reader. */
export interface Action {
  name: { he: string; en: string };
  drawing: ReactNode;
}

/** Every power has one, so a new power can't be left without a drawing. */
const actions: Record<keyof typeof powers, Action> = {
  // A triangle of light that was just pushed away: it leaves a trail and a few sparks.
  draw: {
    name: { he: "לזרוק אנרגיה", en: "Throw energy" },
    drawing: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M20 29 40 8l1 25z" fill="currentColor" fillOpacity=".22" strokeWidth="3.6" />
        <path d="M14 25 25 13.500M9.500 33.500l4-4M25 38.500l11.500 1" strokeWidth="3" />
        <path d="M6 42l5.500-3.500M17 42.500l.5-4.500M5.500 24.500l3 .8" strokeWidth="2.4" />
      </svg>
    ),
  },
};
/** The action of whoever plays. */
export const actionOf = (character?: string | null) => actions[characterById(character).power.kind];
