import type { Street } from "@brainy/world/street";
import { useEffect, useRef } from "react";
import type { Session } from "../logic";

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

/** The whole game from the keyboard: arrows or WASD to run, 1 to 3 to go to a circle, space or enter for the action. */
export function useKeys(
  session: Session,
  street: Street | null,
  press: (index: number) => void,
  act: () => void,
  covered = false,
) {
  const now = useRef({ street, press, act });
  now.current = { street, press, act };
  useEffect(() => {
    if (covered) return;
    const down = new Set<string>();
    const steer = () => {
      let [x, y] = [0, 0];
      for (const k of down) {
        x += steps[k]?.[0] ?? 0;
        y += steps[k]?.[1] ?? 0;
      }
      session.steer(x, y);
    };
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const free = !(e.target instanceof Element && e.target.closest("button, a, input, progress"));
      const n = ["Digit1", "Digit2", "Digit3"].indexOf(e.code.replace("Numpad", "Digit"));
      if (n >= 0) now.current.press(n);
      else if (steps[e.code] && session.walks) {
        down.add(e.code);
        steer();
        e.preventDefault();
      } else if (
        (e.code === "Space" || e.code === "Enter") &&
        free &&
        session.how === "do" &&
        now.current.street
      ) {
        e.preventDefault();
        if (!e.repeat) now.current.act();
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
  }, [session, covered]);
}
