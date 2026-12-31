import type { GameProps } from "@brainy/game-sdk";
import { Loading } from "@brainy/ui";
import type { Sound } from "@brainy/world/street";
import { type Pad, Yard, type YardOptions } from "@brainy/world/yard";
import { type ReactNode, useEffect, useRef, useState } from "react";

/** The place in 3D, behind everything else. `onReady` gives it, and null when it goes. */
export function World({
  site,
  look,
  character,
  calm,
  sound,
  arrive,
  sign,
  onReady,
  onPick,
  onEnter,
  onStep,
  onOff,
  children,
}: {
  site: YardOptions["site"];
  look: GameProps<never>["look"];
  /** Who plays. Another one comes to the same place, and nothing starts over. */
  character?: string;
  calm: boolean;
  sound: Sound;
  /** One just came from another place. It is asked once. */
  arrive: YardOptions["arrive"];
  /** The words on the sign to another place, when there is one. */
  sign?: string;
  onReady(yard: Yard | null): void;
  onPick(pad: Pad): void;
  onEnter(): void;
  /** The explorer walks over a tile of the floor. */
  onStep(x: number, y: number): void;
  /** This device can't show it. */
  onOff(): void;
  /** Said while it is being built. */
  children?: ReactNode;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Yard | null>(null);
  const [share, setShare] = useState(0);
  const now = useRef({ onReady, onPick, onEnter, onStep, onOff });
  now.current = { onReady, onPick, onEnter, onStep, onOff };
  // The look and the wish for less motion are fixed: another look is another world.
  const first = useRef({ site, look, character, calm, sound, arrive, sign });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "ga-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    let yard: Yard | undefined;
    let gone = false;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The place can't be shown:", why);
      now.current.onReady(null);
      now.current.onOff();
    };
    try {
      yard = new Yard(canvas, {
        ...first.current,
        onProgress: setShare,
        onPick: (pad) => now.current.onPick(pad),
        onEnter: () => now.current.onEnter(),
        onStep: (x, y) => now.current.onStep(x, y),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = yard;
      world.current = mine;
      mine.load().then(() => !gone && now.current.onReady(mine), off);
    } catch (e) {
      // After the effect, so that the screen isn't changed while it is being put up.
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      world.current = null;
      yard?.dispose();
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
    <div className="ga-world" ref={holder}>
      {share < 1 && <Loading share={share}>{children}</Loading>}
    </div>
  );
}
