import { Stone } from "@brainy/ui/stone";
import type { Held } from "./stones";
import { he } from "./words";
import "./stones.css";

/** The pocket of the stones, in the bag and on a page of its own. Nothing says what is missing. */
export function Stones({ held }: { held: Held[] }) {
  return (
    <section className="wb-stones">
      <p>{he.stones.why}</p>
      <ul>
        {held.map((s) => (
          <li key={s.id}>
            <Stone tone={s.tone} drawing={s.drawing} />
            <b>{s.name}</b>
          </li>
        ))}
      </ul>
      <p>{he.stones.only}</p>
    </section>
  );
}
