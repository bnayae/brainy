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
        <path d="M7 6h16v16h18v20H7z" fill="currentColor" fillOpacity=".22" strokeWidth="3.4" />
        <path d="M8 22h14" strokeWidth="3.4" strokeDasharray="4 5" />
      </Big>
    ),
  },
};
