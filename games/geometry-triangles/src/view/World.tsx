import type { GameProps } from "@brainy/game-sdk";
import { Loading } from "@brainy/ui";
import { rooftops, type Sound, Street } from "@brainy/world/street";
import { type ReactNode, useEffect, useRef, useState } from "react";

/** The street in 3D, behind everything else. `onReady` gives it, and null when it goes. */
export function World({
  look,
  character,
  calm,
  sound,
  onReady,
  onPick,
  onEnter,
  onTouch,
  onOff,
  gate,
  arrive,
  onGate,
  onThrough,
  children,
}: {
  look: GameProps<never>["look"];
  /** Who plays. Another one comes to the same place, and nothing starts over. */
  character?: string;
  calm: boolean;
  sound: Sound;
  onReady(street: Street | null): void;
  onPick(index: number): void;
  /** The explorer came into the circle of a thing. */
  onEnter(): void;
  /** The explorer ran up to a thing and touches it. */
  onTouch(index: number): void;
  /** This device can't show it. */
  onOff(): void;
  /** There is another place to go to, and one just came from there. Both are asked once. */
  gate: boolean;
  arrive: boolean;
  /** The explorer came to the gate or left it, and walked through it. */
  onGate(there: boolean): void;
  onThrough(): void;
  /** Said while it is being built. */
  children?: ReactNode;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Street | null>(null);
  const [share, setShare] = useState(0);
  const now = useRef({ onReady, onPick, onEnter, onTouch, onOff, onGate, onThrough });
  now.current = { onReady, onPick, onEnter, onTouch, onOff, onGate, onThrough };
  // The look and the wish for less motion are fixed: another look is another street.
  const first = useRef({ look, character, calm, sound, gate, arrive });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "gt-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    let street: Street | undefined;
    let gone = false;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The street can't be shown:", why);
      now.current.onReady(null);
      now.current.onOff();
    };
    try {
      street = new Street(canvas, {
        ...first.current,
        scenery: rooftops,
        adapt: true,
        onProgress: setShare,
        onPick: (i) => now.current.onPick(i),
        onEnter: () => now.current.onEnter(),
        onTouch: (i) => now.current.onTouch(i),
        onGate: (there) => now.current.onGate(there),
        onThrough: () => now.current.onThrough(),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = street;
      world.current = mine;
      mine.load().then(() => !gone && now.current.onReady(mine), off);
    } catch (e) {
      // After the effect, so that the screen isn't changed while it is being put up.
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      world.current = null;
      street?.dispose();
      canvas.remove();
      now.current.onReady(null);
      now.current.onGate(false);
    };
  }, []);
  const plays = useRef(character);
  useEffect(() => {
    if (plays.current === character) return;
    plays.current = character;
    void world.current?.wear(character);
  }, [character]);
  return (
    <div className="gt-world" ref={holder}>
      {share < 1 && <Loading share={share}>{children}</Loading>}
    </div>
  );
}
