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
  Run,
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
import { type Physics, POST, physics } from "@brainy/world/physics";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { placeById, titles } from "@brainy/world/town/places";
import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  buildsOf,
  counts,
  isWorld,
  leaves,
  NAMES,
  onBoard,
  onRails,
  PULLS,
  type Round,
  Session,
  soFar,
  sumOf,
  type Trip,
  written,
} from "../logic";
import { useKeys } from "./keys";
import { Example, Guide, Taste } from "./Pages";
import { Say, Sum } from "./Say";
import { choiceAt, Scene } from "./scene";
import { choose, Drawn, ideas, jump, lines, Rings } from "./signs";
import { Ways } from "./Ways";
import { World } from "./World";
import "./game.css";

const SidePoints = lazy(() => import("@brainy/ui/points"));

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [physics.file, ...Object.values(physics.pictures)];

/** The street that it is in, for whoever comes from nowhere. */
const HOME = "square";
const LEARN = "fractions";
/** What the rounds are called where one chooses between them. */
const names: Record<Round["id"], { name: string; note: string }> = {
  story: { name: "למה הירח לא נופל?", note: "ניוטון והתפוח" },
  first: { name: "מי ינחת ראשון?", note: "תפוח מול כדור ברזל" },
  twins: { name: "ואם קושרים שניים?", note: "עוד ניחוש אחד" },
  next: { name: "כמה הוא ייפול עכשיו?", note: "1, 3, 5, ואז?" },
  float: { name: "מי יצוף?", note: "תפוח ומטבע במים" },
  same: { name: "לאן שייך קרח?", note: "משקל סגולי" },
  leap: { name: "סרגל הקפיצה", note: "כמה גבוה קופצים בירח?" },
  layer: { name: "איזה משטח מחזיק?", note: "קרח, עץ או גומי" },
  grain: { name: "חלק או גס?", note: "חיכוך של עץ" },
  tilt: { name: "מתי הוא יזוז?", note: "מרימים את הקרש לבד" },
  start: { name: "ייעצר או ימשיך?", note: "חיכוך בעמידה ובתנועה" },
  load: { name: "ריק מול מלא", note: "מי מחליק ראשון" },
  dare: { name: "בדיוק בסימן", note: "אתגר של חיכוך וזווית" },
  puff: { name: "לאן תיסע העגלה?", note: "בלון שדוחף אוויר" },
  wall: { name: "צריך קיר?", note: "איך טיל טס בחלל" },
  stones: { name: "ריקה מול עמוסה", note: "אותו כוח, מסה אחרת" },
  size: { name: "בלון קטן מול גדול", note: "אותו כוח, יותר זמן" },
  around: { name: "להקיף את הארץ", note: "תפוח מהר גבוה מאוד" },
};

const rubs = ["חיכוך", "משטח", "קרש", "החלקה", "זווית", "friction"];
const pushes = ["ניוטון", "החוק השלישי", "פעולה ותגובה", "בלון", "טיל", "עגלה", "כוח", "newton", "rocket"];
const words: Partial<Record<Round["id"], string[]>> = {
  ...{ layer: rubs, grain: rubs, tilt: rubs, start: rubs, load: rubs, dare: rubs },
  leap: ["קפיצה", "כוכבים", "כוכבי לכת", "ירח", "מאדים", "כבידה", "שברים", "jump", "planets", "gravity"],
  ...{ puff: pushes, wall: pushes, stones: pushes, size: pushes },
};

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: {
  session?: Session;
  now?: Pick<GameProps<Round>, "onSave" | "onFinish" | "onMoment">;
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
  link,
  topics,
  tips,
  ways,
  from,
  visit,
  onMap,
  covered,
  saved,
}: GameProps<Round>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      rounds: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
    });
    // Whoever was brought here by another subject begins at its round, and one's own place waits. Coming by the gate one is there again.
    if (visit) kept.session.visit(visit);
    else kept.session.leave();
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
    (t: Town | null, r: Physics | null) => {
      setTown(t);
      if (t) scene.attach(t, r);
    },
    [scene],
  );

  const { round, show, done, opens, angle, trip } = state;
  /** The board is turned up by hand now. */
  const rises = angle !== null && !show;
  /** The mark on the ruler is set now, in another world. */
  const works = !!trip && !done && !show;
  /** Only on which side of a metre it is. */
  const guesses = works && trip.step === "guess";
  const marks = works && !guesses;
  const turns = rises || marks;
  /** There is only one thing to do, and that is to go on. */
  const on = opens || (done && !show);
  // Back to the street that one came from, such as by the cloud in the street of chemistry. Its gate leads there too.
  const came = visit ? undefined : ways?.find((w) => placeById(w.id) && w.id !== LEARN);
  /** The arch beside the ruler: to where one learns how to divide by a fraction. */
  const learn = ways?.find((w) => w.id === LEARN);
  const home = came?.id ?? HOME;
  // "אל הכיכר" in one word is "לכיכר".
  const homeward = visit ? "למקום שבאנו ממנו" : `ל${(titles[home] ?? "").replace(/^ה/, "")}`;
  const out = came?.go ?? onLeave;
  /** There one divides a metre by the same pull. */
  const sends = { goal: "boards", asks: PULLS[trip?.world ?? state.been.at(-1) ?? "moon"].join("/") };
  const choice = choiceAt(state, spot);
  const act = useCallback(() => {
    const now = session.state;
    if (now.opens || (now.done && !now.show)) return session.next();
    if (now.trip) return session.leap();
    const it = choiceAt(now, spot);
    if (it) return session.act(it.act);
    town?.goIn();
  }, [spot, town, session]);
  const turn = useCallback((by: number) => session.turn(by) || session.mark(by), [session]);
  const over = menu || guide || taste;
  const walks = !!town && !over && !covered;
  const walk = useCallback(() => {
    help.set(false);
    scene.walk();
  }, [help.set, scene]);
  useKeys(town, walks, act, walk, turns || guesses ? turn : null);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(guide) + Number(taste) + Number(turns || guesses);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (taste) return setTaste(false);
    if (works) return session.home();
    if (turns) return session.let();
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
    : guesses
      ? "נוגעים בחץ למעלה או בחץ למטה."
      : turns
        ? marks
          ? trip.step === "one"
            ? "מסובבים את הגלגל כדי להוסיף מטרים."
            : trip.step === "share"
              ? "מסובבים את הגלגל כדי לחלק את המטרים."
              : "מסובבים את הגלגל כדי להזיז את הסימן."
          : "מסובבים את הגלגל עם האצבע, כמו שעון."
        : choice
          ? `לוחצים על הכפתור מימין: ${choice.word}.`
          : door
            ? door.to === LEARN
              ? "כאן עוברים לרחוב השברים, ללמוד איך מחלקים בשבר."
              : `כאן חוזרים ${homeward}.`
            : round.id === "story"
              ? "הולכים אל העיגול שעל השביל."
              : "נכנסים לאחד העיגולים שעל השביל.";
  // It stays only as long as what led to it, and whoever goes on isn't asked again.
  const offer = link && !over && done && !show ? link : undefined;
  const mid = session.begun && {
    title: names[round.id].name,
    drawing: <Drawn d={lines.pull} />,
    help: () => setGuide(true),
  };

  return (
    <div className="ps-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="רחוב הפיזיקה"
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
              steps={{
                name: round.id === "leap" ? "איך מחשבים?" : "איך דברים נופלים?",
                go: () => setGuide(true),
              }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div
          className="ps"
          data-menu={menu || undefined}
          data-sum={marks || undefined}
          data-away={!!trip || undefined}
          data-high={
            onRails.includes(round.id) || onBoard.includes(round.id) || !!state.wet || guesses || undefined
          }
        >
          {flat ? (
            <div className="ps-flat" />
          ) : (
            <World
              character={character}
              from={visit ? "cart" : from === undefined ? undefined : from === LEARN && learn ? LEARN : home}
              home={home}
              shut={learn ? [] : [LEARN]}
              calm={calm}
              sound={sound}
              onReady={ready}
              onSpot={setSpot}
              onDoor={setDoor}
              onThrough={(to) => setLeaving({ go: () => (to === LEARN ? learn?.go(sends) : out?.()) })}
              onOff={() => setFlat(true)}
            />
          )}
          {(town || flat) && !over && (
            <div className="b-panel b-over ps-ask" data-told={mood} aria-live="polite">
              <h2>
                <Say text={title} />
              </h2>
              {trip &&
                (done && !show ? (
                  <Sum steps={sumOf(PULLS[trip.world])} />
                ) : (
                  <Sum steps={buildsOf(trip)} now />
                ))}
              {more && (
                <p>
                  <Say text={more} />
                </p>
              )}
            </div>
          )}
          {flat && !over && (
            <div className="ps-choices b-over">
              {!on &&
                !trip &&
                round.choices.map((c) => (
                  <Button
                    key={c.act}
                    look="quiet"
                    aria-disabled={!session.ready}
                    onClick={() => session.act(c.act)}
                  >
                    {c.word} {isWorld(c.act) && <Say text={written(...PULLS[c.act])} />}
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
          {(town || flat) && rises && !over && (
            <Amount thumb name="כמה הקרש עולה" value={angle} onTurn={(by) => session.turn(by)} />
          )}
          {(town || flat) && marks && !over && (
            <Amount
              thumb
              name={setting(trip)}
              value={counts(trip) ? trip.n : trip.mark}
              onTurn={(by) => session.mark(by)}
            />
          )}
          {guesses && (town || flat) && !over && (
            <Ways
              trip={trip}
              at={town && (() => town.seen([POST.x, 1, POST.z]))}
              onGuess={(side) => {
                sound.play("tap");
                session.guess(side);
              }}
            />
          )}
          {walks && !turns && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                town.steer(x, y);
              }}
            />
          )}
          {walks && !turns && <Run onRun={(on) => town.run(on)} onDoes={(ask) => town.does(ask)} />}
          {(town || flat) && !over && (
            <>
              {town && door && !guesses && (
                <Door
                  name={door.to === LEARN ? "לרחוב השברים, לתרגל את החישוב הזה" : `חזרה ${homeward}`}
                  ready
                  beside={on || !!choice || !!trip}
                  onPress={() => town.goIn()}
                />
              )}
              {on ? (
                <Next>
                  <Go
                    to={session.last && !opens ? "again" : "next"}
                    name={session.last && !opens ? "מהתחלה" : "הלאה"}
                    onClick={() => session.next()}
                  />
                </Next>
              ) : trip ? (
                !trip.came &&
                !guesses && (
                  <Action
                    name={leaves(trip) ? `לקפוץ ב${NAMES[trip.world]}` : "זה מה שיוצא"}
                    ready={marks}
                    onPress={act}
                  >
                    {leaves(trip) ? jump : choose}
                  </Action>
                )
              ) : (
                choice && (
                  <Action name={choice.word} ready={!show} onPress={act}>
                    {choose}
                  </Action>
                )
              )}
              {tips && town && <Tip text={say} />}
              <p className="ps-heard" role="status">
                {choice?.word ?? (!door ? "" : door.to === LEARN ? "השער לרחוב השברים" : `השער ${homeward}`)}
              </p>
            </>
          )}
          {offer && (
            <button
              type="button"
              className="ps-link b-over"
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
          {guide &&
            (round.id === "leap" ? (
              <Example world={trip?.world} onClose={() => setGuide(false)} />
            ) : (
              <Guide onClose={() => setGuide(false)} />
            ))}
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

/** What is set there now, for a screen reader. */
const setting = ({ world, step, n, mark }: Trip) =>
  step === "one" ? `כמה מטרים: ${n}` : step === "share" ? `לכמה חלקים: ${n}` : `איפה הסימן: ${written(mark, PULLS[world][0])} מטר`; // biome-ignore format: in a line

/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn", "פיזיקה", "ניוטון"],
    // The one with the twins belongs to the one before it.
    items: session.rounds.flatMap((r) =>
      r.id === "twins"
        ? []
        : {
            id: r.id,
            ...names[r.id],
            words: words[r.id] ?? ["תפוח", "ירח", "נפילה", "כוח המשיכה"],
            on: session.state.round.id === r.id,
            pick: () => {
              close();
              session.begin(r.id);
            },
          },
    ),
  };
}
