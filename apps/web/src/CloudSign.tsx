import { WaySign } from "@brainy/ui/explain";
import { type Town, titles } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";
import { underCloud } from "./cloud";

/** How near to the edge of the page the words may come, in pixels. */
const EDGE = 4;

/** Where the cloud over the pool leads, in words under it. They go with it, and nobody goes there without pressing. */
export default function CloudSign({ street }: { street: Town }) {
  const [to, setTo] = useState<string | null>(null);
  const sign = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      setTo(street.cloud?.to ?? null);
      const { current: s } = sign;
      const page = s?.offsetParent;
      if (!s || !page) return;
      const wide = page.clientWidth;
      const at = underCloud(street, page.clientHeight);
      const here = at && at.x > -at.wide && at.x < wide + at.wide;
      s.style.visibility = here ? "visible" : "hidden";
      if (!here) return;
      const x = Math.min(wide - s.offsetWidth - EDGE, Math.max(EDGE, at.x - s.offsetWidth / 2));
      s.style.transform = `translate(${x}px, ${at.top}px)`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [street]);
  return to && <WaySign to={titles[to] ?? ""} at={sign} onPress={() => street.rise()} />;
}
