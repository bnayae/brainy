import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import {
  Action,
  Amount,
  Button,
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
import { states as place, type States } from "@brainy/world/states";
import { has3D, Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import { placeById } from "@brainy/world/town/places";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { counts, example, type Round, range, Session, soFar } from "../logic";
import { useKeys } from "./keys";
import { Guide } from "./Pages";
import { atWheel, built, choiceAt, Scene } from "./scene";
import { choose, Drawn, ideas, lines, warm } from "./signs";
import { World } from "./World";
import "./game.css";

const SidePoints = lazy(() => import("@brainy/ui/points"));

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [place.file, ...Object.values(place.pictures)];

/** What the rounds are called where one chooses between them. */
const names: Record<string, { name: string; note: string }> = {
  "wall-sees": { name: "מה יקרה למטה?", note: "שלג ושמש של בוקר" },
  "wall-why": { name: "איפה המים?", note: "מבט מקרוב על שלג" },
  "wall-heat": { name: "לפרוץ את החומה", note: "כמה חום צריך" },
};

/** Other numbers each time. A test may hold them. */
const seed = () => Number(localStorage.getItem("brainy.states.seed") ?? 1 + Math.floor(Math.random() * 1e9));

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
  topics,
  tips,
  ways,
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
      rounds: content.items.filter((r) => built.includes(r.at)),
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
      seed,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [scene] = useState(() => new Scene(session, sound));
  const [town, setTown] = useState<Town | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  /** One holds the wheel. */
  const [holds, setHolds] = useState(false);
  const [released, setReleased] = useState(false);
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
  // Without the 3D what is shown there is over at once.
  useEffect(() => {
    if (flat) scene.attach(null, null);
  }, [flat, scene]);
  const ready = useCallback(
    (t: Town | null, v: States | null) => {
      setTown(t);
      if (t) scene.attach(t, v);
    },
    [scene],
  );

  const { round, show, done, opens, turned, reads } = state;
  const asked = counts(round.asks) && !opens && !done;
  // Whoever comes to the wheel takes it, and lets it go once it is solved. Whoever let go of it and still stands there
  // takes it again only with the button, or there would be no way out of it.
  const at = atWheel(state, spot) && !holds;
  const stood = useRef(false);
  useEffect(() => {
    if (stood.current && !at && !holds) setReleased(false);
    stood.current = at;
    if (at && !released) setHolds(true);
  }, [at, holds, released]);
  useEffect(() => {
    if (!asked) setHolds(false);
  }, [asked]);
  useEffect(() => scene.hold(holds), [holds, scene]);
  const turns = asked && (holds || flat);

  const on = opens || (done && !show);
  const came = ways?.find((w) => placeById(w.id));
  const out = came?.go ?? onLeave;
  const choice = choiceAt(state, spot);
  const act = useCallback(() => {
    const now = session.state;
    if (now.reads) return session.close();
    if (now.opens || (now.done && !now.show)) return session.next();
    const it = choiceAt(now, spot);
    if (it) return session.act(it.act);
    if (at) return setHolds(true);
    if (turns && now.turned) session.act();
  }, [spot, session, turns, at]);
  const turn = useCallback((by: number) => session.turn(by), [session]);
  const over = menu || guide;
  const walks = !!town && !over && !covered;
  const letGo = useCallback(() => {
    if (holds) setReleased(true);
    setHolds(false);
  }, [holds]);
  const walk = useCallback(() => {
    help.set(false);
    session.close();
    letGo();
  }, [help.set, session, letGo]);
  useKeys(town, walks, act, walk, turns ? turn : null);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(guide) + Number(!!reads) + Number(turns && !flat);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (reads) return session.close();
    if (turns) return letGo();
  };
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const told = session.told;
  const point = round.points.find((p) => p.id === reads);
  const title = point?.title ?? told.title;
  const more = point?.text ?? told.more;
  // Over the question stands what it is all for, and under it a line only if there is one. Never both, so that the
  // mountain is seen. At the end stands what was made.
  const aim = opens || point ? null : done && !show ? told.made : more ? null : session.aim?.make;
  const wrong = !!state.last && state.last !== "right" && !show;
  const mood = show || opens || point ? "ask" : done ? "right" : wrong ? "wrong" : "ask";
  const say = on
    ? "לוחצים על החץ כדי להמשיך."
    : turns
      ? "מסובבים את הגלגל עם האצבע, כמו שעון. השמש שעל הכפתור משחררת את החום."
      : choice
        ? `לוחצים על הכפתור מימין: ${choice.word}.`
        : counts(round.asks)
          ? "הולכים אל העיגול שליד הגלגל."
          : "נכנסים לאחד העיגולים שעל הרצפה.";
  const mid = session.begun && {
    title: names[round.id]?.name ?? place.title,
    drawing: <Drawn d={lines.flood} />,
    help: () => setGuide(true),
  };
  const shines = session.shines?.id;

  return (
    <div className="sj-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="מסע בהר"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${round.id} ${state.tried.length}`}
              missed={wrong}
              so={soFar(state)}
              steps={{ name: "איך שלג נעשה נחל?", go: () => setGuide(true) }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="sj" data-menu={menu || undefined}>
          {flat ? (
            <div className="sj-flat" />
          ) : (
            <World
              character={character}
              calm={calm}
              sound={sound}
              onReady={ready}
              onSpot={setSpot}
              onOff={() => setFlat(true)}
            />
          )}
          {(town || flat) && !over && (
            <div className="b-panel b-over sj-ask" data-told={mood} aria-live="polite">
              {aim && <p className="sj-aim">{aim}</p>}
              <h2>{title}</h2>
              {more && <p>{more}</p>}
            </div>
          )}
          {flat && !over && (
            <div className="sj-choices b-over">
              {!on &&
                round.choices.map((c) => (
                  <Button
                    key={c.act}
                    look="quiet"
                    aria-disabled={!session.ready}
                    onClick={() => session.act(c.act)}
                  >
                    {c.word}
                  </Button>
                ))}
            </div>
          )}
          {(town || flat) && !over && !on && !show && round.points.length > 0 && (
            <Suspense>
              <SidePoints
                points={round.points.map((p) => ({
                  id: p.id,
                  name: p.title,
                  side: p.side,
                  drawing: ideas[p.id] ?? lines.grains,
                  open: reads === p.id ? "last" : undefined,
                  seen: state.read.includes(p.id),
                  next: shines === p.id,
                }))}
                onPress={(id) => {
                  sound.play("tap");
                  if (reads === id) session.close();
                  else session.read(id);
                }}
              />
            </Suspense>
          )}
          {(town || flat) && turns && !show && !over && (
            <Amount thumb name="כמה חום נותנים לשלג" value={turned} onTurn={turn}>
              {turned}
            </Amount>
          )}
          {walks && !(turns && !show) && (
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
              ) : turns ? (
                <Action
                  name={`לתת לשלג ${turned} סימני חום`}
                  ready={session.ready && turned > (range(round)?.from ?? 0)}
                  onPress={act}
                >
                  {warm}
                </Action>
              ) : choice ? (
                <Action name={choice.word} ready={!show} onPress={act}>
                  {choose}
                </Action>
              ) : (
                at && (
                  <Action name="לקחת את הגלגל" ready onPress={act}>
                    {choose}
                  </Action>
                )
              )}
              {tips && town && <Tip text={say} />}
              <p className="sj-heard" role="status">
                {choice?.word ?? ""}
              </p>
            </>
          )}
          {guide && <Guide steps={example(round)} onClose={() => setGuide(false)} />}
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
  const rounds = session.rounds;
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn", "שלג", "מצבי צבירה"],
    items: rounds.map((r, i) => ({
      id: r.id,
      name: names[r.id]?.name ?? r.title,
      note: names[r.id]?.note,
      words: ["שלג", "מים", "חום", "שיטפון", "חומה"],
      on: session.state.at === i,
      pick: () => {
        close();
        session.begin(i);
      },
    })),
  };
}
