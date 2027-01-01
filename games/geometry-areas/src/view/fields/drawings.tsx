import type { fields } from "../../logic";
import { Big } from "../icons";
import type { Drawn } from "../place";

/** The way to the fields. */
export const sunflower = (
  <Big>
    <path d="M27 24c4 7 3 14 1 20M29 37c5-5 9-5 13-3-3 4-8 5-13 3z" strokeWidth="3" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <ellipse
        key={a}
        cx="26"
        cy="7.500"
        rx="3"
        ry="4.500"
        strokeWidth="2.4"
        transform={`rotate(${a} 26 17)`}
      />
    ))}
    <circle cx="26" cy="17" r="5" fill="currentColor" strokeWidth="2.4" />
    <path d="M14 30H4M9 25l-5 5 5 5" strokeWidth="3.4" />
  </Big>
);
/** A bunch of clover that is held out. */
export const giving: Drawn = {
  name: "לתת לפרה",
  drawing: (
    <Big>
      <g fill="currentColor" fillOpacity=".22" strokeWidth="2.800">
        <path d="M23 20C15 20 11 15 13 11c2-3 7-3 10 9zM23 20c-3-8-1-14 3-14s6 6-3 14zM23 20c5-7 12-8 13-4 2 4-5 7-13 4z" />
      </g>
      <path d="M23 20c0 6-1 9-3 13" strokeWidth="2.800" />
      <path d="M5 38l8-6h14c4 0 4 5 0 5h-7M27 36l10-5c4-2 6 2 3 4L28 43H5" strokeWidth="3" />
    </Big>
  ),
};
/** What the action button does in the other circles: a drawing for the eyes, and a name for a screen reader. */
export const actions: Record<Exclude<fields.Spot, "aim">, Drawn> = {
  // One half that goes over to the other.
  fold: {
    name: "לסובב חצי על חצי",
    drawing: (
      <Big>
        <path d="M7 41H41V19z" fill="currentColor" fillOpacity=".22" strokeWidth="3.4" />
        <path d="M7 34V19H31" strokeWidth="3" strokeDasharray="4 5" />
        <path d="M13 13C19 5 30 5 35 12M35 4v9h-9" strokeWidth="3.4" />
      </Big>
    ),
  },
  // Two parts, one against the other.
  join: {
    name: "להצמיד את החלקים",
    drawing: (
      <Big>
        <path d="M4 10h12v28H4zM32 10h12v28H32z" fill="currentColor" fillOpacity=".22" strokeWidth="3.2" />
        <path d="M19 19l4 5-4 5M29 19l-4 5 4 5" strokeWidth="3" />
      </Big>
    ),
  },
};
