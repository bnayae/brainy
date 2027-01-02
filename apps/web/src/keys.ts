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

/**
 * Walking in a street from the keyboard: arrows or WASD to run, and enter for the action and to go in. The space bar jumps,
 * and the other moves have keys too (moves/keys.ts). `act`: what the action button does, when that isn't up to the street.
 */
export function useKeys(
  street: Town | null,
  on: boolean,
  atGlobe: boolean,
  onWalk: () => void,
  act?: () => void,
) {
  // Whoever holds the stick or a letter walks on, also when they come to the globe and go away from it.
  const now = useRef({ atGlobe, onWalk, act });
  now.current = { atGlobe, onWalk, act };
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
      } else if (now.current.atGlobe && e.code === "Space") {
        if (e.repeat || (e.target instanceof Element && e.target.closest("button, a, input"))) return;
        e.preventDefault();
        street.enter();
      } else if (runs(street, e)) {
        return;
      } else if (e.code === "Enter") {
        if (e.repeat || (e.target instanceof Element && e.target.closest("button, a, input"))) return;
        e.preventDefault();
        if (now.current.act) now.current.act();
        else street.enter();
      }
    };
    const release = (e: KeyboardEvent) => {
      runs(street, e);
      if (down.delete(e.code)) steer();
    };
    const blur = () => {
      down.clear();
      street.run(false);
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
      street.run(false);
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
