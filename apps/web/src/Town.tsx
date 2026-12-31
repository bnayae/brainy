import type { MenuTopic } from "@brainy/game-sdk";
import {
  Action,
  Button,
  Frame,
  Help,
  Loading,
  Menu,
  SettingsButton,
  Stick,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import type { Files } from "@brainy/world/ahead";
import { has3D, Sound } from "@brainy/world/street";
import {
  carried,
  carry,
  type GlobeSays,
  pass,
  placeById,
  places,
  Town as Street,
  type Told,
  take,
  titles,
  views,
  waysFrom,
} from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";
import { type DialHandle, GlobeDial } from "./GlobeDial";
import { inGames } from "./games";
import type { Here } from "./WorldMap";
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
/** Which gate one comes out of: the one that leads to where one was, and for a game the one that leads into it. */
const gateOf = (from?: string) => Object.entries(inGames).find(([, game]) => game === from)?.[0] ?? from;

const where = (street: Street): Here => ({ ...street.at, run: (to) => street.goTo(to) });

/** A place of the world: one walks in it, and its gates lead to other places and to the games. */
export default function Town({
  id,
  from,
  topics,
  tips,
  character,
  paused,
  shut,
  closed,
  coming,
  files,
  go,
  onMap,
}: {
  id: string;
  /** The place or the game that one comes from. */
  from?: string;
  /** What the app adds to the menu. */
  topics: MenuTopic[];
  tips: boolean;
  character?: string | null;
  /** Something lies over the place, such as the map. */
  paused: boolean;
  /** What isn't ready for players, so no gate leads there. */
  shut: readonly string[];
  /** What isn't on this device yet: the gate is there, and it is closed for now. */
  closed(to: string): boolean;
  /** How far what comes is. */
  coming: { share: number; failed?: boolean };
  /** What a game behind a gate is made of, so that it can come ahead. */
  files(to: string): Promise<Files>;
  go(to: string): void;
  /** Opens the map: this place from above, or the world around it. */
  onMap(from: { from: "near" | "wide"; here?: Here }): void;
}) {
  const place = placeById(id) ?? places[0];
  const holder = useRef<HTMLDivElement>(null);
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [share, setShare] = useState(0);
  const [street, setStreet] = useState<Street | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [gate, setGate] = useState<string | null>(null);
  /** The picture of the place before covers this one, until it is ready. */
  const [covered] = useState(() => carried());
  /** The way that one goes, while the light covers it. */
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  const [menu, setMenu] = useState(false);
  /** Where the player runs to by itself. */
  const [trip, setTrip] = useState<string | null>(null);
  const [walked, setWalked] = useState(false);
  /** The closed gate that one stands at. */
  const [waits, setWaits] = useState<string | null>(null);
  /** What was touched, and the words it says. */
  const [told, setTold] = useState<Told | null>(null);
  /** Someone is at the globe: what it says, and what its button does. */
  const [globe, setGlobe] = useState<GlobeSays | null>(null);
  const dial = useRef<DialHandle>(null);
  const signs = useMenu(menu, () => setMenu(false));
  const help = useHelp();
  useBack(menu ? signs.steps : Number(help.open), () => (menu ? signs.back() : help.set(false)));
  // The microphone should hear who speaks, and not the street.
  const listens = !!signs.at.heard;
  useEffect(() => sound.hush(listens), [sound, listens]);
  useEffect(() => () => sound.close(), [sound]);

  const map = useRef(onMap);
  map.current = onMap;
  const enter = useRef(go);
  enter.current = go;
  const bar = useRef({ closed, files });
  bar.current = { closed, files };
  const first = useRef({ from: gateOf(from), character, shut });
  useEffect(() => {
    if (flat) return;
    const canvas = document.createElement("canvas");
    canvas.className = "tw-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    let mine: Street | undefined;
    let gone = false;
    take(holder.current);
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The place can't be shown:", why);
      setStreet(null);
      setFlat(true);
      pass();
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
        closed: (to) => bar.current.closed(to),
        onClosed: setWaits,
        files: (to) => bar.current.files(to),
        onThrough: (to, seen) => {
          if (!seen) return setLeaving({ go: () => enter.current(to) });
          carry(canvas, made);
          enter.current(to);
        },
        onTrip: setTrip,
        onSaid: setTold,
        onGlobe: setGlobe,
        onDial: (at) => dial.current?.put(at),
        onOut: () => map.current({ from: "wide", here: where(made) }),
        onLost: () => off("the graphics were taken away"),
      });
      mine = made;
      made.load().then(() => {
        if (gone) return;
        setStreet(made);
        pass();
      }, off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      // Its picture goes on, over the next place.
      if (carried(canvas)) return;
      mine?.dispose();
      canvas.remove();
    };
  }, [place, sound, flat]);

  // The map covers all of it, so nothing is drawn behind it.
  useEffect(() => street?.rest(paused), [street, paused]);

  // The light behind the closed gates gathers as the places come, and then they open.
  const barred = waysFrom(place.id).some(closed);
  const held = useRef(false);
  useEffect(() => {
    if (!street || !(barred || held.current)) return;
    held.current = barred;
    street.coming(coming.share);
  }, [street, barred, coming.share]);

  // Long enough to read it twice.
  useEffect(() => {
    if (!told) return;
    const late = setTimeout(() => street?.hush(), 9000);
    return () => clearTimeout(late);
  }, [told, street]);

  // Another one may be chosen in the settings at any time.
  useEffect(() => {
    if (street && first.current.character !== character) {
      first.current.character = character;
      void street.wear(character);
    }
  }, [street, character]);

  const atGlobe = !!globe;
  // Arrows or WASD to run, space or enter to go in.
  useEffect(() => {
    if (!street || menu || paused) return;
    const down = new Set<string>();
    // At the globe the arrows turn it, and the letters still walk.
    const globes: Record<string, () => void> = {
      ArrowLeft: () => street.spin(-15, true),
      ArrowRight: () => street.spin(15, true),
      ArrowUp: () => street.climb(6),
      ArrowDown: () => street.climb(-6),
    };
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
      if (atGlobe && globes[e.code]) {
        globes[e.code]?.();
        e.preventDefault();
      } else if (steps[e.code]) {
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
  }, [street, menu, paused, atGlobe]);

  const say = gate
    ? `כאן נכנסים אל ${titles[gate]}. לוחצים על השער, או פשוט רצים פנימה.`
    : walked
      ? "לוחצים על שלט, והדמות רצה לשם לבד."
      : "הולכים עם הג'ויסטיק או עם החצים, וגוררים כדי להסתכל מסביב.";
  return (
    <Frame
      title={place.title}
      full
      onMap={() => onMap({ from: "near", here: street ? where(street) : undefined })}
      aside={
        <>
          {globe && !menu && (
            <Help
              help={help}
              about={globe.asks?.id ?? ""}
              missed={!!globe.asks?.missed}
              hint={globe.asks && { more: globe.asks.hints > 0, go: () => street?.hint() }}
            />
          )}
          {!flat && <SettingsButton open={menu} onPress={() => setMenu(!menu)} />}
        </>
      }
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
          {!flat && !covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
        </div>
        {flat && (
          <section className="tw-flat" style={{ backgroundImage: `url(${views[place.id]})` }}>
            <div className="b-panel">
              <h2>לאן הולכים?</h2>
              {waysFrom(place.id)
                .filter((to) => !shut.includes(to))
                .map((to) => (
                  <Button key={to} look="quiet" disabled={closed(to)} onClick={() => go(to)}>
                    {titles[to]}
                  </Button>
                ))}
              <p className="b-note">העולם התלת-ממדי לא נפתח במכשיר הזה, אז עוברים מכאן.</p>
            </div>
          </section>
        )}
        {street && !menu && !paused && (
          <>
            <Stick
              onMove={(x, y) => {
                if (x || y) setWalked(true);
                street.steer(x, y);
              }}
            />
            {place.globe && <GlobeDial handle={dial} onSpin={(by, slowly) => street.spin(by, slowly)} />}
            {globe && (
              <Action
                name={globe.act === "back" ? "לחזור לגלובוס" : "לבחור את המדינה שבסימן"}
                ready
                onPress={() => street.enter()}
              >
                {/* A pin on the map, and the way back. */}
                <svg viewBox="0 0 24 24" aria-hidden="true" strokeWidth="1.7">
                  {globe.act === "back" ? (
                    <path d="M4 12h15M13 6l6 6-6 6" />
                  ) : (
                    <path d="M12 21.500s-6.500-6.300-6.500-11.200a6.500 6.500 0 0 1 13 0c0 4.900-6.500 11.200-6.500 11.200zM9.700 10.200a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0" />
                  )}
                </svg>
              </Action>
            )}
            {gate && !globe && (
              <Action name={`להיכנס אל ${titles[gate]}`} ready={!closed(gate)} onPress={() => street.enter()}>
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
            {waits && closed(waits) ? (
              <p className="tw-wait b-panel b-over">
                {coming.failed
                  ? `${titles[waits]}: צריך אינטרנט כדי להביא`
                  : `${titles[waits]} בדרך לכאן, ${Math.floor(coming.share * 100)}%`}
              </p>
            ) : (
              tips && !told && !globe && <Tip text={say} />
            )}
            {(globe ?? told) && (
              <p className="tw-told">
                <b>{(globe ?? told)?.name}</b>
                {(globe ?? told)?.text}
              </p>
            )}
          </>
        )}
        <p className="tw-said" role="status">
          {(globe ?? told)
            ? `${(globe ?? told)?.name} ${(globe ?? told)?.text}`
            : gate
              ? `השער אל ${titles[gate]}`
              : trip
                ? `רצים אל ${titles[trip]}`
                : ""}
        </p>
        {menu && (
          <Menu
            menu={signs}
            topics={signsOf(
              [
                soundTopic(loud, (on) => {
                  sound.on = on;
                  setLoud(on);
                }),
              ],
              topics,
              { close: () => setMenu(false), leave: (go) => setLeaving({ go }) },
            )}
          />
        )}
        {leaving && <Wash onDone={() => leaving.go()} />}
      </div>
    </Frame>
  );
}
