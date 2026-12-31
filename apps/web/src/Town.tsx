import {
  Action,
  Button,
  Choices,
  Frame,
  Loading,
  SettingsButton,
  Stick,
  Tip,
  useBack,
  Wash,
} from "@brainy/ui";
import { has3D, Sound } from "@brainy/world/street";
import { placeById, places, Town as Street, titles, views, waysFrom } from "@brainy/world/town";
import { type ReactNode, useEffect, useRef, useState } from "react";
import "./town.css";

const steps: Record<string, [x: number, y: number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  KeyD: [1, 0],
  KeyA: [-1, 0],
  KeyW: [0, 1],
  KeyS: [0, -1],
};
/** One is always the way in: the games of a place count as the place. */
const gateOf = (from?: string) => (from?.startsWith("geometry") ? "geometry" : from);

/** A place of the world: one walks in it, and its gates lead to other places and to the games. */
export default function Town({
  id,
  from,
  settings,
  tips,
  character,
  go,
  onBack,
}: {
  id: string;
  /** The place or the game that one comes from. */
  from?: string;
  /** What holds for the whole app: its part of the settings. */
  settings: ReactNode;
  tips: boolean;
  character?: string | null;
  go(to: string): void;
  onBack?: () => void;
}) {
  const place = placeById(id) ?? places[0];
  const holder = useRef<HTMLDivElement>(null);
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [share, setShare] = useState(0);
  const [street, setStreet] = useState<Street | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [gate, setGate] = useState<string | null>(null);
  const [through, setThrough] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [walked, setWalked] = useState(false);
  useBack(menu, () => setMenu(false));
  useEffect(() => () => sound.close(), [sound]);

  const first = useRef({ from: gateOf(from), character });
  useEffect(() => {
    if (flat) return;
    const canvas = document.createElement("canvas");
    canvas.className = "tw-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    let mine: Street | undefined;
    let gone = false;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The place can't be shown:", why);
      setStreet(null);
      setFlat(true);
    };
    try {
      const made = new Street(canvas, {
        ...first.current,
        place,
        sound,
        calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
        adapt: true,
        onProgress: setShare,
        onGate: setGate,
        onThrough: setThrough,
        onLost: () => off("the graphics were taken away"),
      });
      mine = made;
      made.load().then(() => !gone && setStreet(made), off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      mine?.dispose();
      canvas.remove();
    };
  }, [place, sound, flat]);

  // Arrows or WASD to run, space or enter to go in.
  useEffect(() => {
    if (!street || menu) return;
    const down = new Set<string>();
    const steer = () => {
      let [x, y] = [0, 0];
      for (const k of down) {
        x += steps[k]?.[0] ?? 0;
        y += steps[k]?.[1] ?? 0;
      }
      if (x || y) setWalked(true);
      street.steer(x, y);
    };
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (steps[e.code]) {
        down.add(e.code);
        steer();
        e.preventDefault();
      } else if (e.code === "Space" || e.code === "Enter") {
        if (e.repeat || (e.target instanceof Element && e.target.closest("button, a, input"))) return;
        e.preventDefault();
        street.enter();
      }
    };
    const off = (e: KeyboardEvent) => {
      if (down.delete(e.code)) steer();
    };
    const blur = () => {
      down.clear();
      steer();
    };
    addEventListener("keydown", on);
    addEventListener("keyup", off);
    addEventListener("blur", blur);
    return () => {
      removeEventListener("keydown", on);
      removeEventListener("keyup", off);
      removeEventListener("blur", blur);
      street.steer(0, 0);
    };
  }, [street, menu]);

  const say = gate
    ? `כאן נכנסים אל ${titles[gate]}. לוחצים על השער, או פשוט רצים פנימה.`
    : walked
      ? "כל שער מוביל למקום אחר. נעמדים בעיגול שלפניו."
      : "הולכים עם הג'ויסטיק או עם החצים, וגוררים כדי להסתכל מסביב.";
  return (
    <Frame
      title={place.title}
      full
      onBack={menu ? () => setMenu(false) : onBack}
      aside={!flat && <SettingsButton open={menu} onPress={() => setMenu(!menu)} />}
    >
      {/* Sound may start only after a touch or a key, wherever it is. */}
      <div
        className="tw"
        data-menu={menu || undefined}
        onPointerDownCapture={() => {
          sound.wake();
          sound.quiet(false);
        }}
      >
        <div className="tw-world" ref={holder}>
          {!flat && share < 1 && <Loading share={share}>{place.summary}</Loading>}
        </div>
        {flat && (
          <section className="tw-flat" style={{ backgroundImage: `url(${views[place.id]})` }}>
            <div className="b-panel">
              <h2>לאן הולכים?</h2>
              {waysFrom(place.id).map((to) => (
                <Button key={to} onClick={() => go(to)}>
                  {titles[to]}
                </Button>
              ))}
              <p className="b-note">העולם התלת-ממדי לא נפתח במכשיר הזה, אז עוברים מכאן.</p>
            </div>
          </section>
        )}
        {street && !menu && (
          <>
            <Stick
              onMove={(x, y) => {
                if (x || y) setWalked(true);
                street.steer(x, y);
              }}
            />
            {gate && (
              <Action name={`להיכנס אל ${titles[gate]}`} ready onPress={() => street.enter()}>
                {/* The ring of a gate, and the way into it. */}
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    strokeWidth="3.4"
                    d="M30.500 41.500C38 38.500 42 31.500 42 23.500 42 13 34.500 5.500 25.500 5.500c-4 0-7.500 1.500-10.300 4"
                  />
                  <path strokeWidth="3.4" d="M5 25h21M18.500 17l8 8-8 8" />
                </svg>
              </Action>
            )}
            {tips && <Tip text={say} />}
          </>
        )}
        <p className="tw-said" role="status">
          {gate ? `השער אל ${titles[gate]}` : ""}
        </p>
        {menu && (
          <section className="tw-menu" aria-label="הגדרות">
            <div className="b-panel">
              <Choices title="צליל">
                {[true, false].map((on) => (
                  <Button
                    key={`${on}`}
                    look="quiet"
                    aria-pressed={loud === on}
                    onClick={() => {
                      sound.on = on;
                      setLoud(on);
                    }}
                  >
                    {on ? "פועל" : "הכול כבוי"}
                  </Button>
                ))}
              </Choices>
              {settings}
            </div>
          </section>
        )}
        {through && <Wash onDone={() => go(through)} />}
      </div>
    </Frame>
  );
}
