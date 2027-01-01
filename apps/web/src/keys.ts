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
/** At the globe the arrows look further to their side, plus and minus come nearer and go back, and the letters walk. */
const globes: Record<string, (street: Town) => void> = {
  ArrowLeft: (s) => s.spin(15, true),
  ArrowRight: (s) => s.spin(-15, true),
  ArrowUp: (s) => s.climb(12),
  ArrowDown: (s) => s.climb(-12),
  "+": (s) => s.zoom(1),
  "=": (s) => s.zoom(1),
  "-": (s) => s.zoom(-1),
  _: (s) => s.zoom(-1),
};

/** Walking in a street from the keyboard: arrows or WASD to run, space or enter to go in. */
export function useKeys(street: Town | null, on: boolean, atGlobe: boolean, onWalk: () => void) {
  // Whoever holds the stick or a letter walks on, also when they come to the globe and go away from it.
  const now = useRef({ atGlobe, onWalk });
  now.current = { atGlobe, onWalk };
  /** What is held down, and what to do when that changes. */
  const held = useRef<{ down: Set<string>; steer(): void } | null>(null);
  useEffect(() => {
    if (!street || !on) return;
    const down = new Set<string>();
    const steer = () => {
      let [x, y] = [0, 0];
      for (const k of down) {
        x += steps[k]?.[0] ?? 0;
        y += steps[k]?.[1] ?? 0;
      }
      if (x || y) now.current.onWalk();
      street.steer(x, y);
    };
    held.current = { down, steer };
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const globe = now.current.atGlobe ? (globes[e.code] ?? globes[e.key]) : undefined;
      if (globe) {
        globe(street);
        e.preventDefault();
      } else if (steps[e.code]) {
        down.add(e.code);
        steer();
        e.preventDefault();
      } else if (e.code === "Space" || e.code === "Enter") {
        if (e.repeat || (e.target instanceof Element && e.target.closest("button, a, input"))) return;
        e.preventDefault();
        street.enter();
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
      held.current = null;
      removeEventListener("keydown", press);
      removeEventListener("keyup", release);
      removeEventListener("blur", blur);
      street.steer(0, 0);
    };
  }, [street, on]);
  // From here on an arrow turns the globe, so one that is held walks no more.
  useEffect(() => {
    const keys = held.current;
    if (!atGlobe || !keys) return;
    const arrows = [...keys.down].filter((k) => globes[k]);
    for (const k of arrows) keys.down.delete(k);
    if (arrows.length) keys.steer();
  }, [atGlobe]);
}
