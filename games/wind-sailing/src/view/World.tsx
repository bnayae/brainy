import { Loading } from "@brainy/ui";
import { Sailing, type Spot } from "@brainy/world/sea";
import type { Sound } from "@brainy/world/street";
import { carried, pass, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

interface Told {
  onReady(sea: Sailing | null): void;
  onTick(dt: number): void;
  onDrawn(): void;
  onWater(at: Spot): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The sea in 3D, behind everything else. */
export function World({
  character,
  calm,
  sound,
  name,
  ...told
}: Told & { character?: string; calm: boolean; sound: Sound; name: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Sailing | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "ws-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The sea can't be shown:", why);
      now.current.onReady(null);
      now.current.onOff();
      pass();
    };
    let sea: Sailing | undefined;
    try {
      sea = new Sailing(canvas, {
        ...first.current,
        adapt: true,
        onProgress: setShare,
        onTick: (dt) => now.current.onTick(dt),
        onDrawn: () => now.current.onDrawn(),
        onWater: (at) => now.current.onWater(at),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = sea;
      world.current = mine;
      mine.load().then(() => {
        if (gone) return;
        now.current.onReady(mine);
        pass();
      }, off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      world.current = null;
      sea?.dispose();
      canvas.remove();
      now.current.onReady(null);
    };
  }, []);
  const plays = useRef(character);
  useEffect(() => {
    if (plays.current === character) return;
    plays.current = character;
    void world.current?.wear(character);
  }, [character]);
  return (
    <div className="ws-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{name}</Loading>}
    </div>
  );
}
