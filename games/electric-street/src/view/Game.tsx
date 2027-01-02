import type { GameProps } from "@brainy/game-sdk";
import {
  Action,
  Button,
  Door,
  Frame,
  Go,
  Help,
  Menu,
  Next,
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
import { type Electric, electric } from "@brainy/world/electric";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { placeById, titles } from "@brainy/world/town/places";
import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { type Round, Street, soFar } from "../logic";
import { Flat } from "./Flat";
import { useKeys } from "./keys";
import { ideas, Lens } from "./Lens";
import { Guide } from "./Pages";
import { Scene } from "./scene";
import { Drawn, lines, Said } from "./signs";
import { World } from "./World";
import "./game.css";

const SidePoints = lazy(() => import("@brainy/ui/points"));

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [electric.file, ...Object.values(electric.pictures)];

/** The street that it is in, for whoever comes from nowhere. */
const HOME = "square";

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: { street?: Street; now?: Pick<GameProps<Round>, "onFinish" | "onMoment" | "keep"> } = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.street = undefined;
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
  keep,
}: GameProps<Round>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onFinish, onMoment, keep };
  const [street] = useState(() => {
    kept.street ??= new Street({
      rounds: content.items,
      kept: keep?.read(),
      keep: (now) => kept.now?.keep?.write(now),
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
    });
    return kept.street;
  });
  useSyncExternalStore(street.subscribe, street.turn);
  const [show] = useState(() => new Scene(street, sound));
  const [town, setTown] = useState<Town | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<string | null>(null);
  const [pick, setPick] = useState(-1);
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
  const { scene, closed, lesson } = street;
  // Without the 3D the light is there at once.
  useEffect(() => {
    if (!flat) return;
    if (scene === "first" && closed) street.arrived();
    if (scene === "solved") street.shone();
  }, [flat, closed, scene, street]);
  const turn = street.turn();
  // biome-ignore lint/correctness/useExhaustiveDependencies: whenever something changed, and only then
  useEffect(() => show.update(), [turn, show]);
  const ready = useCallback(
    (t: Town | null, live: Electric | null) => {
      setTown(t);
      show.enter(t, live);
    },
    [show],
  );

  const came = ways?.find((w) => placeById(w.id));
  const home = came?.id ?? HOME;
  // "אל הכיכר" in one word is "לכיכר".
  const homeward = `ל${(titles[home] ?? "").replace(/^ה/, "")}`;
  const out = came?.go ?? onLeave;
  const at = scene === "first" && spot === "switch";
  const choices = scene === "ask" ? lesson.exercise.choices : [];
  /** The one that one stands at, as long as it wasn't tried. */
  const here = choices[pick]?.id === lesson.chosen ? undefined : choices[pick];
  const press = useCallback(() => {
    street.press();
    show.press();
  }, [street, show]);
  const act = useCallback(() => {
    if (here) return street.choose(here.id);
    if (at || (flat && scene === "first")) return press();
    town?.goIn();
  }, [here, at, flat, scene, press, street, town]);
  const over = menu || guide;
  const walks = !!town && !over && !covered;
  const walk = useCallback(() => {
    help.set(false);
    street.look(null);
    show.walks();
  }, [help.set, street, show]);
  useKeys(town, walks, act, walk);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const shown = scene === "example";
  const reads = street.open;
  const deep = Number(help.open) + Number(guide) + Number(shown) + Number(!!reads);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (reads) return street.look(null);
    if (shown) return street.close();
  };
  // Whoever goes away takes no steps along, so that the way back leads here and not into them.
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const { title, more } = street.told;
  const does = closed ? "לפתוח את המפסק" : "לסגור את המפסק";
  const say = at
    ? `הכפתור מימין: ${does}.`
    : door
      ? `כאן חוזרים ${homeward}.`
      : scene === "ask"
        ? "הולכים אל עיגול על המדרכה, ולוחצים על הכפתור מימין."
        : "הולכים אל העיגול שליד הקיר.";
  const ask = street.help;
  const mid = street.whole
    ? undefined
    : { title, drawing: <Drawn d={lines.ring} />, help: () => setGuide(true) };
  const shows = (!!town || flat) && !over;
  /** What leads on, when it isn't walking or choosing. */
  const onward =
    scene === "first"
      ? street.lit && "למעגל הבא"
      : scene === "meet"
        ? "הבנתי"
        : street.bright || scene === "street"
          ? "למעגל הבא"
          : scene === "opens"
            ? "מתחילים"
            : shown && (lesson.example?.end ? "חזרה למעגל שלי" : "הצעד הבא");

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
              about={scene === "first" ? `${closed} ${street.lit}` : lesson.exercise.id}
              missed={lesson.missed > 0 && scene === "ask"}
              so={soFar(street)}
              hint={(ask === "hint" || ask === "more") && { more: ask === "more", go: () => street.ask() }}
              steps={
                ask === "example"
                  ? { name: "פותרים יחד מעגל אחר", go: () => street.ask() }
                  : scene === "first" && { name: "מה זה מעגל חשמלי?", go: () => setGuide(true) }
              }
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="es" data-menu={menu || undefined}>
          {flat ? (
            <div className="es-flat">{!over && <Flat street={street} />}</div>
          ) : (
            <World
              character={character}
              from={from === undefined ? undefined : home}
              home={home}
              calm={calm}
              sound={sound}
              onReady={ready}
              onSpot={setSpot}
              onPick={(i) => {
                setPick(i);
                show.at(i, choices.length);
              }}
              onDoor={setDoor}
              onThrough={() => setLeaving({ go: () => out?.() })}
              onTouch={() => {
                sound.play("clang");
                show.touched();
              }}
              onLamp={() => {
                // It may shine after a try that isn't the answer: too weak, or too strong.
                if (street.scene !== "ask") sound.play("right");
                street.arrived();
                street.shone();
              }}
              onDone={() => {
                sound.play("bell");
                town?.glad();
              }}
              onOff={() => setFlat(true)}
            />
          )}
          {shows && (
            <div
              className="b-panel b-over es-ask"
              data-told={onward && scene !== "meet" && scene !== "opens" && !shown ? "right" : "ask"}
              aria-live="polite"
            >
              <h2>
                <Said>{title}</Said>
              </h2>
              <p>
                <Said>{here && !reads ? here.name : more}</Said>
              </p>
            </div>
          )}
          {shows && street.points.length > 0 && (
            <Suspense>
              <SidePoints
                points={street.points.map((p, i) => ({
                  ...p,
                  drawing: ideas[p.id] ?? lines.ring,
                  side: i % 2 ? "left" : "right",
                  open: p.open ? "last" : undefined,
                }))}
                onPress={(id) => {
                  sound.play("tap");
                  street.look(id);
                }}
              />
            </Suspense>
          )}
          {shows && reads && <Lens id={reads.id} />}
          {shows && flat && (
            <div className="es-choices b-over">
              {scene === "first" && (
                <Button look="quiet" onClick={press}>
                  {does}
                </Button>
              )}
              {choices.map((c) => (
                <Button
                  key={c.id}
                  look="quiet"
                  disabled={c.id === lesson.chosen}
                  onClick={() => street.choose(c.id)}
                >
                  {c.name}
                </Button>
              ))}
            </div>
          )}
          {shows && onward && (
            <Next>
              {shown && <Go to="back" look="quiet" name="הצעד הקודם" onClick={() => street.back()} />}
              {at && street.lit && (
                <button
                  type="button"
                  className="b-button b-go"
                  data-look="quiet"
                  aria-label={does}
                  onClick={press}
                >
                  <Drawn className="es-icon" d={lines.hand} />
                </button>
              )}
              <Go to="next" data-next name={onward} onClick={() => street.on()} />
            </Next>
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
              {((at && !street.lit) || here) && (
                <Action name={here ? `לבחור: ${here.name}` : does} ready calls={!!here} onPress={act}>
                  <Drawn d={lines.hand} />
                </Action>
              )}
              {tips && <Tip text={say} />}
              <p className="es-heard" role="status">
                {here ? here.name : at ? "המפסק של המעגל" : door ? `השער ${homeward}` : ""}
              </p>
              {/* With a keyboard or a screen reader one goes to a circle by its name. */}
              <div className="es-heard">
                {choices.map((c, i) => (
                  <button type="button" tabIndex={-1} key={c.id} onClick={() => town.goToPick(i)}>
                    {`ללכת אל: ${c.name}`}
                  </button>
                ))}
              </div>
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
