import { Button, useBack } from "@brainy/ui";
import { lies, nearTo, titles, views } from "@brainy/world/town";
import { type CSSProperties, useEffect, useRef } from "react";
import "./world-map.css";

/**
 * The map of the world around where one is: that place, and the ones close to it, each with its own picture. It opens from
 * its button, and when one walks on out of a place. A press on a place brings one there.
 */
export default function WorldMap({
  at,
  shut,
  go,
  onClose,
}: {
  at: string;
  shut: readonly string[];
  go(to: string): void;
  onClose(): void;
}) {
  useBack(1, onClose);
  const here = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    here.current?.querySelector("button")?.focus({ preventScroll: true });
    const on = (e: KeyboardEvent) => e.code === "Escape" && close.current();
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
  // Closing takes one step back in the history, and only then one goes on, or the step back would undo it.
  const pick = (to: string) => {
    const on = () => {
      clearTimeout(late);
      removeEventListener("popstate", on);
      go(to);
    };
    const late = setTimeout(on, 400);
    addEventListener("popstate", on);
    onClose();
  };
  const near = nearTo(at).filter((id) => id !== at && !shut.includes(id));
  // One of the games in the geometry street stands where that street is.
  const spot = lies[at] ? at : "geometry";
  const all = [...new Set([spot, ...near])].map((id) => ({ id, at: lies[id] ?? [1, 1] }));
  const rows = all.map((p) => p.at[1]);
  const first = Math.min(...rows);
  const count = Math.max(...rows) - first + 1;
  const place = (id: string) => {
    const [x, y] = lies[id] ?? [1, 1];
    // In a language that is read from the right, the first column of a grid is on the right.
    return { x: 3 - x, y: y - first + 1 };
  };
  const [hx, hy] = lies[spot] ?? [1, 1];
  return (
    <div
      className="wm b-over"
      role="dialog"
      aria-modal="true"
      aria-label="מפה"
      ref={here}
      style={{ "--here": `url("${views[at] ?? views[spot]}")` } as CSSProperties}
    >
      <header>
        <h2>לאן הולכים?</h2>
        <Button look="quiet" onClick={onClose}>
          להישאר כאן
        </Button>
      </header>
      <div className="wm-land" style={{ gridTemplateRows: `repeat(${count}, 1fr)` }}>
        <svg viewBox={`0 0 3 ${count}`} preserveAspectRatio="none" aria-hidden="true">
          {all.slice(1).map(({ id, at: [x, y] }) => (
            <path
              key={id}
              d={`M${hx + 0.5} ${hy - first + 0.5} Q${(hx + x) / 2 + 0.5 + (y - hy) * 0.09} ${(hy + y) / 2 - first + 0.5 - (x - hx) * 0.09} ${x + 0.5} ${y - first + 0.5}`}
            />
          ))}
        </svg>
        {all.map(({ id }) => {
          const { x, y } = place(id);
          const now = id === spot && at === spot;
          return (
            <button
              key={id}
              type="button"
              style={{ gridColumn: x, gridRow: y }}
              aria-current={now || undefined}
              onClick={() => (now ? onClose() : pick(id))}
            >
              <i>
                <img src={views[id]} alt="" />
              </i>
              <span>{titles[id]}</span>
              {now && <em>כאן</em>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
