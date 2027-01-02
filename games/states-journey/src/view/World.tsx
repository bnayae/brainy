import { Loading } from "@brainy/ui";
import { characterById } from "@brainy/world/characters/list";
import { arrange, states as place, States, spots, views } from "@brainy/world/states";
import type { Sound } from "@brainy/world/street";
import { carried, pass, Town, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

interface Told {
  onReady(town: Town | null, valley: States | null): void;
  onSpot(id: string | null): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The ledge over the valley in 3D, behind everything else. */
export function World({
  character,
  calm,
  sound,
  ...told
}: Told & { character?: string; calm: boolean; sound: Sound }) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Town | null>(null);
  const live = useRef<States | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "sj-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let valley: States | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The valley can't be shown:", why);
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
        opens: views.ledge,
        live: (stage) => {
          valley = new States(stage);
          valley.hears(first.current.sound);
          valley.rings.light(characterById(first.current.character).power.color);
          live.current = valley;
          return valley;
        },
        onProgress: setShare,
        onSpot: (id) => now.current.onSpot(id),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = town;
      world.current = mine;
      mine.load().then(() => {
        if (gone) return;
        now.current.onReady(mine, valley);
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
    <div className="sj-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
    </div>
  );
}
