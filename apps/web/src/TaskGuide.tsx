import { Close } from "@brainy/ui";
import { ExplainSign } from "@brainy/ui/explain";
import type { Task, Town } from "@brainy/world/town";
import { useEffect, useRef } from "react";
import "@brainy/ui/points.css";

/** Half of the sign, and how much at the top belongs to the way out and to the map, in pixels. */
const HALF = 24;
const HEAD = 100;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** An explanation beside what one does: its sign stands in the world, and while it is open one goes back in it or closes it. */
export default function TaskGuide({ street, guide }: { street: Town; guide: NonNullable<Task["guide"]> }) {
  const sign = useRef<HTMLButtonElement>(null);
  const { name, at, open, back } = guide;
  const [x, y, z] = at;
  useEffect(() => {
    if (open) return;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const { current: s } = sign;
      const page = s?.offsetParent;
      if (!s || !page) return;
      const seen = street.seen([x, y, z]);
      s.style.visibility = seen ? "visible" : "hidden";
      if (!seen) return;
      const [w, h] = [page.clientWidth, page.clientHeight];
      s.style.transform = `translate(${clamp(seen.x, HALF, w - HALF)}px, ${clamp(seen.y, HEAD, h - HALF)}px)`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [street, open, x, y, z]);
  if (!open) return <ExplainSign name={name} at={sign} onPress={() => street.point("open")} />;
  return (
    <>
      <div className="tw-guide-close b-over">
        <Close name="לסגור את ההסבר" onPress={() => street.point("close")} />
      </div>
      {back && (
        <button
          type="button"
          className="tw-guide-back b-over"
          aria-label="לחזור צעד"
          onClick={() => street.point("back")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path data-turns d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      )}
    </>
  );
}
