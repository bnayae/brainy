import type { ReactNode } from "react";
import type { PowerName } from "../character";
import { characterById } from "../list";
import { drawings } from "../tricks/drawings";
import type { powers } from ".";

/** What the action button says: a drawing for the eyes, and a name for a screen reader. */
export interface Action {
  name: { he: string; en: string };
  drawing: ReactNode;
}
/** What a character does: its answer from far, and how it sets an amount of light and pours it. */
interface Actions {
  act: Action;
  set: Action;
  pour: Action;
}
const Big = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {children}
  </svg>
);
const soft = { fill: "currentColor", fillOpacity: 0.22 } as const;

/** Every power has them, so a new power can't be left without a drawing. */
const actions: Record<keyof typeof powers, Actions> = {
  draw: {
    // A triangle of light that was just pushed away: it leaves a trail and a few sparks.
    act: {
      name: { he: "לזרוק אנרגיה", en: "Throw energy" },
      drawing: (
        <Big>
          <path d="M20 29 40 8l1 25z" {...soft} strokeWidth="3.6" />
          <path d="M14 25 25 13.500M9.500 33.500l4-4M25 38.500l11.500 1" strokeWidth="3" />
          <path d="M6 42l5.500-3.500M17 42.500l.5-4.500M5.500 24.500l3 .8" strokeWidth="2.4" />
        </Big>
      ),
    },
    // The watch on the wrist.
    set: {
      name: { he: "לכוון את השעון", en: "Set the watch" },
      drawing: (
        <Big>
          <path d="M17 12l1.500-7h11l1.500 7M17 36l1.500 7h11l1.500-7" strokeWidth="3" />
          <circle cx="24" cy="24" r="13.500" {...soft} strokeWidth="3.6" />
          <path d="M24 24V16M24 24l5.500 3.500" strokeWidth="3.2" />
        </Big>
      ),
    },
    // Light from an open hand.
    pour: {
      name: { he: "לירות את האור", en: "Beam the light" },
      drawing: (
        <Big>
          <path
            d="M8 41c-2-4-3-8-3-12 0-2 3-2 3.500 0l1 4 .5-13c0-2.200 3-2.200 3.200 0l.6 9 1.200-10c.3-2 3-1.800 3 .3l-.4 10 1.800-8c.5-2 3-1.500 2.800.5L20 36c-.6 3-2 5-3 6z"
            {...soft}
            strokeWidth="2.6"
          />
          <path d="M27 21 42 6M29 28l14-6M24.500 14 30 4" strokeWidth="3.6" />
        </Big>
      ),
    },
  },
  kick: {
    // A shoe, and the ring that flies off it.
    act: {
      name: { he: "לבעוט אנרגיה", en: "Kick energy" },
      drawing: (
        <Big>
          <path
            d="M5 27c3 1.500 6 1 8.500-2l4 4.500c3 3 7 4 11 4.500 3 .5 3.500 4 1 5.500H9c-3 0-5-2-5-5z"
            {...soft}
            strokeWidth="3.4"
          />
          <path d="M17 31l3-2.500" strokeWidth="2.6" />
          <path d="M40 18a7 7 0 1 1-5-8.500" strokeWidth="3.6" />
          <path d="M24 20l-5 3.500M41 5l1.500-1.500M44 11l2-.5" strokeWidth="2.6" />
        </Big>
      ),
    },
    // The toe draws a ring in the water.
    set: {
      name: { he: "לצייר טבעת במים", en: "Draw a ring in the water" },
      drawing: (
        <Big>
          <path
            d="M21 4v13c0 3 2 4 5 5.500 4 2 8 2.500 8 5.500 0 2-1.500 3-4 3H16V4"
            {...soft}
            strokeWidth="3.2"
          />
          <path
            d="M11 29c-4 1.300-6 3-6 5 0 5 8.500 8 19 8s19-3 19-8c0-2.300-2.500-4.200-6-5.500"
            strokeWidth="3.4"
          />
        </Big>
      ),
    },
    // A long stream off the toe.
    pour: {
      name: { he: "לבעוט את האור", en: "Kick the light" },
      drawing: (
        <Big>
          <path
            d="M4 30c2.500 1.300 5 .8 7-1.800l3.500 4c2.500 2.600 6 3.400 9.500 3.900 2.600.4 3 3.400.8 4.900H8c-2.600 0-4.300-1.700-4.300-4.300z"
            {...soft}
            strokeWidth="3.2"
          />
          <path d="M22 29C26 17 34 10 44 7M28 33c3-8 9-13 16-15" strokeWidth="3.6" />
        </Big>
      ),
    },
  },
  pulse: {
    // An open palm, and three beats that leave it.
    act: {
      name: { he: "לשלוח פעימות אור", en: "Send beats of light" },
      drawing: (
        <Big>
          <circle cx="13" cy="35" r="6.500" {...soft} strokeWidth="3.4" />
          <path
            d="M14 21a14 14 0 0 1 13 13M16 12a22 22 0 0 1 20 20M19 4a30 30 0 0 1 25 25"
            strokeWidth="3.6"
          />
        </Big>
      ),
    },
    // A ball of light between two hands.
    set: {
      name: { he: "לאסוף אור בין הידיים", en: "Gather light between the hands" },
      drawing: (
        <Big>
          <circle cx="24" cy="24" r="8.500" {...soft} strokeWidth="3.4" />
          <path d="M14 7C6 11 4 17 4 24s2 13 10 17M34 7c8 4 10 10 10 17s-2 13-10 17" strokeWidth="3.8" />
          <path d="M24 6v4M24 38v4" strokeWidth="2.8" />
        </Big>
      ),
    },
    pour: {
      name: { he: "לדחוף את האור", en: "Push the light out" },
      drawing: (
        <Big>
          <path d="M7 41c-3-6-3-13 0-19M15 43c-4-8-4-18 0-26" {...soft} strokeWidth="3.6" />
          <path d="M22 28h20M35 21l8 7-8 7" strokeWidth="3.6" />
          <path d="M24 17l5-5M24 39l4 4" strokeWidth="2.8" />
        </Big>
      ),
    },
  },
  robot: {
    // The robot, on its way.
    act: {
      name: { he: "לשלוח את הרובוט", en: "Send the robot" },
      drawing: (
        <Big>
          <rect x="15" y="9" width="27" height="20" rx="7" {...soft} strokeWidth="3.4" />
          <path d="M28.500 9V4M23.500 18v2.500M33.500 18v2.500" strokeWidth="3.8" />
          <path d="M20 34h17v3.500a6 6 0 0 1-6 6h-5a6 6 0 0 1-6-6z" strokeWidth="3.2" />
          <path d="M4 14h5M2.500 22h7M5 38h8" strokeWidth="3" />
        </Big>
      ),
    },
    // The robot, and how full it is.
    set: {
      name: { he: "למלא את הרובוט באור", en: "Fill the robot with light" },
      drawing: (
        <Big>
          <rect x="8" y="5" width="22" height="16" rx="6" strokeWidth="3.4" />
          <path d="M15 12v2.500M23 12v2.500" strokeWidth="3.600" />
          <path d="M11 27h16v9a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z" {...soft} strokeWidth="3.4" />
          <path d="M40 42V8M35 14l5-6.500 5 6.500" strokeWidth="3.6" />
        </Big>
      ),
    },
    pour: {
      name: { he: "לשפוך את האור מהרובוט", en: "Pour the light from the robot" },
      drawing: (
        <Big>
          <rect x="4" y="7" width="20" height="15" rx="5.500" {...soft} strokeWidth="3.4" />
          <path d="M10.500 13.500V16M17.500 13.500V16" strokeWidth="3.600" />
          <path d="M8 27v14M20 27v14M8 29h16" strokeWidth="3.4" />
          <path d="M29 29l15-6M29 34h15M28 39l14 5" strokeWidth="3.6" />
        </Big>
      ),
    },
  },
  surf: {
    // A board, and the bow that it rides.
    act: {
      name: { he: "לגלוש על קרש של אור", en: "Ride a board of light" },
      drawing: (
        <Big>
          <path d="M12 33C16 22 29 9 42 5c1 13-10 27-22 34-4 1-9-2-8-6z" {...soft} strokeWidth="3.4" />
          <path d="M17 34 36 12" strokeWidth="2.6" />
          <path d="M4 27c1-5 4-9 8-12M8 44c3 1 6 1 9 0M27 41c4-1.500 8-4 11-7.500" strokeWidth="3" />
        </Big>
      ),
    },
    // The board floats, and its edge fills up.
    set: {
      name: { he: "למלא את הקרש באור", en: "Fill the board with light" },
      drawing: (
        <Big>
          <path d="M4 23c6-7 13-9 20-9s14 2 20 9c-6 7-13 9-20 9S10 30 4 23z" {...soft} strokeWidth="3.6" />
          <path d="M12 23h24" strokeWidth="2.6" />
          <path d="M13 40h4M22 42h4M31 40h4M24 3v4" strokeWidth="3.4" />
        </Big>
      ),
    },
    // Light falls from under the board.
    pour: {
      name: { he: "לשפוך אור מהקרש", en: "Pour light from the board" },
      drawing: (
        <Big>
          <path d="M4 13c6-6 13-8 20-8s14 2 20 8c-6 6-13 8-20 8S10 19 4 13z" {...soft} strokeWidth="3.6" />
          <path d="M24 26v17M14 27l-4 14M34 27l4 14" strokeWidth="3.8" />
        </Big>
      ),
    },
  },
};
/**
 * What whoever plays can do. Its answer, and how it pours, are of the power that is `next`, and of its own when it isn't
 * told.
 */
export const actionsOf = (character?: string | null, next?: PowerName): Actions => {
  const { power, more } = characterById(character);
  const own = actions[power.kind];
  const other = more?.find((name) => name === next);
  if (!other) return own;
  const { name, lines } = drawings[other];
  const now = { name, drawing: <Big>{lines}</Big> };
  return { act: now, set: own.set, pour: now };
};
/** Its answer from far. */
export const actionOf = (character?: string | null, next?: PowerName) => actionsOf(character, next).act;
