import { Loading } from "@brainy/ui";
import { Journey, journey } from "@brainy/world/journey";
import type { Sound } from "@brainy/world/street";
import { carried, type Door, pass, Town, take } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

/** Nothing else is reached from here: the journey has the street for itself, and the map leads everywhere. */
const shut = ["square", "chemistry", "rain", "journey"];
interface Told {
  onReady(town: Town | null, world: Journey | null): void;
  onPick(i: number): void;
  onDoor(door: Door | null): void;
  onThrough(to: string): void;
  /** This device can't show it. */
  onOff(): void;
}
/** The street of countries with the globe of the journey, behind everything else. */
export function World({
  character,
  calm,
  sound,
  ...told
}: Told & { character?: string; calm: boolean; sound: Sound }) {
  const holder = useRef<HTMLDivElement>(null);
  const world = useRef<Town | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef(told);
  now.current = told;
  const first = useRef({ character, calm, sound });
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.className = "wj-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    take(holder.current);
    let gone = false;
    let globe: Journey | null = null;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The journey can't be shown:", why);
      now.current.onReady(null, null);
      now.current.onOff();
      pass();
    };
    let town: Town | undefined;
    try {
      town = new Town(canvas, {
        ...first.current,
        place: journey,
        shut: shut.slice(1),
        home: "countries",
        adapt: true,
        live: (stage) => {
          globe = new Journey(stage, canvas.clientWidth < 700);
          return globe;
        },
        onProgress: setShare,
        onPick: (i) => now.current.onPick(i),
        onDoor: (door) => now.current.onDoor(door),
        onThrough: (to) => now.current.onThrough(to),
        onLost: () => off("the graphics were taken away"),
      });
      const mine = town;
      world.current = mine;
      // What is written on the globe is drawn once, and in the letters of the app.
      const letters = document.fonts?.load('700 40px "Rubik Variable"', "Aaא").catch(() => []);
      Promise.all([mine.load(), letters]).then(() => {
        if (gone) return;
        now.current.onReady(mine, globe);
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
    <div className="wj-world" ref={holder}>
      {!covered && share < 1 && <Loading share={share}>{journey.summary}</Loading>}
    </div>
  );
}
