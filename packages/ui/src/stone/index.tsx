import clay from "./clay.webp";
import sand from "./sand.webp";
import slate from "./slate.webp";
import "./stone.css";

const tones = { sand, slate, clay };
export type Tone = keyof typeof tones;

/** A paving stone with a drawing cut into it. The drawing is the path of a line, 24 by 24. */
export const Stone = ({ tone, drawing }: { tone: Tone; drawing: string }) => (
  <span className="b-stone">
    <img src={tones[tone]} alt="" />
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={drawing} />
      <path d={drawing} />
    </svg>
  </span>
);
