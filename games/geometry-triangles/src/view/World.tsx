import type { GameProps } from "@brainy/game-sdk";
import { rooftops, type Sound, Street } from "@brainy/world/street";
import { type ReactNode, useEffect, useRef, useState } from "react";

/** The street in 3D, behind everything else. `onReady` gives it, and null when it goes. */
export function World({
  look,
  calm,
  sound,
  onReady,
  onPick,
  onEnter,
  onTouch,
  onOff,
  children,
}: {
  look: GameProps<never>["look"];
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
  children?: ReactNode;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [share, setShare] = useState(0);
  const now = useRef({ onReady, onPick, onEnter, onTouch, onOff });
  now.current = { onReady, onPick, onEnter, onTouch, onOff };
  // The look and the wish for less motion are fixed while a game is open.
  const first = useRef({ look, calm, sound });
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
        onLost: () => off("the graphics were taken away"),
      });
      const mine = street;
      mine.load().then(() => !gone && now.current.onReady(mine), off);
    } catch (e) {
      // After the effect, so that the screen isn't changed while it is being put up.
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      street?.dispose();
      canvas.remove();
      now.current.onReady(null);
    };
  }, []);
  return (
    <div className="gt-world" ref={holder}>
      {share < 1 && (
        <div className="gt-loading" role="status">
          <div className="b-panel">
            <p>בונים את הרחוב…</p>
            <progress value={share} max={1} />
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
