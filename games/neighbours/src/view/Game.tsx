import type { GameProps, MenuTopic } from "@brainy/game-sdk";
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
  Steps,
  Stick,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import {
  canyonFiles,
  inletFiles,
  type Journey,
  journeyFiles,
  seaFiles,
  yardFiles,
} from "@brainy/world/journey";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Route } from "../logic";
import { isPlace, type Place, type Point, Session, soFar } from "../logic";
import { useKeys } from "./keys";
import { useOver } from "./over";
import { type Down, nameOf, type Pick, Scene } from "./scene";
import { Drawn } from "./signs";
import { Touch, type Touched } from "./Touch";
import { World } from "./World";
import { points, said } from "./words";
import "./game.css";

const SidePoints = lazy(() => import("@brainy/ui/points"));

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [
  ...journeyFiles(),
  ...yardFiles(),
  ...seaFiles(),
  ...canyonFiles(),
  ...inletFiles(),
];

/** How often time goes on while one looks after somebody, in seconds. */
const TICK = 0.1;
/** The street where the glowing jelly is a game about DNA. */
const DNA = "biology";

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: { session?: Session; now?: Told } = {};
type Told = { [K in "onSave" | "onFinish" | "onMoment"]: GameProps<Route>[K] };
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
  onSave,
  topics,
  tips,
  ways,
  from,
  onMap,
  covered,
  saved,
}: GameProps<Route>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [spot, setSpot] = useState<Pick | null>(null);
  const [where, setWhere] = useState<Down | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [town, setTown] = useState<Town | null>(null);
  const [scene] = useState(
    () =>
      new Scene(session, sound, calm, {
        onSpot: setSpot,
        onDown: setWhere,
        onOff: (why) => {
          console.warn("The place can't be shown:", why);
          setTown(null);
          setFlat(true);
        },
      }),
  );
  const [door, setDoor] = useState<At | null>(null);
  const [menu, setMenu] = useState(false);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  useEffect(
    () => () => {
      scene.dispose();
      sound.close();
    },
    [scene, sound],
  );
  useEffect(() => {
    const save = () => kept.now?.onSave?.(session.begun);
    save();
    const stop = session.subscribe(save);
    return () => void stop();
  }, [session]);
  // While the map lies over it all of it stands still.
  useEffect(() => {
    town?.rest(!!covered);
    sound.quiet(!!covered);
  }, [town, sound, covered]);
  const { phase } = state;
  const now = isPlace(phase) ? state[phase] : null;
  const follows = session.looks;
  const still = menu || !!covered || !(town || flat);
  useEffect(() => {
    if (!follows || still) return;
    const id = setInterval(() => session.tick(TICK), TICK * 1000);
    return () => clearInterval(id);
  }, [session, follows, still]);
  const ready = useCallback(
    (t: Town | null, w: Journey | null) => {
      setTown(t);
      scene.attach(t, w);
    },
    [scene],
  );

  const root = useRef<HTMLDivElement>(null);
  useOver(root, scene, town);

  const { step, open: point } = session;
  const answers: readonly Pick[] = phase === "over" ? ["again"] : session.answers;
  const picks = answers.filter((p) => p === "again" || !session.tried.includes(p));
  const take = useCallback(
    (p: Pick) => {
      if (p === "again") session.restart();
      else session.choose(p);
    },
    [session],
  );
  const on = phase === "opens" || (!!now && ["saw", "right", "over"].includes(now.phase));
  const act = useCallback(() => {
    const { here, state: s } = session;
    if (session.step !== null) return session.shows("on");
    if (session.open) return session.point(null);
    if (session.looks) return session.saw();
    if (s.phase === "opens" || (here && here.state.phase !== "guess")) return session.next();
    if (spot) return take(spot);
    town?.goIn();
  }, [session, spot, take, town]);
  const over = menu;
  const walks = !!town && !over && !covered;
  const walk = useCallback(() => help.set(false), [help.set]);
  useKeys(town, walks, act, walk);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const shown = step !== null;
  const deep = Number(help.open) + Number(!!point) + Number(shown);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (shown) return session.shows("close");
    if (point) return session.point(null);
  };
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);
  const out = ways?.find((w) => w.id === (from ?? "countries"))?.go ?? onLeave;
  const dna = ways?.find((w) => w.id === DNA)?.go;

  const { title, text, mood } = said(session, state);
  const shows = (!!town || flat) && !over;
  const say = shown
    ? "מחליפים צעד עם החצים."
    : follows
      ? "אפשר לדלג עם הכפתור מימין."
      : picks.length
        ? spot
          ? `לוחצים על הכפתור מימין: ${nameOf(spot)}.`
          : "נכנסים לאחד העיגולים שעל הרצפה."
        : "לוחצים על החץ כדי להמשיך.";
  const mid = session.begun && {
    title: content.title,
    drawing: <Drawn of={SIGNS[phase as Place] ?? "chisel"} />,
  };
  const touched = session.points.find((p): p is Touched => p === "jelly" || p === "lily");
  const press = (id: Point) => {
    sound.play("tap");
    session.point(id);
  };

  return (
    <div
      ref={root}
      className="nb-all"
      onPointerDownCapture={() => sound.wake()}
      onKeyDownCapture={() => sound.wake()}
    >
      <Frame
        title="קופצים לשכנים"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${phase} ${now?.round} ${session.tried.length}`}
              missed={false}
              so={soFar(state)}
              hint={session.hints && { more: (now?.hints ?? 0) > 0, go: () => session.hint() }}
              steps={session.asks && { name: "דוגמה אחרת, צעד אחר צעד", go: () => session.shows("open") }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div
          className="nb"
          data-menu={menu || undefined}
          data-down={where ?? undefined}
          data-follows={(where === "sea" && follows) || undefined}
        >
          {flat ? (
            <div className="nb-flat" />
          ) : (
            <World
              character={character}
              calm={calm}
              sound={sound}
              onReady={ready}
              onPick={(i) => scene.came(i)}
              onDoor={setDoor}
              onThrough={() => setLeaving({ go: () => out?.() })}
              onOff={() => setFlat(true)}
            />
          )}
          {shows && (
            <div className="b-panel b-over nb-ask" data-told={mood} aria-live="polite">
              <h2>{title}</h2>
              {text && <p>{text}</p>}
              {shown && <Steps step={step} of={3} />}
            </div>
          )}
          {shows && flat && picks.length > 0 && !point && (
            <div className="nb-choices b-over">
              {picks.map((p) => (
                <Button key={p} look="quiet" onClick={() => take(p)}>
                  <Drawn of={p} />
                  {nameOf(p)}
                </Button>
              ))}
            </div>
          )}
          {shows && session.points.length > 1 && (
            <Suspense>
              <SidePoints
                points={session.points
                  .filter((id) => id !== "jelly")
                  .map((id) => ({
                    id,
                    ...points[id],
                    open: point === id ? "last" : undefined,
                    seen: (now?.seen as readonly Point[] | undefined)?.includes(id) ?? false,
                  }))}
                onPress={(id) => press(id as Point)}
              />
            </Suspense>
          )}
          {shows && (where || flat) && touched && (
            <Touch
              of={touched}
              scene={flat ? null : scene}
              open={point === touched}
              onPress={() => press(touched)}
            />
          )}
          {walks && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                town.steer(x, y);
              }}
            />
          )}
          {shows && town && door && !where && (
            <Door name="חזרה לרחוב הארצות" ready beside={on || !!spot} onPress={() => town.goIn()} />
          )}
          {shows && shown && (
            <Next>
              <Go
                to={step === 2 ? "start" : "next"}
                name={step === 2 ? "עכשיו תורי" : "הצעד הבא"}
                data-next
                onClick={() => session.shows("on")}
              />
              {step > 0 && (
                <Go to="back" look="quiet" name="הצעד הקודם" onClick={() => session.shows("back")} />
              )}
            </Next>
          )}
          {shows && !shown && point && (
            <Next>
              <Go to="start" name="ממשיכים" data-next onClick={() => session.point(null)} />
              {point === "jelly" && dna && (
                <button type="button" className="b-button nb-dna" data-look="quiet" onClick={dna}>
                  למה היא זוהרת?
                </button>
              )}
            </Next>
          )}
          {shows && !shown && !point && on && (
            <Next>
              <Go to="next" name="הלאה" data-next onClick={() => session.next()} />
            </Next>
          )}
          {shows && !shown && !point && follows && (
            <Action name="לדלג אל הסוף" ready onPress={act}>
              <Drawn of="skip" />
            </Action>
          )}
          {shows && !shown && !point && spot && picks.includes(spot) && (
            <Action name={nameOf(spot)} ready calls onPress={act}>
              <Drawn of={spot} />
            </Action>
          )}
          {shows && tips && <Tip text={say} />}
          <p className="nb-heard" role="status">
            {spot ? nameOf(spot) : ""}
          </p>
          {menu && (
            <Menu
              menu={signs}
              topics={signsOf(
                [
                  learnTopic(session, () => setMenu(false)),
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
          {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
        </div>
      </Frame>
    </div>
  );
}

/** What stands for each of them on the map. */
const SIGNS = {
  paper: "chisel",
  way: "US",
  sea: "window",
  rock: "lime",
  north: "CA",
  canoe: "ends",
} as const;
/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  const places: Record<Place, { name: string; note: string; words: string[] }> = {
    paper: {
      name: "חג במקסיקו",
      note: "מה מניחים על השולחן ביום המתים, ואיך גוזרים לו נייר",
      words: ["מקסיקו", "יום המתים", "נייר", "אזמל", "חג", "פרחים"],
    },
    way: {
      name: "מי השכנה הבאה?",
      note: "מוצאים על הגלובוס מי נוגעת במקסיקו, לפי רמז",
      words: ["גבול", "שכנות", "גלובוס", "פרפרים", "ארצות הברית"],
    },
    sea: {
      name: "חלון בתוך הים",
      note: "מי עולה לנשום, ואיך הזנב מספר את זה",
      words: ["לווייתן", "דולפין", "כריש", "מדוזה", "ים"],
    },
    rock: {
      name: "קוראים את הקניון",
      note: "בשביל מי שומרים עליו, ומה היה כאן לפני שהיה קניון",
      words: ["ארצות הברית", "גרנד קניון", "פארק לאומי", "מאובן", "סלע", "שכבות"],
    },
    north: {
      name: "ומי השכנה מכאן?",
      note: "מוצאים על הגלובוס את המדינה הבאה אחרי ארצות הברית, לפי רמז",
      words: ["קנדה", "גבול", "ניאגרה", "גלובוס"],
    },
    canoe: {
      name: "סירה מעץ אחד",
      note: "איך שומרים על הארזים של קנדה, ואיך אדים פותחים סירה",
      words: ["קנדה", "ארז", "סירה", "קאנו", "אדים", "יער"],
    },
  };
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn", "גיאוגרפיה", "שכנים", "מדינות"],
    items: (Object.keys(places) as Place[]).map((id) => ({
      id,
      ...places[id],
      on: session.state.phase === id,
      pick: () => {
        close();
        session.restart(id);
      },
    })),
  };
}
