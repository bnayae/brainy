import type { Yard } from "@brainy/world/yard";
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

/**
 * The whole game from the keyboard: arrows or WASD to run and to turn the dial, 1 to 3 to go to a circle, space or
 * enter for the action.
 */
export function useKeys(
  yard: Yard | null,
  move: (x: number, y: number) => void,
  to: {
    /** Whether these keys do something now. `arrow`: it is one of the arrows, and not a letter. */
    open(arrow: boolean): boolean;
    act(): void;
    /** The circles by their numbers, from 0. */
    press(i: number): void;
  },
) {
  const now = useRef({ yard, move, to });
  now.current = { yard, move, to };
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
      const { to } = now.current;
      const spot = ["Digit1", "Digit2", "Digit3"].indexOf(e.code.replace("Numpad", "Digit"));
      if (spot >= 0) to.press(spot);
      else if (steps[e.code] && to.open(e.code.startsWith("Arrow"))) {
        e.preventDefault();
        if (e.repeat) return;
        down.add(e.code);
        steer();
      } else if ((e.code === "Space" || e.code === "Enter") && free) {
        e.preventDefault();
        if (!e.repeat) to.act();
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
  }, []);
}
