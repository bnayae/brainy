import { useEffect, useRef } from "react";

const steps: Record<string, [x: number, y: number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  KeyD: [1, 0],
  KeyA: [-1, 0],
  KeyW: [0, 1],
  KeyS: [0, -1],
};
/** What the keyboard does: arrows or WASD steer, Q and E choose, and space or enter is the button. */
export function useKeys(
  on: boolean,
  o: { steer(x: number, y: number): void; act(): void; turn(by: 1 | -1): void },
) {
  const now = useRef(o);
  now.current = o;
  useEffect(() => {
    if (!on) return;
    const down = new Set<string>();
    const steer = () => {
      let [x, y] = [0, 0];
      for (const k of down) {
        x += steps[k]?.[0] ?? 0;
        y += steps[k]?.[1] ?? 0;
      }
      now.current.steer(x, y);
    };
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (steps[e.code]) {
        down.add(e.code);
        steer();
        e.preventDefault();
      } else if (e.code === "KeyQ" || e.code === "KeyE") now.current.turn(e.code === "KeyE" ? 1 : -1);
      else if (e.code === "Space" || e.code === "Enter") {
        if (e.repeat || (e.target instanceof Element && e.target.closest("button, a, input"))) return;
        e.preventDefault();
        now.current.act();
      }
    };
    const release = (e: KeyboardEvent) => {
      if (down.delete(e.code)) steer();
    };
    const blur = () => {
      down.clear();
      steer();
    };
    addEventListener("keydown", press);
    addEventListener("keyup", release);
    addEventListener("blur", blur);
    return () => {
      removeEventListener("keydown", press);
      removeEventListener("keyup", release);
      removeEventListener("blur", blur);
      now.current.steer(0, 0);
    };
  }, [on]);
}
