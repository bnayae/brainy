import { runs } from "@brainy/world/moves/keys";
import type { Town } from "@brainy/world/town";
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
/** Walking from the keyboard: arrows or WASD, enter for the action, and the space bar jumps (moves/keys.ts). `turn`: as
 * long as something is turned by hand the same keys turn it, up and right are more, and nobody jumps. */
export function useKeys(
  town: Town | null,
  on: boolean,
  act: () => void,
  onWalk: () => void,
  turn: ((by: number) => void) | null = null,
) {
  // What the button does changes with every circle that one comes to. Whoever holds the stick walks on through it.
  const now = useRef({ act, onWalk, turn });
  now.current = { act, onWalk, turn };
  useEffect(() => {
    if (!town || !on) return;
    const down = new Set<string>();
    const steer = () => {
      let [x, y] = [0, 0];
      for (const k of down) {
        x += steps[k]?.[0] ?? 0;
        y += steps[k]?.[1] ?? 0;
      }
      if (x || y) now.current.onWalk();
      town.steer(x, y);
    };
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const way = steps[e.code];
      if (way && now.current.turn) {
        now.current.turn(way[0] + way[1]);
        e.preventDefault();
      } else if (way) {
        down.add(e.code);
        steer();
        e.preventDefault();
      } else if (!now.current.turn && runs(town, e)) {
        return;
      } else if (e.code === "Space" || e.code === "Enter") {
        if (e.repeat || (e.target instanceof Element && e.target.closest("button, a, input"))) return;
        e.preventDefault();
        now.current.act();
      }
    };
    const release = (e: KeyboardEvent) => {
      runs(town, e);
      if (down.delete(e.code)) steer();
    };
    const blur = () => {
      down.clear();
      town.run(false);
      steer();
    };
    addEventListener("keydown", press);
    addEventListener("keyup", release);
    addEventListener("blur", blur);
    return () => {
      removeEventListener("keydown", press);
      removeEventListener("keyup", release);
      removeEventListener("blur", blur);
      town.run(false);
      town.steer(0, 0);
    };
  }, [town, on]);
}
