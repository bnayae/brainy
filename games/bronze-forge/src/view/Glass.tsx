import { useEffect, useRef } from "react";
import { drawInside, type Inside, SIZE } from "./inside";

/** The round glass over the plate. It draws only while it is open. */
export function Glass({ which, name }: { which: Inside; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    const pen = c?.getContext("2d");
    if (!c || !pen) return;
    const k = Math.min(2, devicePixelRatio || 1) * 1.15;
    c.width = Math.round(SIZE.wide * k);
    c.height = Math.round(SIZE.high * k);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = performance.now();
    let id = 0;
    const draw = () => {
      pen.setTransform(k, 0, 0, k, 0, 0);
      pen.clearRect(0, 0, SIZE.wide, SIZE.high);
      drawInside(pen, which, (performance.now() - began) / 1000, calm);
      if (!calm) id = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [which]);
  return <canvas ref={canvas} className="bf-glass" role="img" aria-label={name} />;
}
