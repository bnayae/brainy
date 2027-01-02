import { Loading } from "@brainy/ui";
import type { Sound } from "@brainy/world/street";
import { carried, pass, take } from "@brainy/world/town";
import { vessel as place, type Told, type Turns, Vessel } from "@brainy/world/vessel";
import { useEffect, useRef, useState } from "react";
import type { Journey, Start } from "../logic";

interface Hears {
  onReady(vessel: Vessel | null): void;
  onTold(told: Told): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The vessels in 3D, behind everything else. Another journey is another one of these. */
export function World({
  turns,
  from,
  calm,
  sound,
  ...hears
}: Hears & { turns: Journey["turns"]; from?: Start; calm: boolean; sound: Sound }) {
  const holder = useRef<HTMLDivElement>(null);
  const [share, setShare] = useState(0);
  /** The picture of the place before covers this one, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(hears);
  now.current = hears;
  const first = useRef({ turns, from, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "vj-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let vessel: Vessel | undefined;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The vessels can't be shown:", why);
      now.current.onReady(null);
      now.current.onOff();
      pass();
    };
    try {
      const o = first.current;
      vessel = new Vessel(canvas, {
        ...o,
        turns: o.turns.map((t) => (t === "right" ? 1 : -1)) as unknown as Turns,
        onProgress: setShare,
        onTold: (t) => now.current.onTold(t),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = vessel;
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
      vessel?.dispose();
      canvas.remove();
      now.current.onReady(null);
    };
  }, []);
  return (
    <div className="vj-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.title}</Loading>}
    </div>
  );
}
