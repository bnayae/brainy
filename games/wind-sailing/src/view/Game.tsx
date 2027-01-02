import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import {
  Action,
  Frame,
  Go,
  Help,
  Menu,
  Next,
  SettingsButton,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import { WaySign } from "@brainy/ui/explain";
import { type Sailing, type Spot, sailingFiles } from "@brainy/world/sea";
import { has3D, Sound } from "@brainy/world/street";
import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore } from "react";
import {
  boomOf,
  type Choice,
  offOf,
  type Rank,
  type Round,
  ropeOf,
  Session,
  type State,
  soFar,
} from "../logic";
import { Badges, badgeOf, badgesTopic, named } from "./badges";
import { Chart } from "./Chart";
import { Forces } from "./Forces";
import { useKeys } from "./keys";
import { Guide } from "./Pages";
import { Rope } from "./Rope";
import { Drawn, points as drawings, Hull } from "./signs";
import { Trip } from "./trip";
import { World } from "./World";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => sailingFiles();

/** So much of a rope one press of a key gives or takes. */
const PRESS = 0.04;
const CLOSE = "M7 7l10 10M17 7L7 17";

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: {
  session?: Session;
  now?: Pick<GameProps<Round>, "onSave" | "onFinish" | "onMoment"> & { onRank(r: Rank): void };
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
  onMap,
  covered,
  saved,
}: GameProps<Round>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [rank, setRank] = useState<Rank | null>(null);
  kept.now = { onSave, onFinish, onMoment, onRank: setRank };
  const [session] = useState(() => {
    kept.session ??= new Session({
      rounds: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      onRank: (r) => kept.now?.onRank(r),
      saved,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [trip] = useState(() => new Trip(session, sound));
  const [sea, setSea] = useState<Sailing | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  /** The bag with the badges lies over all of it, and one of them may be open. */
  const [bag, setBag] = useState<{ open: Rank | null } | null>(null);
  /** How far each guess of this round came, in metres. */
  const [came, setCame] = useState<Record<string, number>>({});
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  const [, again] = useReducer((n: number) => n + 1, 0);
  useEffect(
    () => () => {
      trip.dispose();
      sound.close();
    },
    [trip, sound],
  );
  useEffect(() => {
    const save = () => kept.now?.onSave?.(session.begun);
    save();
    const stop = session.subscribe(save);
    return () => void stop();
  }, [session]);
  // While the map lies over it all of it stands still.
  useEffect(() => {
    sea?.rest(!!covered);
    sound.quiet(!!covered);
  }, [sea, sound, covered]);
  useEffect(() => {
    if (flat) trip.attach(null);
  }, [flat, trip]);
  const ready = useCallback(
    (s: Sailing | null) => {
      setSea(s);
      trip.attach(s);
    },
    [trip],
  );
  const { round, done, phase, point, shown, mark, legs, auto, missed, at } = state;
  // What the ropes show changes all the time, and a few times a second is enough for it.
  const since = useRef(0);
  const seen = trip.seen;
  const tick = useCallback(
    (dt: number) => {
      trip.tick(dt);
      since.current += dt;
      if (since.current < 0.07) return;
      since.current = 0;
      again();
    },
    [trip],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: another round begins, whichever it is
  useEffect(() => {
    setCame({});
    setRank(null);
  }, [at]);
  useEffect(() => {
    if (shown && seen) setCame((was) => ({ ...was, [shown.id]: Math.max(0, Math.round(shown.far)) }));
  }, [shown, seen]);

  const out = ways?.find((w) => w.id === from)?.go ?? onLeave;
  const open = round.points.find((p) => p.id === point);
  const over = menu || guide || !!bag;
  const { asks, answered } = session;
  const picked = asks?.choices.find((c) => c.id === state.ask?.picked);
  // What was understood in the balloon goes on in another street. Nobody is taken there.
  const onward = link && answered && asks?.in === "balloon" ? link : undefined;
  // Whatever is read stops the sea. An explanation at the side does so by itself.
  useEffect(() => {
    trip.pause = over || !!covered;
  }, [trip, over, covered]);

  const words = open && (picked?.says ?? asks?.asks ?? open.say);
  const planned = phase === "plans" && legs.length > 0 && legs.every(Boolean);
  const act = useCallback(() => {
    const s = session.state;
    if (s.point) return session.asks && !session.answered ? undefined : session.onward();
    if (s.done) return session.next();
    session.go();
  }, [session]);
  const pull = useCallback(
    (which: "jib" | "main", by: number) => {
      help.set(false);
      session.pull(which, by);
      again();
    },
    [session, help.set],
  );
  const water = useCallback((to: Spot) => session.mark(to), [session]);
  const shows = (!!sea || flat) && !over;
  useKeys(shows && !covered, {
    plans: phase === "plans",
    pull: (which, by) => !session.still && pull(which, by * PRESS),
    move: (x, z) => {
      const { start, goal } = round;
      const was = mark ?? { x: (start.x + goal.x) / 2, z: (start.z + goal.z) / 2 };
      session.mark({ x: was.x + x, z: was.z + z });
    },
    act: () => (phase !== "guess" || point) && act(),
  });

  // The edge of the picture shows to which side the buoy is, as long as one doesn't see it.
  const edge = useRef<HTMLDivElement>(null);
  const sign = useRef<HTMLButtonElement>(null);
  const drawn = useCallback(() => {
    const [el, way] = [edge.current, sign.current];
    if (!sea) return;
    if (way) {
      // Under the balloon, for that is what leads there.
      const under = sea.hangs;
      way.style.visibility = under ? "visible" : "hidden";
      if (under)
        way.style.transform = `translate(calc(${Math.round(under.x)}px - 50%), ${Math.round(under.y)}px)`;
    }
    if (!el) return;
    const { goal } = session.state.round;
    const box = el.parentElement;
    const p = sea.seen(goal, 2);
    const wide = box?.clientWidth ?? 0;
    const off = !p || p.x < 18 || p.x > wide - 18;
    el.hidden = !off;
    if (off) el.dataset.to = sea.toward(goal) > 0 ? "right" : "left";
  }, [sea, session]);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = bag ? (bag.open ? 2 : 1) : Number(help.open) + Number(guide) + Number(!!point);
  const back = () => {
    if (menu) return signs.back();
    if (bag) return setBag(bag.open ? { open: null } : null);
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (point) return session.point(null);
  };
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const guesses = phase === "guess" || phase === "shows";
  const tells = saysOf(state, seen, rank, session.told);
  const right = done || (phase === "shows" && seen && shown?.right);
  const mood = open
    ? answered
      ? "right"
      : "ask"
    : right
      ? "right"
      : missed && !state.hint
        ? "wrong"
        : "ask";
  const lit = missed === "stuck" ? "never" : missed === "carried" ? "hands" : undefined;
  const lights = lit && !state.seen.includes(lit) && round.points.some((p) => p.id === lit) ? lit : undefined;
  const last = at === session.rounds.length - 1;
  const sails = phase === "sails" || phase === "carried";
  const { reads, ropes } = session;
  const lee = offOf(trip.at.turn, trip.wind) >= 0 ? 1 : -1;
  const say = guesses
    ? phase === "guess" || !seen
      ? "לוחצים על עיגול ורואים מה הסירה עושה."
      : "אפשר לנסות גם את האחרים, או ללחוץ על המפרש ולהפליג."
    : phase === "plans"
      ? "נוגעים במים, במקום שבו נפנה."
      : "מסובבים כל עיגול באצבע. עם כיוון השעון מותחים, ונגדו משחררים.";
  const mid = session.begun && {
    title: round.title,
    drawing: <Drawn d="sail" />,
    help: () => setGuide(true),
  };

  return (
    <div className="ws-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title={content.title}
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${round.id} ${phase} ${state.misses}`}
              missed={!!missed}
              so={soFar(state)}
              hint={session.hints && { more: false, go: () => session.hint() }}
              steps={{ name: "איך שטים עם הרוח?", go: () => setGuide(true) }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="ws" data-menu={menu || undefined} data-phase={phase} data-asks={asks?.in}>
          {flat ? (
            <div className="ws-flat">
              <Chart session={session} trip={trip} onTick={tick} onWater={water} />
            </div>
          ) : (
            <World
              character={character}
              calm={calm}
              sound={sound}
              name={content.title}
              onReady={ready}
              onTick={tick}
              onDrawn={drawn}
              onWater={water}
              onOff={() => setFlat(true)}
            />
          )}
          {shows && open && !flat && asks?.in !== "balloon" && <Forces session={session} wind={trip.wind} />}
          {shows && (
            <div className="b-panel b-over ws-ask" data-told={mood} aria-live="polite">
              <h2>{open ? (picked?.name ?? open.name) : tells.title}</h2>
              {(words ?? tells.text) && <p>{words ?? tells.text}</p>}
            </div>
          )}
          {shows && !done && (
            <div className="ws-points b-over">
              {round.points.map(({ id, name }) =>
                point && point !== id ? null : (
                  <div
                    key={id}
                    data-next={lights === id || undefined}
                    data-seen={state.seen.includes(id) || undefined}
                  >
                    <button
                      type="button"
                      aria-label={name}
                      aria-expanded={point === id}
                      onClick={() => session.point(id)}
                    >
                      {point === id ? (
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d={CLOSE} />
                        </svg>
                      ) : (
                        <Drawn d={drawings[id] ?? "sea"} />
                      )}
                    </button>
                    <span aria-hidden="true">{name}</span>
                  </div>
                ),
              )}
            </div>
          )}
          {shows && asks && (
            <div className="ws-answers b-over">
              {asks.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="b-card"
                  aria-pressed={picked?.id === c.id}
                  disabled={answered && picked?.id !== c.id}
                  onClick={() => session.answer(c.id)}
                >
                  {picked?.id === c.id && answered && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12.500 10 17.500 19.500 7" />
                    </svg>
                  )}
                  {c.name}
                </button>
              ))}
            </div>
          )}
          {shows && onward && (
            <WaySign to="רחוב הפיזיקה" at={sign} onPress={() => setLeaving({ go: onward.go })} />
          )}
          {shows && point && (!asks || answered) && (
            <Next>
              <Go to="start" name="ממשיכים" data-next onClick={act} />
            </Next>
          )}
          {shows && !point && !done && guesses && (
            <div className="ws-choices b-over">
              {round.guess.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={shown?.id === c.id}
                  aria-label={`${c.name}${c.id in came ? `, ${came[c.id]} מטר` : ""}`}
                  onClick={() => session.guess(c.id)}
                >
                  <Picture c={c} round={round} />
                  <span aria-hidden="true">{c.name}</span>
                  <small aria-hidden="true">{c.id in came ? `${came[c.id]} מ׳` : ""}</small>
                </button>
              ))}
            </div>
          )}
          {shows && !point && !done && (phase === "plans" || (phase === "shows" && seen)) && (
            <Action
              name={round.plans && guesses ? "לתכנן את הדרך" : "להפליג לבד"}
              ready={phase === "shows" || planned}
              calls={phase === "shows" || planned}
              onPress={act}
            >
              <Drawn d="sail" />
            </Action>
          )}
          {shows && !point && !done && sails && (
            <>
              <Rope
                which="jib"
                name="יד שמאל, המפרש הקדמי"
                rope={ropes.jib}
                out={boomOf(ropes.jib)}
                side={lee}
                reads={round.signs ? reads.jib : null}
                onPull={(by) => pull("jib", by)}
              />
              <Rope
                which="main"
                name="יד ימין, המפרש האחורי"
                rope={ropes.main}
                out={boomOf(ropes.main)}
                side={lee}
                reads={round.signs ? reads.main : null}
                onPull={(by) => pull("main", by)}
              />
              <button
                type="button"
                className="ws-helm b-over"
                aria-pressed={auto}
                aria-label={auto ? "לקחת את החבלים" : "הגה אוטומטי"}
                onClick={() => session.helm(!auto)}
              >
                <Drawn d={auto ? "hands" : "wheel"} />
                <span aria-hidden="true">{auto ? "לבד" : "אוטומטי"}</span>
              </button>
              <div ref={edge} className="ws-edge b-over" hidden>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 5.500 15.500 12 9 18.500" strokeWidth="2.400" />
                </svg>
              </div>
            </>
          )}
          {shows && done && rank && (
            <button
              type="button"
              className="ws-badge b-over"
              aria-label={`התג שלך: ${named[rank].name}`}
              onClick={() => setBag({ open: rank })}
            >
              <img src={badgeOf(rank)} alt="" />
            </button>
          )}
          {shows && done && (
            <Next>
              <Go
                to={last ? "again" : "next"}
                name={last ? "מהתחלה" : "הלאה"}
                data-next
                onClick={() => session.next()}
              />
              {state.led && (
                <Go to="again" look="quiet" name="לשוט את זה לבד" onClick={() => session.begin(at)} />
              )}
            </Next>
          )}
          {shows && tips && !point && !done && <Tip text={say} />}
          {guide && <Guide onClose={() => setGuide(false)} />}
          {menu && (
            <Menu
              menu={signs}
              topics={signsOf(
                [
                  learnTopic(session, () => setMenu(false)),
                  badgesTopic(() => {
                    setMenu(false);
                    setBag({ open: null });
                  }),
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
          {bag && (
            <Badges
              have={state.ranks}
              open={bag.open}
              onOpen={(open) => setBag({ open })}
              onClose={() => setBag(null)}
            />
          )}
          {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
        </div>
      </Frame>
    </div>
  );
}

/** The title, and what is under it. */
function saysOf(s: State, seen: boolean, rank: Rank | null, told: string) {
  const { round, phase, shown, done, led, hint } = s;
  if (done)
    return {
      title: round.done,
      text: rank
        ? `דרגה חדשה: ${named[rank].name}.`
        : led
          ? "הפעם ההגה שט. אפשר לשוט את זה גם לבד, ולקבל על זה דרגה."
          : "",
    };
  if (phase === "shows" && shown && !hint) {
    const far = Math.round(shown.far);
    if (!seen) return { title: round.title, text: "רואים מה קורה." };
    return {
      title: far > 0 ? `הגענו ${far} מטר` : "לא התקדמנו",
      text: shown.right ? "" : "ומה היה קורה אחרת?",
    };
  }
  return { title: round.title, text: told };
}
/** What one may choose, as it is seen from above: the sail on the boat, or the way that the bow looks. */
function Picture({ c, round }: { c: Choice; round: Round }) {
  const turn = "turn" in c ? c.turn : round.start.turn;
  const off = offOf(turn, round.wind);
  const out = boomOf("rope" in c ? c.rope : ropeOf(45));
  return (
    <svg viewBox="-34 -34 68 68" aria-hidden="true">
      <g transform={`rotate(${"turn" in c ? -turn : 0})`}>
        <Hull {...("rope" in c ? { jib: out, main: out } : {})} side={off >= 0 ? 1 : -1} />
        {"turn" in c && <path className="ws-way" d="M0-4V-14M-5-10 0-15 5-10" />}
      </g>
    </svg>
  );
}
/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn", "רוח", "שיט", "מפרש", "סירה"],
    items: session.rounds.map((r, i) => ({
      id: r.id,
      name: r.title,
      note: r.rank ? `דרגה: ${named[r.rank].name}` : "",
      words: ["שיט", "רוח"],
      on: session.state.at === i,
      pick: () => {
        close();
        session.begin(i);
      },
    })),
  };
}
