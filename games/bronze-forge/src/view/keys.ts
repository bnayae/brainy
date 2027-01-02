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
/** How far a thumb goes at a question until one walks. One that only rests there goes nowhere yet. */
const RESTS = 0.3;
/** Walking with the stick. `asks`: one chooses at the bench now. Whoever lets go stands still, in every state. */
export const thumb =
  (town: Pick<Town, "steer">, asks: () => boolean, onWalk: () => void) => (x: number, y: number) => {
    if ((!x && !y) || (asks() && Math.hypot(x, y) < RESTS)) return town.steer(0, 0);
    onWalk();
    town.steer(x, y);
  };
/**
 * Walking from the keyboard: arrows or WASD, and enter for the action. The space bar jumps (moves/keys.ts), and `works`: at
 * the bench nobody jumps, and it is the action too.
 */
export function useKeys(town: Town | null, on: boolean, act: () => void, onWalk: () => void, works = false) {
  // What the button does changes with every circle that one comes to. Whoever holds the stick walks on through it.
  const now = useRef({ act, onWalk, works });
  now.current = { act, onWalk, works };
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
      if (steps[e.code]) {
        down.add(e.code);
        steer();
        e.preventDefault();
      } else if (!now.current.works && runs(town, e)) {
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
