import { useEffect, useRef } from "react";

/** What each key does to a rope: W and S the one in front, the arrows up and down the other one. */
const ropes: Record<string, ["jib" | "main", number]> = {
  KeyW: ["jib", 1],
  KeyS: ["jib", -1],
  ArrowUp: ["main", 1],
  ArrowDown: ["main", -1],
};
const arrows: Record<string, [x: number, z: number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** What the keyboard does. Space or enter is the button, and while one plans the arrows move the mark. */
export function useKeys(
  on: boolean,
  o: {
    plans: boolean;
    pull(which: "jib" | "main", by: 1 | -1): void;
    move(x: number, z: number): void;
    act(): void;
  },
) {
  const now = useRef(o);
  now.current = o;
  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const at = arrows[e.code];
      const rope = ropes[e.code];
      if (now.current.plans && at) now.current.move(...at);
      else if (!now.current.plans && rope) now.current.pull(rope[0], rope[1] as 1 | -1);
      else if (e.code === "Space" || e.code === "Enter") {
        if (e.repeat || (e.target instanceof Element && e.target.closest("button, a, input"))) return;
        now.current.act();
      } else return;
      e.preventDefault();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [on]);
}
