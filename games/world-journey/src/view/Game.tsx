import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import {
  Action,
  Amount,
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
import { type Journey, journeyFiles } from "@brainy/world/journey";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { vehicles as all, type Plan, type Point, Session, soFar, type Vehicle } from "../logic";
import { useKeys } from "./keys";
import { useOver } from "./over";
import { names, type Pick, Scene } from "./scene";
import { Drawn, drawings } from "./signs";
import { World } from "./World";
import { km, points, said, vehicles } from "./words";
import "./game.css";

const SidePoints = lazy(() => import("@brainy/ui/points"));

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => journeyFiles();

/** How often time goes on while one rides, in seconds. */
const TICK = 0.1;

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: { session?: Session; now?: Pick2 } = {};
type Pick2 = { [K in "onSave" | "onFinish" | "onMoment"]: GameProps<Plan>[K] };
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.session = undefined;
};
const isVehicle = (p: Pick | null): p is Vehicle => (all as readonly unknown[]).includes(p);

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
}: GameProps<Plan>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      plans: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [spot, setSpot] = useState<Pick | null>(null);
  const [scene] = useState(() => new Scene(session, sound, setSpot));
  const [town, setTown] = useState<Town | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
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
  const { phase, point, choices, days } = state;
  const rides = phase === "rides";
  /** One stands in a painting, and not at the globe. */
  const aboard = rides && !!town && state.ride?.by !== "car";
  const still = menu || !!covered || !(town || flat);
  useEffect(() => {
    if (!rides || still) return;
    const id = setInterval(() => session.tick(TICK), TICK * 1000);
    return () => clearInterval(id);
  }, [session, rides, still]);
  const ready = useCallback(
    (t: Town | null, w: Journey | null) => {
      setTown(t);
      scene.attach(t, w);
    },
    [scene],
  );

  const root = useRef<HTMLDivElement>(null);
  useOver(root, scene, town);

  const step = session.example.now;
  const counts = phase === "count" && !step;
  const only = choices[0]?.by ?? "ship";
  const picks: Pick[] =
    step || rides
      ? []
      : phase === "choose"
        ? choices.map((c) => c.by)
        : phase === "over"
          ? ["other", "again"]
          : [];
  const take = useCallback(
    (p: Pick) => {
      if (p === "other") session.other();
      else if (p === "again") session.restart();
      else session.ride(p);
    },
    [session],
  );
  const on = phase === "opens" || phase === "came";
  const act = useCallback(() => {
    const now = session.state;
    if (session.example.on) return session.shows("on");
    if (now.point) return session.point(null);
    if (now.phase === "rides") return session.arrive();
    if (now.phase === "opens" || now.phase === "came") return session.next();
    if (now.phase === "count") return session.ride(now.choices[0]?.by ?? "ship");
    if (spot) return take(spot);
    town?.goIn();
  }, [session, spot, take, town]);
  const over = menu;
  const walks = !!town && !over && !covered;
  const walk = useCallback(() => help.set(false), [help.set]);
  const turn = useCallback((by: number) => session.count(by), [session]);
  useKeys(town, walks, act, walk, counts ? turn : null);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(!!point) + Number(!!step);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (step) return session.shows("close");
    if (point) return session.point(null);
  };
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);
  const out = ways?.find((w) => w.id === (from ?? "countries"))?.go ?? onLeave;

  const { title, text, mood } = said(session, state, isVehicle(spot) ? spot : null);
  const shows = (!!town || flat) && !over;
  const say = step
    ? "מחליפים צעד עם החצים."
    : rides
      ? "אפשר להסתובב כאן, או לדלג עם הכפתור מימין."
      : counts
        ? "מסובבים את הגלגל עם האצבע, כמו שעון."
        : picks.length
          ? spot
            ? `לוחצים על הכפתור מימין: ${names[spot]}.`
            : "נכנסים לאחד העיגולים שעל הרצפה."
          : "לוחצים על החץ כדי להמשיך.";
  const mid = session.begun && { title: content.title, drawing: <Drawn d={drawings.globe} /> };

  return (
    <div
      ref={root}
      className="wj-all"
      onPointerDownCapture={() => sound.wake()}
      onKeyDownCapture={() => sound.wake()}
    >
      <Frame
        title="מסע מסביב לעולם"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${phase} ${state.trip.at} ${state.tried.length}`}
              missed={false}
              so={soFar(state)}
              hint={session.hints && { more: state.hints > 0, go: () => session.hint() }}
              steps={session.asks && { name: "דוגמה אחרת, צעד אחר צעד", go: () => session.shows("open") }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="wj" data-menu={menu || undefined} data-aboard={aboard || undefined}>
          {flat ? (
            <div className="wj-flat" />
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
            <div className="b-panel b-over wj-ask" data-told={mood} aria-live={rides ? "off" : "polite"}>
              <h2>{title}</h2>
              <p>{text}</p>
              {step && <Steps step={step.step} of={3} />}
            </div>
          )}
          {shows && flat && picks.length > 0 && !point && (
            <div className="wj-choices b-over">
              {picks.map((p) => (
                <Button key={p} look="quiet" onClick={() => take(p)}>
                  <Drawn d={drawings[p]} />
                  {names[p]}
                  {isVehicle(p) && <small>{km(choices.find((c) => c.by === p)?.km ?? 0)}</small>}
                </Button>
              ))}
            </div>
          )}
          {shows && session.points.length > 0 && (
            <Suspense>
              <SidePoints
                points={session.points.map((id) => ({
                  id,
                  ...points[id],
                  open: point === id ? "last" : undefined,
                  seen: state.seen.includes(id),
                }))}
                onPress={(id) => {
                  sound.play("tap");
                  session.point(id as Point);
                }}
              />
            </Suspense>
          )}
          {shows && counts && !point && (
            <Amount thumb name="כמה ימים ייקח" value={days} onTurn={turn}>
              <b className="wj-days">{days}</b>
            </Amount>
          )}
          {walks && !(counts && !point) && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                town.steer(x, y);
              }}
            />
          )}
          {shows && town && door && !rides && (
            <Door
              name="חזרה לרחוב הארצות"
              ready
              beside={on || !!spot || counts}
              onPress={() => town.goIn()}
            />
          )}
          {shows && step && (
            <Next>
              <Go
                to={step.step === 2 ? "start" : "next"}
                name={step.step === 2 ? "עכשיו תורי" : "הצעד הבא"}
                data-next
                onClick={() => session.shows("on")}
              />
              {step.step > 0 && (
                <Go to="back" look="quiet" name="הצעד הקודם" onClick={() => session.shows("back")} />
              )}
            </Next>
          )}
          {shows && !step && point && (
            <Next>
              <Go to="start" name="ממשיכים" data-next onClick={() => session.point(null)} />
            </Next>
          )}
          {shows && !step && !point && on && (
            <Next>
              <Go to="next" name="הלאה" data-next onClick={() => session.next()} />
            </Next>
          )}
          {shows && !step && !point && rides && (
            <Action name="לדלג אל הסוף" ready onPress={act}>
              <Drawn d={drawings.skip} />
            </Action>
          )}
          {shows && !point && counts && (
            <Action name={`${vehicles[only].goes} ${vehicles[only].by}`} ready calls={days > 1} onPress={act}>
              <Drawn d={drawings[only]} />
            </Action>
          )}
          {shows && !step && !point && spot && picks.includes(spot) && (
            <Action name={names[spot]} ready calls onPress={act}>
              <Drawn d={drawings[spot]} />
            </Action>
          )}
          {shows && tips && <Tip text={say} />}
          <p className="wj-heard" role="status">
            {spot ? names[spot] : ""}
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

/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn", "גיאוגרפיה", "מסע", "גלובוס"],
    items: [
      {
        id: "another",
        name: "מסע אחר",
        note: "מקומות אחרים, ומזג אוויר אחר",
        words: ["אקראי", "חדש", "מזג אוויר"],
        on: !!session.plan.leg,
        pick: () => {
          close();
          session.restart();
        },
      },
      ...session.plans.map((p) => ({
        id: p.id,
        name: "לחצות את אמריקה",
        note: p.title,
        words: ["מסע", "80 יום", "אונייה", "רכבת", "מכונית"],
        on: session.plan.id === p.id,
        pick: () => {
          close();
          session.restart(p);
        },
      })),
    ],
  };
}
