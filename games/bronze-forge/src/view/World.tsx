import { Loading } from "@brainy/ui";
import { Forge, forge as place, spots } from "@brainy/world/forge";
import type { Sound } from "@brainy/world/street";
import { carried, type Door, pass, Town, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

interface Told {
  onReady(town: Town | null, forge: Forge | null): void;
  onSpot(id: string | null): void;
  onDoor(door: Door | null): void;
  onPick(i: number): void;
  onAway(): void;
  onAside(side: "left" | "right" | null): void;
  onThrough(to: string): void;
  onTrip(to: string | null): void;
  /** Whether what leads on from here may show itself now. */
  grows(): boolean;
  /** What leads there isn't on this device yet. */
  closed(to: string): boolean;
  /** This device can't show it. */
  onOff(): void;
}
/** The forge in 3D, behind everything else. */
export function World({
  character,
  from,
  calm,
  sound,
  shut,
  ...told
}: Told & {
  character?: string;
  /** One comes out of the gate that leads there. */
  from?: string;
  calm: boolean;
  sound: Sound;
  /** The places that one can't go to from here now. */
  shut?: readonly string[];
}) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Town | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, from, calm, sound, shut });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "bf-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let forge: Forge | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The forge can't be shown:", why);
      now.current.onReady(null, null);
      now.current.onOff();
      pass();
    };
    let town: Town | undefined;
    try {
      town = new Town(canvas, {
        ...first.current,
        place,
        adapt: true,
        spots,
        live: (stage) => {
          forge = new Forge(stage);
          return forge;
        },
        onProgress: setShare,
        onSpot: (id) => now.current.onSpot(id),
        onDoor: (door) => now.current.onDoor(door),
        onPick: (i) => now.current.onPick(i),
        onAway: () => now.current.onAway(),
        onAside: (side) => now.current.onAside(side),
        onThrough: (to) => now.current.onThrough(to),
        onTrip: (to) => now.current.onTrip(to),
        closed: (to) => now.current.closed(to),
        grows: () => now.current.grows(),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = town;
      world.current = mine;
      mine.load().then(() => {
        if (gone) return;
        now.current.onReady(mine, forge);
        pass();
      }, off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      world.current = null;
      town?.dispose();
      canvas.remove();
      now.current.onReady(null, null);
    };
  }, []);
  const plays = useRef(character);
  useEffect(() => {
    if (plays.current === character) return;
    plays.current = character;
    void world.current?.wear(character);
  }, [character]);
  return (
    <div className="bf-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
    </div>
  );
}
