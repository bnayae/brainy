import { Loading } from "@brainy/ui";
import { characterById } from "@brainy/world/characters/list";
import { arrange, Mine, mine as place, spots } from "@brainy/world/mine";
import type { Sound } from "@brainy/world/street";
import { carried, type Door, pass, Town, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

interface Told {
  onReady(town: Town | null, pit: Mine | null): void;
  onSpot(id: string | null): void;
  /** Somebody is at the lift that leads up. */
  onDoor(door: Door | null): void;
  onThrough(to: string): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The mine in 3D, behind everything else. */
export function World({
  character,
  calm,
  sound,
  ...told
}: Told & {
  character?: string;
  calm: boolean;
  sound: Sound;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Town | null>(null);
  const live = useRef<Mine | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "mi-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let pit: Mine | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The mine can't be shown:", why);
      now.current.onReady(null, null);
      now.current.onOff();
      pass();
    };
    // In a tall picture the circles stand closer.
    const fits = () => arrange(canvas.clientWidth < canvas.clientHeight);
    fits();
    const turns = new ResizeObserver(fits);
    turns.observe(canvas);
    let town: Town | undefined;
    try {
      town = new Town(canvas, {
        ...first.current,
        place,
        adapt: true,
        spots,
        live: (stage) => {
          pit = new Mine(stage, () => first.current.sound.mixer);
          pit.plays = () => characterById(first.current.character).id;
          pit.rings.light(characterById(first.current.character).power.color);
          live.current = pit;
          return pit;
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
        now.current.onReady(mine, pit);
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
    <div className="mi-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
    </div>
  );
}
