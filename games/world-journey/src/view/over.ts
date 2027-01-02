import type { Town } from "@brainy/world/town";
import { type RefObject, useEffect } from "react";
import type { Scene } from "./scene";

/** What stands over the picture: what is asked, and everything that is pressed. */
const OVER =
  ".wj-ask h2, .wj-ask p, .wj-ask .b-steps, .tw-points > div, header button, .b-action, .b-next button, .b-stick, .b-amount, .b-door";
/** Pixels: whatever moved less than this is where it was. */
const SAME = 4;

/** Tells the scene where the page has something, whenever that changes. */
export function useOver(root: RefObject<HTMLElement | null>, scene: Scene, town: Town | null) {
  useEffect(() => {
    const all = root.current;
    if (!town || !all) return;
    let was = "";
    const look = () => {
      const from = all.getBoundingClientRect();
      const boxes = [...all.querySelectorAll(OVER)].flatMap((e) => {
        const b = e.getBoundingClientRect();
        if (!b.width) return [];
        const [x, y] = [b.left - from.left + b.width / 2, b.top - from.top + b.height / 2];
        return [{ x, y, wide: b.width, high: b.height }];
      });
      const now = boxes.map((b) => [b.x, b.y, b.wide, b.high].map((v) => Math.round(v / SAME))).join();
      if (now === was) return;
      was = now;
      scene.shut(boxes);
    };
    const changes = new MutationObserver(look);
    changes.observe(all, { childList: true, subtree: true, characterData: true });
    addEventListener("resize", look);
    look();
    return () => {
      changes.disconnect();
      removeEventListener("resize", look);
    };
  }, [root, scene, town]);
}
