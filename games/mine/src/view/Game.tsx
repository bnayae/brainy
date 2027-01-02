import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import { sentence } from "@brainy/language";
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
import { type Mine, mine } from "@brainy/world/mine";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { EARNS, type Round, type Script, Session, soFar } from "../logic";
import { useKeys } from "./keys";
import { Guide, Taste } from "./Pages";
import { choiceAt, Scene } from "./scene";
import { choose, Drawn, ideas, lines, Rings } from "./signs";
import { World } from "./World";
import "./game.css";

const SidePoints = lazy(() => import("@brainy/ui/points"));

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [mine.file, ...Object.values(mine.pictures)];

/** What the rounds are called where one chooses between them. */
const names: Record<Round["id"], { name: string; note: string }> = {
  feather: { name: "יש כאן רוח?", note: "נוצה בפיר" },
  enters: { name: "מאיפה ייכנס אוויר?", note: "אש ושני פירים" },
  turns: { name: "לאן הרוח תלך?", note: "דרך קצרה וארוכה" },
  door: { name: "לשלוח את כל הרוח", note: "דלת או עוד אש" },
  crews: { name: "כמה חוצבים?", note: "12 חלקים של רוח" },
  moved: { name: "ואם האש תעבור?", note: "לתג מוביל הרוח" },
  down: { name: "יורדים במעלית", note: "מ-200 ל-240 מטר" },
  cage: { name: "מי שרה כאן?", note: "הכנרית והכלוב" },
  listen: { name: "מקשיבים ליד המנהרות", note: "סופרים צלילים" },
  half: { name: "כמה צלילים יהיו?", note: "8, 4, ואז?" },
  tired: { name: "עוזרים לכנרית", note: "חמצן וגז" },
  first: { name: "למה היא לפנינו?", note: "הנשימה שלה" },
  wash: { name: "מנקים את המנהרה", note: "לתג מוביל הרוח" },
};
const words: Partial<Record<Round["id"], string[]>> = {};
const canary = ["כנרית", "ציפור", "גז", "חמצן", "שיר"];
for (const id of ["cage", "listen", "half", "tired", "first", "wash"] as const) words[id] = canary;

const ores = {
  found: "הם כבר חוצבים, ומצאו אבנים ירוקות לנפחייה. הן אצלכם.",
  back: "לנפחייה עם האבנים",
  up: "לעלות לנפחייה",
};
/** What those who dig give, for whoever asked for it at the forge. */
const ORE = "malachite";
/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: {
  session?: Session;
  now?: Pick<GameProps<Script>, "onSave" | "onFinish" | "onMoment">;
} = {};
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
  keep,
  link,
  topics,
  tips,
  onMap,
  covered,
  saved,
  carries,
}: GameProps<Script>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      scripts: content.items,
      kept: keep?.read(),
      onKeep: (k) => keep?.write(k),
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [scene] = useState(() => new Scene(session, sound));
  const [town, setTown] = useState<Town | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<string | null>(null);
  const [door, setDoor] = useState<At | null>(null);
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  const [taste, setTaste] = useState(false);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  useEffect(
    () => () => {
      scene.dispose();
      sound.close();
    },
    [scene, sound],
  );
  // Whoever comes back from another place is still at the same point, and what it leads to is there again.
  useEffect(() => {
    const save = () => kept.now?.onSave?.(session.begun);
    save();
    const stop = session.subscribe(save);
    const { done, round } = session.state;
    if (done) kept.now?.onMoment?.(round.id);
    return () => void stop();
  }, [session]);
  // While the map lies over it all of it stands still.
  useEffect(() => {
    town?.rest(!!covered);
    sound.quiet(!!covered);
  }, [town, sound, covered]);
  // Without the 3D what is shown there is over at once.
  useEffect(() => {
    if (flat) scene.attach(null, null);
  }, [flat, scene]);
  const ready = useCallback(
    (t: Town | null, r: Mine | null) => {
      setTown(t);
      if (t) scene.attach(t, r);
    },
    [scene],
  );

  const { round, show, done, opens, badge } = state;
  /** There is only one thing to do, and that is to go on. */
  const on = opens || (done && !show);
  const out = onLeave;
  const choice = choiceAt(state, spot);
  // Once they have air they dig, and what was asked for at the forge comes out of the rock.
  const digs = round.id === "crews" && done && !show;
  const [ore, setOre] = useState(() => !!carries?.has(ORE));
  useEffect(() => {
    if (!digs || !carries || !(carries.asked(ORE) || carries.has(ORE))) return;
    carries.gives(ORE);
    setOre(true);
    scene.finds();
  }, [digs, carries, scene]);
  const act = useCallback(() => {
    const now = session.state;
    if (now.opens || (now.done && !now.show)) return session.next();
    const it = choiceAt(now, spot);
    if (it) session.act(it.act);
  }, [spot, session]);
  const over = menu || guide || taste;
  const walks = !!town && !over && !covered;
  const walk = useCallback(() => {
    help.set(false);
    scene.walk();
  }, [help.set, scene]);
  useKeys(town, walks, act, walk);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(guide) + Number(taste);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (taste) return setTaste(false);
  };
  // Whoever goes away takes no steps along, so that the way back leads here and not into them.
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const { title, more } = session.told;
  const mood =
    show || opens || state.point
      ? "ask"
      : done && !state.missed
        ? "right"
        : state.missed && !state.hint
          ? "wrong"
          : "ask";
  const say = on
    ? "לוחצים על החץ כדי להמשיך."
    : choice
      ? `לוחצים על הכפתור מימין: ${choice.word}.`
      : round.choices.length === 1
        ? "הולכים אל העיגול המואר."
        : "נכנסים לאחד העיגולים.";
  /** It is given where it was earned, and is seen there once more by whoever comes back. */
  const earned = badge && done && !show && EARNS.includes(round.id);
  // It stays only as long as what led to it, and whoever goes on isn't asked again.
  const offer = link && !over && done && !show ? link : undefined;
  const mid = session.begun && {
    title: names[round.id].name,
    drawing: <Drawn d={lines.mine} />,
    help: () => setGuide(true),
  };

  return (
    <div className="mi-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="המכרה"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${round.id} ${state.picked} ${state.tried.length}`}
              missed={state.missed}
              so={soFar(state)}
              hint={session.hints && { more: false, go: () => session.hint() }}
              steps={{ name: "איך אוויר זז?", go: () => setGuide(true) }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="mi" data-menu={menu || undefined}>
          {flat ? (
            <div className="mi-flat" />
          ) : (
            <World
              character={character}
              calm={calm}
              sound={sound}
              onReady={ready}
              onSpot={setSpot}
              onDoor={setDoor}
              onThrough={() => setLeaving((was) => was ?? { go: () => out?.() })}
              onOff={() => setFlat(true)}
            />
          )}
          {(town || flat) && !over && (
            <div className="b-panel b-over mi-ask" data-told={mood} aria-live="polite">
              <p className="mi-goal">{round.goal}</p>
              <h2>{title}</h2>
              <p>{more}</p>
              {digs && ore && <p className="mi-ore">{ores.found}</p>}
            </div>
          )}
          {flat && !over && (
            <div className="mi-choices b-over">
              {!on &&
                round.choices.map((c) => (
                  <Button
                    key={c.act}
                    look="quiet"
                    aria-disabled={!session.ready}
                    onClick={() => session.act(c.act)}
                  >
                    {sentence(c.word)}
                  </Button>
                ))}
            </div>
          )}
          {(town || flat) && !over && session.points.length > 0 && (
            <Suspense>
              <SidePoints
                points={session.points.map((p) => ({
                  ...p,
                  drawing: ideas[p.id],
                  open: p.open ? "last" : undefined,
                }))}
                onPress={(id) => {
                  sound.play("tap");
                  session.point(id);
                }}
              />
            </Suspense>
          )}
          {walks && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                town.steer(x, y);
              }}
            />
          )}
          {(town || flat) && !over && (
            <>
              {on ? (
                <Next>
                  <Go
                    to={session.last && !opens ? "again" : "next"}
                    name={session.last && !opens ? "מהתחלה" : "הלאה"}
                    onClick={() => session.next()}
                  />
                </Next>
              ) : !choice && door ? (
                <Door name={ores.up} ready onPress={() => town?.goIn()} />
              ) : (
                choice && (
                  <Action name={sentence(choice.word)} ready={!show} onPress={act}>
                    {choose}
                  </Action>
                )
              )}
              {tips && town && <Tip text={say} />}
              <p className="mi-heard" role="status">
                {choice?.word ?? ""}
              </p>
            </>
          )}
          {digs && ore && out && !over && (
            <Door name={ores.back} ready beside onPress={() => setLeaving({ go: out })} />
          )}
          {earned && !over && (
            <div className="b-over mi-badge" role="status">
              <Drawn className="mi-icon" d={lines.badge} />
              <strong>תג חדש: מוביל הרוח</strong>
            </div>
          )}
          {offer && (
            <button
              type="button"
              className="mi-link b-over"
              aria-label={`קשור לנושא אחר: ${offer.title}`}
              onClick={() => setTaste(true)}
            >
              <Rings />
            </button>
          )}
          {taste && link && (
            <Taste
              link={{ ...link, go: () => setLeaving({ go: link.go }) }}
              onClose={() => setTaste(false)}
            />
          )}
          {guide && <Guide onClose={() => setGuide(false)} />}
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
          {leaving && <Wash onDone={() => leaving.go()} />}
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
    words: ["ללמוד", "learn", "מכרה", "mine"],
    items: session.rounds.map((r, i) => ({
      id: r.id,
      ...names[r.id],
      words: words[r.id] ?? ["רוח", "אוויר", "חמצן", "אש", "פיר"],
      on: session.state.at === i,
      pick: () => {
        close();
        session.begin(i);
      },
    })),
  };
}
