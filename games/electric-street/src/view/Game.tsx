import type { GameProps } from "@brainy/game-sdk";
import {
  Action,
  Button,
  Door,
  Frame,
  Help,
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
import { type Electric, electric, views } from "@brainy/world/electric";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { placeById, titles } from "@brainy/world/town/places";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Round, Session, soFar } from "../logic";
import { useKeys } from "./keys";
import { Guide } from "./Pages";
import { Drawn, lines } from "./signs";
import { World } from "./World";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [electric.file, ...Object.values(electric.pictures)];

/** The street that it is in, for whoever comes from nowhere. */
const HOME = "square";

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: { session?: Session; now?: Pick<GameProps<Round>, "onFinish" | "onMoment"> } = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.session = undefined;
};

export default function Game({
  content,
  character,
  onFinish,
  onLeave,
  onMoment,
  topics,
  tips,
  ways,
  from,
  onMap,
  covered,
}: GameProps<Round>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      rounds: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [town, setTown] = useState<Town | null>(null);
  const street = useRef<Electric | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<string | null>(null);
  const [door, setDoor] = useState<At | null>(null);
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  useEffect(() => () => sound.close(), [sound]);
  // While the map lies over it all of it stands still.
  useEffect(() => {
    town?.rest(!!covered);
    sound.quiet(!!covered);
  }, [town, sound, covered]);
  // Without the 3D the light is there at once.
  useEffect(() => {
    if (flat && state.closed) session.arrived();
  }, [flat, state.closed, session]);
  const ready = useCallback(
    (t: Town | null, s: Electric | null) => {
      street.current = s;
      setTown(t);
      if (!t || !s) return;
      // Whoever comes back finds the street as it was left.
      const { closed } = session.state;
      s.put(closed);
      if (closed) session.arrived();
      t.over(s.works);
    },
    [session],
  );

  const came = ways?.find((w) => placeById(w.id));
  const home = came?.id ?? HOME;
  // "אל הכיכר" in one word is "לכיכר".
  const homeward = `ל${(titles[home] ?? "").replace(/^ה/, "")}`;
  const out = came?.go ?? onLeave;
  const { closed } = state;
  const at = spot === "switch";
  /** At the switch the camera shows the circuit, and the street once the light is on its way there. */
  const looks = useRef(0);
  const look = useCallback((t: Town | null, view: keyof typeof views | null) => {
    clearTimeout(looks.current);
    t?.look(view && views[view], "switch");
  }, []);
  useEffect(() => () => clearTimeout(looks.current), []);
  const press = useCallback(() => {
    session.press();
    const on = session.state.closed;
    look(town, "circuit");
    // The hand is on the switch only once the feet have come there.
    const since = performance.now();
    const moves = () => {
      if (!town || town.stands || performance.now() - since > 1600) return street.current?.press(on);
      looks.current = window.setTimeout(moves, 40);
    };
    moves();
  }, [session, town, look]);
  const act = useCallback(() => {
    if (at || flat) return press();
    town?.goIn();
  }, [at, flat, press, town]);
  const over = menu || guide;
  const walks = !!town && !over && !covered;
  const walk = useCallback(() => {
    help.set(false);
    street.current?.lets();
    look(town, null);
  }, [help.set, town, look]);
  useKeys(town, walks, act, walk);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(guide);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
  };
  // Whoever goes away takes no steps along, so that the way back leads here and not into them.
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const { title, more } = session.told;
  const does = closed ? "לפתוח את המפסק" : "לסגור את המפסק";
  const say = at
    ? `הכפתור מימין: ${does}.`
    : door
      ? `כאן חוזרים ${homeward}.`
      : "הולכים אל העיגול שליד הקיר.";
  const mid = state.done
    ? undefined
    : { title, drawing: <Drawn d={lines.ring} />, help: () => setGuide(true) };
  const shows = (!!town || flat) && !over;

  return (
    <div className="es-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title={content.title}
        full
        onMap={onMap && (() => onMap(mid))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${closed} ${state.lit}`}
              missed={false}
              so={soFar(state)}
              hint={session.hints && { more: false, go: () => session.hint() }}
              steps={{ name: "מה זה מעגל חשמלי?", go: () => setGuide(true) }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="es" data-menu={menu || undefined}>
          {flat ? (
            <div className="es-flat" />
          ) : (
            <World
              character={character}
              from={from === undefined ? undefined : home}
              home={home}
              calm={calm}
              sound={sound}
              onReady={ready}
              onSpot={setSpot}
              onDoor={setDoor}
              onThrough={() => setLeaving({ go: () => out?.() })}
              onTouch={() => sound.play("clang")}
              onLight={() => {
                looks.current = window.setTimeout(() => look(town, "street"), 250);
              }}
              onLamp={(i) => i < 6 && sound.play("tap")}
              onDone={() => {
                sound.play("bell");
                session.arrived();
                town?.glad();
              }}
              onOff={() => setFlat(true)}
            />
          )}
          {shows && (
            <div className="b-panel b-over es-ask" data-told={state.lit ? "right" : "ask"} aria-live="polite">
              <h2>{title}</h2>
              <p>{more}</p>
            </div>
          )}
          {flat && !over && (
            <div className="es-choices b-over">
              <Button look="quiet" onClick={press}>
                {does}
              </Button>
            </div>
          )}
          {walks && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                town.steer(x, y);
              }}
            />
          )}
          {town && !over && (
            <>
              {door && <Door name={`חזרה ${homeward}`} ready beside={at} onPress={() => town.goIn()} />}
              {at && (
                <Action name={does} ready onPress={act}>
                  <Drawn d={lines.hand} />
                </Action>
              )}
              {tips && <Tip text={say} />}
              <p className="es-heard" role="status">
                {at ? "המפסק של המעגל" : door ? `השער ${homeward}` : ""}
              </p>
            </>
          )}
          {guide && <Guide onClose={() => setGuide(false)} />}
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
            >
              {content.title}. תוכן: {content.credit}
            </Menu>
          )}
          {leaving && <Wash onDone={() => leaving.go()} />}
        </div>
      </Frame>
    </div>
  );
}
