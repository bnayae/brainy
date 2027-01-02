import { useLayoutEffect, useRef, useState } from "react";
import type { Scene } from "./scene";
import { points } from "./words";

/** One presses the jelly itself. It lies in the world, and the button lies over it. */
export function Jelly({ scene, open, onPress }: { scene: Scene | null; open: boolean; onPress(): void }) {
  const button = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; r: number } | null>(null);
  useLayoutEffect(() => {
    const all = button.current?.offsetParent;
    if (!scene || !all) return;
    const look = () => setAt(scene.jelly(all.clientWidth, all.clientHeight));
    const sizes = new ResizeObserver(look);
    sizes.observe(all);
    look();
    return () => sizes.disconnect();
  }, [scene]);
  const size = at ? Math.max(48, at.r * 1.7) : undefined;
  return (
    <button
      ref={button}
      type="button"
      className="nb-jelly b-over"
      data-flat={!scene || undefined}
      aria-label={`מדוזה זוהרת, ${points.jelly.name}`}
      aria-expanded={open}
      style={at ? { left: at.x, top: at.y, width: size, height: size } : undefined}
      onClick={onPress}
    >
      <span aria-hidden="true">{points.jelly.name}</span>
    </button>
  );
}
