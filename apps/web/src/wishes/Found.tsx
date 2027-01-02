import { Stone } from "@brainy/ui/stone";
import { useEffect, useState } from "react";
import type { Held } from "./stones";
import { he } from "./words";
import "./stones.css";

/** The words go once there was time to read them. The stone waits longer, so that a child can get to it. */
const READ = 9000;

/** A stone that was just found: a few words, and the stone on the ground between the two thumbs. A press takes it. */
export default function Found({ stone, onTake }: { stone: Held; onTake(): void }) {
  const { first, fixed, wish } = he.stones.found;
  const [head, more] = stone.id === "first" ? first : stone.id === "fixed" ? fixed : wish(stone.name);
  const [read, setRead] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setRead(true), READ);
    return () => clearTimeout(id);
  }, []);
  return (
    <>
      {!read && (
        <div className="nt-said b-panel b-over" role="status">
          <h2>{head}</h2>
          <p>{more}</p>
        </div>
      )}
      <button type="button" className="wb-found" aria-label={he.stones.take} onClick={onTake}>
        <Stone tone={stone.tone} drawing={stone.drawing} />
      </button>
    </>
  );
}
