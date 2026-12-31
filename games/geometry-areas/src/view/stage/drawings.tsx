import type { Spot } from "../../logic";
import { Big } from "../icons";
import type { Drawn } from "../place";

/** What the action button does in the other circles: a drawing for the eyes, and a name for a screen reader. */
export const actions: Record<Exclude<Spot, "aim">, Drawn> = {
  // One whole row.
  line: {
    name: "להאיר שורה שלמה",
    drawing: (
      <Big>
        <path d="M5 11h38v11H5zM17.500 11v11M30.500 11v11" strokeWidth="3" />
        <path d="M6 34h33M32 27l8 7-8 7" strokeWidth="3.6" />
      </Big>
    ),
  },
  // A floor with a missing corner, and the line that divides it.
  split: {
    name: "לחלק לשני מלבנים",
    drawing: (
      <Big>
        <path d="M5 13h38v22H5z" fill="currentColor" fillOpacity=".22" strokeWidth="3.4" />
        <path d="M30 14v20" strokeWidth="3.4" strokeDasharray="4 5" />
      </Big>
    ),
  },
  // A triangle, and its twin that turns until both make a rectangle.
  twin: {
    name: "להביא תאום",
    drawing: (
      <Big>
        <path d="M5 40h28L5 18z" fill="currentColor" fillOpacity=".22" strokeWidth="3.2" />
        <path d="M41 36V14H13z" strokeWidth="3.2" strokeDasharray="4 5" />
        <path d="M27 5c8-1 14 2 17 8M45 5l-.6 8.400L36 11.600" strokeWidth="3" />
      </Big>
    ),
  },
  // The triangle at the end of a parallelogram goes to its other end.
  shift: {
    name: "להזיז את המשולש",
    drawing: (
      <Big>
        <path d="M16 41h17l11-19H16z" fill="currentColor" fillOpacity=".22" strokeWidth="3.2" />
        <path d="M5 41h11V22z" strokeWidth="3.2" strokeDasharray="4 5" />
        <path d="M11 10h28M33 4l7 6-7 6" strokeWidth="3.2" />
      </Big>
    ),
  },
};
