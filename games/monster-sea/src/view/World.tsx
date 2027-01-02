import { Loading } from "@brainy/ui";
import { sea as place, Sea } from "@brainy/world/sea";
import type { Sound } from "@brainy/world/street";
import { carried, pass, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

interface Told {
  onReady(sea: Sea | null): void;
  onTick(dt: number): void;
  onHand(): void;
  onHers(): void;
  onReach(): void;
  onHead(i: number): void;
  onRound(by: number | null): void;
  onNear(near: boolean): void;
  onMoored(): void;
  onInto(): void;
  onDrawn(): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The sea in 3D, behind everything else. */
export function World({
  character,
  calm,
  sound,
  leads,
  ...told
}: Told & {
  character?: string;
  calm: boolean;
  sound: Sound;
  /** Where the other boat leads. Without it none lies here. */
  leads?: string;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Sea | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, calm, sound, leads, enters: covered });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "ms-canvas";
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
    let sea: Sea | undefined;
    try {
      sea = new Sea(canvas, {
        ...first.current,
        adapt: true,
        onProgress: setShare,
        onTick: (dt) => now.current.onTick(dt),
        onHand: () => now.current.onHand(),
        onHers: () => now.current.onHers(),
        onReach: () => now.current.onReach(),
        onHead: (i) => now.current.onHead(i),
        onRound: (by) => now.current.onRound(by),
        onNear: (near) => now.current.onNear(near),
        onMoored: () => now.current.onMoored(),
        onInto: () => now.current.onInto(),
        onDrawn: () => now.current.onDrawn(),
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
    <div className="ms-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
    </div>
  );
}
