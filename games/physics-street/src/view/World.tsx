import { Loading } from "@brainy/ui";
import { characterById } from "@brainy/world/characters/list";
import { arrange, Physics, physics as place, spots } from "@brainy/world/physics";
import type { Sound } from "@brainy/world/street";
import { carried, type Door, pass, Town, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";
import { DENSE } from "../logic";

interface Told {
  onReady(town: Town | null, orchard: Physics | null): void;
  onSpot(id: string | null): void;
  onDoor(door: Door | null): void;
  onThrough(to: string): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The orchard in 3D, behind everything else. */
export function World({
  character,
  from,
  home,
  shut,
  calm,
  sound,
  ...told
}: Told & {
  character?: string;
  /** One comes out of the gate that leads there. */
  from?: string;
  /** Where its gate leads. */
  home: string;
  /** Where its other gate leads, when one can't go there. */
  shut: readonly string[];
  calm: boolean;
  sound: Sound;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Town | null>(null);
  const live = useRef<Physics | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, from, home, shut, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "ps-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let orchard: Physics | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The orchard can't be shown:", why);
      now.current.onReady(null, null);
      now.current.onOff();
      pass();
    };
    // In a tall picture the circles stand closer.
    const fits = () => arrange(canvas.clientWidth < canvas.clientHeight);
    fits();
    const turns = new ResizeObserver(fits);
    turns.observe(canvas);
    const ruler = import("@brainy/world/physics/ruler");
    ruler.catch(() => undefined);
    let town: Town | undefined;
    try {
      town = new Town(canvas, {
        ...first.current,
        place,
        adapt: true,
        spots,
        live: async (stage) => {
          orchard = new Physics(stage, DENSE, (await ruler).Ruler);
          orchard.rings.light(characterById(first.current.character).power.color);
          live.current = orchard;
          return orchard;
        },
        onProgress: setShare,
        onSpot: (id) => now.current.onSpot(id),
        onDoor: (door) => now.current.onDoor(door),
        onThrough: (to) => now.current.onThrough(to),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = town;
      world.current = mine;
      mine.load().then(() => {
        if (gone) return;
        now.current.onReady(mine, orchard);
        pass();
      }, off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      turns.disconnect();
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
    live.current?.rings.light(characterById(character).power.color);
  }, [character]);
  return (
    <div className="ps-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
    </div>
  );
}
