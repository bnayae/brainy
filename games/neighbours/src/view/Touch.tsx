import { useLayoutEffect, useRef, useState } from "react";
import type { Scene } from "./scene";
import { points } from "./words";

/** Who swims or stands in the picture, and can be touched there. */
export type Touched = "jelly" | "lily";
const heard: Record<Touched, string> = { jelly: "מדוזה זוהרת", lily: "מי זה" };
/** One presses the animal itself. It lies in the world, and the button lies over it. */
export function Touch({
  of,
  scene,
  open,
  onPress,
}: {
  of: Touched;
  scene: Scene | null;
  open: boolean;
  onPress(): void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ x: number; y: number; r: number } | null>(null);
  useLayoutEffect(() => {
    const all = button.current?.offsetParent;
    if (!scene || !all) return;
    const look = () => setAt(scene.touch(of, all.clientWidth, all.clientHeight));
    const sizes = new ResizeObserver(look);
    sizes.observe(all);
    look();
    return () => sizes.disconnect();
  }, [scene, of]);
  const size = at ? Math.max(48, at.r * 1.7) : undefined;
  return (
    <button
      ref={button}
      type="button"
      className="nb-jelly b-over"
      data-of={of}
      data-flat={!scene || undefined}
      aria-label={`${heard[of]}, ${points[of].name}`}
      aria-expanded={open}
      style={at ? { left: at.x, top: at.y, width: size, height: size } : undefined}
      onClick={onPress}
    >
      <span aria-hidden="true">{points[of].name}</span>
    </button>
  );
}
