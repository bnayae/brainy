import type { GlobeSign, Town } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

/** How near to the edge of the page a name may come, in pixels. */
const EDGE = 6;
/** Two names in one row whose letters come nearer than this read as one word, so the second steps down a line. */
const [APART, LINE, PADDING] = [6, 20, 10];

/** What stands on the page: everything but where it is. */
const same = (s: readonly GlobeSign[]) => JSON.stringify(s.map(({ x: _x, y: _y, ...rest }) => rest));

/** The names under what there is to know about a country. They stand where the landscape puts them, in every picture. */
export default function CountrySigns({ street }: { street: Town }) {
  const [signs, setSigns] = useState<readonly GlobeSign[]>([]);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let [raf, was] = [0, ""];
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = same(street.signs);
      if (now !== was) {
        was = now;
        setSigns(street.signs);
      }
      const wide = page.current?.clientWidth ?? 0;
      const placed: { left: number; right: number; y: number }[] = [];
      for (const s of street.signs) {
        const at = page.current?.querySelector<HTMLElement>(`[data-sign="${s.id}"]`);
        if (!at) continue;
        const [w, h] = [at.offsetWidth, at.offsetHeight];
        const left = s.beside === "left" ? s.x - w : s.beside === "right" ? s.x : s.x - w / 2;
        const x = Math.min(wide - w - EDGE, Math.max(EDGE, left));
        const [from, to] = [x + PADDING, x + w - PADDING];
        const meets = (o: (typeof placed)[0], y: number) =>
          Math.abs(o.y - y) < LINE - 2 && from < o.right + APART && o.left < to + APART;
        let y = s.y - (s.beside ? h / 2 : s.over ? h : 0);
        if (placed.some((o) => meets(o, y))) y += LINE;
        placed.push({ left: from, right: to, y });
        at.style.transform = `translate(${x}px, ${y}px)`;
        at.style.visibility = "visible";
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [street]);
  return (
    <div className="tw-signs" ref={page}>
      {signs.map((s) => {
        const words = (
          <>
            {s.name}
            {s.more && <small> {s.more}</small>}
          </>
        );
        return s.tells ? (
          <p key={s.id} className="tw-sign" data-sign={s.id} data-home={s.id === "home" || undefined}>
            {words}
          </p>
        ) : (
          <button
            key={s.id}
            type="button"
            className="tw-sign b-over"
            data-sign={s.id}
            data-over={s.over}
            data-next={s.next || undefined}
            aria-pressed={s.now || undefined}
            onClick={() => street.openSign(s.id)}
          >
            {words}
          </button>
        );
      })}
    </div>
  );
}
