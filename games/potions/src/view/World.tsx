import { Loading } from "@brainy/ui";
import { Room } from "@brainy/world/potions";
import type { Sound } from "@brainy/world/street";
import { carried, pass, take } from "@brainy/world/town/onward";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Scene } from "./scene";

interface Told {
  onReady(room: Room | null): void;
  onSpot(place: number | null): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The room in 3D, and over it whatever belongs to a place in it. */
export function World({
  character,
  calm,
  sound,
  scene,
  children,
  ...told
}: Told & { character?: string; calm: boolean; sound: Sound; scene: Scene; children?: ReactNode }) {
  const holder = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const world = useRef<Room | null>(null);
  const [share, setShare] = useState(0);
  const [here, setHere] = useState(false);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "po-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.prepend(canvas);
    take(holder.current);
    let gone = false;
    let spot: number | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The room can't be shown:", why);
      now.current.onReady(null);
      now.current.onOff();
      pass();
    };
    let room: Room | undefined;
    try {
      room = new Room(canvas, {
        ...first.current,
        adapt: true,
        onProgress: setShare,
        onTick(dt) {
          scene.tick(dt);
          const at = room?.places.stands ?? null;
          if (at === spot) return;
          spot = at;
          now.current.onSpot(at);
        },
        onDrawn() {
          // What belongs to a place goes along with it, also while one looks closer.
          for (const el of over.current?.querySelectorAll<HTMLElement>("[data-at]") ?? []) {
            const [x = 0, y = 0, z = 0] = (el.dataset.at ?? "").split(" ").map(Number);
            const p = room?.seen(x, y, z);
            if (!p) continue;
            el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
            // Until it has its place nobody sees it.
            el.style.visibility = "visible";
          }
        },
        onLost: () => off("the graphics were taken away"),
      });
      const mine = room;
      world.current = mine;
      mine.load().then(() => {
        if (gone) return;
        setHere(true);
        now.current.onReady(mine);
        pass();
      }, off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      world.current = null;
      room?.dispose();
      canvas.remove();
      now.current.onReady(null);
    };
  }, [scene]);
  const plays = useRef(character);
  useEffect(() => {
    if (plays.current === character) return;
    plays.current = character;
    void world.current?.wear(character);
  }, [character]);
  return (
    <div className="po-world" ref={holder}>
      <div className="po-over b-over" ref={over}>
        {here && children}
      </div>
      {!covered && !here && <Loading share={share}>שיקויים, והמדע שמאחורי הקסם</Loading>}
    </div>
  );
}
/** A place in the room, for whatever goes along with it. */
export const placed = ([x, y, z]: readonly [number, number, number]) => `${x} ${y} ${z}`;
