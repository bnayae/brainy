import { Loading } from "@brainy/ui";
import { arrange, rain as place, Rain, spots } from "@brainy/world/rain";
import type { Sound } from "@brainy/world/street";
import { carried, type Door, pass, Town, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

interface Told {
  onReady(town: Town | null, rain: Rain | null): void;
  onSpot(id: string | null): void;
  onDoor(door: Door | null): void;
  onThrough(to: string): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The bay in 3D, behind everything else. */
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
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, from, home, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "rc-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let rain: Rain | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The bay can't be shown:", why);
      now.current.onReady(null, null);
      now.current.onOff();
      pass();
    };
    // In a tall picture the circles stand closer, and what is in the sky too.
    const fits = () => {
      const tall = canvas.clientWidth < canvas.clientHeight;
      arrange(tall);
      rain?.arrange(tall);
    };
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
          rain = new Rain(stage);
          fits();
          return rain;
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
        now.current.onReady(mine, rain);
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
  }, [character]);
  return (
    <div className="rc-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
    </div>
  );
}
