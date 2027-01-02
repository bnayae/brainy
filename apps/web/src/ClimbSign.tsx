import type { Town } from "@brainy/world/town";
import { useEffect, useRef } from "react";

/** From here on, in pixels, there is no room for the words on that side. */
const ROOM = 76;

/**
 * What is before whoever climbs, in words beside them: the body hides it on the wall. They go with them, and change their
 * side only when there is no room.
 */
export default function ClimbSign({ street, symbol, name }: { street: Town; symbol: string; name: string }) {
  const sign = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let raf = 0;
    let side: 1 | -1 = 1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const { current: s } = sign;
      const page = s?.offsetParent;
      if (!s || !page) return;
      const free = (x?: number) => x !== undefined && x > ROOM && x < page.clientWidth - ROOM;
      let at = street.seen(street.beside(side));
      if (!free(at?.x)) {
        const other = street.seen(street.beside(side === 1 ? -1 : 1));
        if (free(other?.x)) {
          side = side === 1 ? -1 : 1;
          at = other;
        }
      }
      s.style.visibility = at ? "visible" : "hidden";
      if (at) s.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [street]);
  return (
    <p className="tw-climb b-over" ref={sign}>
      <b dir="ltr">{symbol}</b>
      {name}
    </p>
  );
}
