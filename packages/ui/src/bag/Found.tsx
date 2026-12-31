import type { FoundThing as Props } from "@brainy/game-sdk";
import { useEffect, useRef } from "react";
import "./bag.css";

/** What was found, in the world beside whoever found it, and on paper in the middle. A press opens the bag. */
export function FoundThing({ found, by, words, onPress }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let now: [number, number] | null = null;
    let next = 0;
    const step = () => {
      next = requestAnimationFrame(step);
      const { current: e } = button;
      const all = e?.offsetParent;
      if (!e || !all) return;
      const to = by?.beside() ?? [all.clientWidth / 2, all.clientHeight / 2];
      const [w, h] = [e.offsetWidth, e.offsetHeight];
      // All of it is seen, and it isn't under the words.
      const end = document.querySelector(words)?.getBoundingClientRect().bottom;
      const low = end ? end - all.getBoundingClientRect().top + 8 : all.clientHeight < 480 ? 96 : 250;
      const y = Math.min(all.clientHeight - h - 16, Math.max(low, to[1] - h));
      // With no room over the head it is at its side, and never on the face.
      const side = y > to[1] - h + 4 ? w / 2 + 12 : 0;
      const x = Math.min(all.clientWidth - w / 2 - 8, Math.max(w / 2 + 8, to[0] + side));
      now = now ? [now[0] + (x - now[0]) * 0.12, now[1] + (y - now[1]) * 0.12] : [x, y];
      e.style.transform = `translate(${now[0].toFixed(1)}px, ${now[1].toFixed(1)}px) translateX(-50%)`;
    };
    step();
    return () => cancelAnimationFrame(next);
  }, [by, words]);
  return (
    <button type="button" className="b-found b-over" ref={button} onClick={onPress}>
      <span className="b-bag-thing">
        <img src={found.picture} alt="" />
      </span>
      <b>{found.say}</b>
    </button>
  );
}
