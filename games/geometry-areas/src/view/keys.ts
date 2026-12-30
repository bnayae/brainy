import type { Yard } from "@brainy/world/yard";
import { useEffect, useRef } from "react";
import type { Session, Spot } from "../logic";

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
const spots: Spot[] = ["aim", "line", "split"];

/**
 * The whole game from the keyboard: arrows or WASD to run and to turn the dial, 1 to 3 to go to a circle, space or
 * enter for the action.
 */
export function useKeys(session: Session, yard: Yard | null, move: (x: number, y: number) => void) {
  const now = useRef({ yard, move });
  now.current = { yard, move };
  useEffect(() => {
    const down = new Set<string>();
    const steer = () => {
      let [x, y] = [0, 0];
      for (const k of down) {
        x += steps[k]?.[0] ?? 0;
        y += steps[k]?.[1] ?? 0;
      }
      now.current.move(x, y);
    };
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !now.current.yard) return;
      const free = !(e.target instanceof Element && e.target.closest("button, a, input, progress"));
      const spot = spots[["Digit1", "Digit2", "Digit3"].indexOf(e.code.replace("Numpad", "Digit"))];
      if (spot) session.press(spot);
      else if (steps[e.code] && session.open) {
        e.preventDefault();
        if (e.repeat) return;
        down.add(e.code);
        steer();
      } else if ((e.code === "Space" || e.code === "Enter") && free) {
        e.preventDefault();
        if (!e.repeat) session.act();
      }
    };
    const off = (e: KeyboardEvent) => {
      if (down.delete(e.code)) steer();
    };
    const blur = () => {
      down.clear();
      steer();
    };
    addEventListener("keydown", on);
    addEventListener("keyup", off);
    addEventListener("blur", blur);
    return () => {
      removeEventListener("keydown", on);
      removeEventListener("keyup", off);
      removeEventListener("blur", blur);
    };
  }, [session]);
}
