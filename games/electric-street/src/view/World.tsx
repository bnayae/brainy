import { Loading } from "@brainy/ui";
import { characterById } from "@brainy/world/characters/list";
import { Electric, type Hears, electric as place, spots } from "@brainy/world/electric";
import type { Sound } from "@brainy/world/street";
import { carried, type Door, pass, Town, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

interface Told extends Hears {
  onReady(town: Town | null, street: Electric | null): void;
  onSpot(id: string | null): void;
  /** Somebody came to one of the circles that one chooses from, or left it: then -1. */
  onPick(i: number): void;
  onDoor(door: Door | null): void;
  onThrough(to: string): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The street in 3D, behind everything else. */
export function World({
  character,
  from,
  home,
  calm,
  sound,
  ...told
}: Told & {
  character?: string;
  /** One comes out of the gate that leads there. */
  from?: string;
  /** Where its gate leads. */
  home: string;
  calm: boolean;
  sound: Sound;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Town | null>(null);
  const live = useRef<Electric | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, from, home, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "es-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let street: Electric | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The street can't be shown:", why);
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
          street = new Electric(stage, {
            onTouch: (closed) => now.current.onTouch?.(closed),
            onLamp: (i) => now.current.onLamp?.(i),
            onDone: () => now.current.onDone?.(),
          });
          street.rings.light(characterById(first.current.character).power.color);
          live.current = street;
          return street;
        },
        onProgress: setShare,
        onSpot: (id) => now.current.onSpot(id),
        onPick: (i) => now.current.onPick(i),
        onDoor: (door) => now.current.onDoor(door),
        onThrough: (to) => now.current.onThrough(to),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = town;
      world.current = mine;
      mine.load().then(() => {
        if (gone) return;
        now.current.onReady(mine, street);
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
    live.current?.rings.light(characterById(character).power.color);
  }, [character]);
  return (
    <div className="es-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
    </div>
  );
}
