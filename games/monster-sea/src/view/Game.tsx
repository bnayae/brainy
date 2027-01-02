import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import {
  Action,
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
import { WaySign } from "@brainy/ui/explain";
import { files as made, type Sea } from "@brainy/world/sea";
import { has3D, Sound } from "@brainy/world/street";
import { placeById } from "@brainy/world/town/places";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Round, Session, type State, soFar } from "../logic";
import { Flat, names } from "./Flat";
import { useKeys } from "./keys";
import { Guide, Taste } from "./Pages";
import { Points } from "./Points";
import { Drawn } from "./signs";
import { Voyage } from "./voyage";
import { World } from "./World";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => made();

/** So much of a round one press turns our way on the clock. */
const NUDGE = 1 / 24;
/** The gate to the sailing by the wind, and how one calls it. */
const WINDS = "winds";
const SAILING = "השיט ברוח";
/** What its name leaves free, in pixels: the edge of the page, and in a low window the thumbs at both sides or else the foot. */
const EDGE = 6;
const [LOW, LEFT, RIGHT, FOOT] = [480, 146, 172, 246];
/** Which point explains what went wrong. It is only lit, and nobody has to open it. */
const explains: Record<string, string> = {
  late: "flight",
  other: "order",
  carried: "scylla",
  caught: "clock",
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
  onMap,
  covered,
  saved,
  keep,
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
      keep,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [voyage] = useState(() => new Voyage(session, sound));
  const [sea, setSea] = useState<Sea | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [hand, setHand] = useState(false);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  const [taste, setTaste] = useState(false);
  /** The boat is at the other one, which leads to the sailing. */
  const [near, setNear] = useState(false);
  const sign = useRef<HTMLButtonElement>(null);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  useEffect(() => {
    voyage.onHand = setHand;
    voyage.onBusy = setBusy;
    return () => {
      voyage.dispose();
      sound.close();
    };
  }, [voyage, sound]);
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
    sea?.rest(!!covered);
    sound.quiet(!!covered);
  }, [sea, sound, covered]);
  useEffect(() => {
    if (flat) voyage.attach(null);
  }, [flat, voyage]);
  const ready = useCallback(
    (s: Sea | null) => {
      setSea(s);
      voyage.attach(s);
    },
    [voyage],
  );
  const tick = useCallback((dt: number) => voyage.tick(dt), [voyage]);

  const { round, done, phase, point } = state;
  const out = ways?.find((w) => w.id === from && placeById(w.id))?.go ?? onLeave;
  /** The mountain that glows at the end of this sea is the forge, and one sails on to it. */
  const onward = ways?.find((w) => w.id === "bronze-forge");
  /** Another boat with its sails up lies in this sea, and from it one goes to the sailing by the wind. */
  const winds = ways?.find((w) => w.id === "wind-sailing");
  const sails = winds && (() => setLeaving((was) => was ?? { go: winds.go }));
  const feeds = round.kind === "feed";
  const open = round.points.find((p) => p.id === point);
  const over = menu || guide || taste;
  // Whatever is read stops the sea. An explanation at the side does so by itself.
  useEffect(() => {
    voyage.pause = over || !!covered;
  }, [voyage, over, covered]);

  const plans = !feeds && !done && phase === "plans";
  const act = useCallback(() => {
    const s = session.state;
    if (s.point) return session.point(null);
    if (s.done) return session.next();
    if (s.round.kind === "feed") return void session.throws();
    if (s.phase === "waits") return session.stay();
    if (busy) return;
    // From out there it goes back first: our way begins where the boat is tied.
    if (hand) return void voyage.helm();
    session.go();
  }, [session, voyage, busy, hand]);
  const turn = useCallback(
    (by: 1 | -1) => (session.state.round.kind === "feed" ? session.step(by) : session.turn(by * NUDGE)),
    [session],
  );
  // Its name stays under it in the picture.
  const drawn = useCallback(() => {
    const s = sign.current;
    if (!s) return;
    const page = s.offsetParent;
    const at = sea?.foot;
    const [wide, high] = [page?.clientWidth ?? 0, page?.clientHeight ?? 0];
    const here = at && at.x > 0 && at.x < wide && at.y > 90 && at.y < high - 48;
    s.style.visibility = here ? "visible" : "hidden";
    if (!here) return;
    const [left, right] = high < LOW ? [LEFT, RIGHT] : [EDGE, EDGE];
    const x = Math.max(left, Math.min(wide - s.offsetWidth - right, at.x - s.offsetWidth / 2));
    const y = high < LOW ? at.y : Math.min(at.y, high - FOOT);
    s.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }, [sea]);
  const steers = !!sea && !over && !covered;
  const steer = useCallback(
    (x: number, y: number) => {
      // Whoever steers has read it.
      if (x || y) {
        help.set(false);
        if (session.still) session.point(null);
      }
      sea?.steer(x, y);
    },
    [sea, session, help.set],
  );
  useKeys((steers || flat) && !over && !covered, { steer, act, turn });

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(guide) + Number(taste) + Number(!!point);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (taste) return setTaste(false);
    if (point) return session.point(null);
  };
  // Whoever goes away takes no steps along, so that the way back leads here and not into them.
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const mood = open ? "ask" : done ? "right" : state.missed && !state.hint ? "wrong" : "ask";
  const title = open ? open.name : done ? round.done : round.title;
  const text = open ? open.say : done ? "" : session.told;
  const last = state.at === session.rounds.length - 1;
  const say = done
    ? last && onward
      ? "לפנינו האי של הפייסטוס. החץ הכפול ממשיך אליו."
      : "לוחצים על החץ כדי להמשיך."
    : feeds
      ? "נוגעים בראש כדי לבחור אותו, ולוחצים על הדג כדי לזרוק. אפשר גם לשוט עם הידית."
      : state.clock
        ? "מסובבים את הקשת הלבנה באצבע, ולוחצים על המפרש כדי לצאת."
        : "לוחצים על המפרש כדי לצאת, או שטים לבד עם הידית.";
  const lit = state.missed ? explains[state.missed] : undefined;
  const lights = lit && !state.seen.includes(lit) && round.points.some((p) => p.id === lit) ? lit : undefined;
  // It stays only as long as what led to it, and whoever goes on isn't asked again.
  const offer = link && !over && done ? link : undefined;
  const mid = session.begun && {
    title: round.title,
    drawing: <Drawn d={feeds ? "fish" : "whirl"} />,
    help: () => setGuide(true),
  };
  const shown = (sea || flat) && !over;

  return (
    <div className="ms-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title={content.title}
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${round.id} ${state.fed.length} ${state.misses}`}
              missed={!!state.missed}
              so={soFar(state)}
              hint={session.hints && { more: false, go: () => session.hint() }}
              steps={!done && { name: "איך יודעים מה יקרה?", go: () => setGuide(true) }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="ms" data-menu={menu || undefined}>
          {flat ? (
            <div className="ms-flat" />
          ) : (
            <World
              character={character}
              calm={calm}
              sound={sound}
              onReady={ready}
              onTick={tick}
              onHand={() => voyage.hand()}
              onHers={() => voyage.hers()}
              onReach={() => voyage.reach()}
              onHead={(i) => session.mark(i)}
              onRound={(by) => by !== null && session.turn(by)}
              leads={winds && WINDS}
              onNear={setNear}
              onMoored={() => void voyage.across()}
              onInto={() => sails?.()}
              onDrawn={drawn}
              onOff={() => setFlat(true)}
            />
          )}
          {shown && (
            <div className="b-panel b-over ms-ask" data-told={mood} aria-live="polite">
              <h2>{title}</h2>
              {text && <p>{text}</p>}
            </div>
          )}
          {flat && !over && !done && <Flat session={session} onTick={tick} />}
          {shown && !done && (
            <Points
              points={round.points}
              open={point}
              seen={state.seen}
              next={lights}
              above={!feeds}
              onPress={(id) => session.point(id)}
            />
          )}
          {steers && <Stick onMove={steer} />}
          {shown && (
            <>
              {done ? (
                <Next>
                  {last && onward && (
                    <Go
                      to="stage"
                      name={`הלאה אל ${onward.title}`}
                      data-next
                      onClick={() => setLeaving({ go: onward.go })}
                    />
                  )}
                  <Go
                    to={last ? "again" : "next"}
                    name={last ? "מהתחלה" : "הלאה"}
                    look={last && onward ? "quiet" : undefined}
                    data-next={!(last && onward)}
                    onClick={() => session.next()}
                  />
                </Next>
              ) : point ? (
                <Next>
                  <Go to="start" name="ממשיכים" data-next onClick={act} />
                </Next>
              ) : (
                <Action
                  name={actionOf(state, hand)}
                  ready={feeds ? session.ready : !busy && phase !== "goes" && phase !== "caught"}
                  calls={!lights && plans && !busy && (state.clock ? state.arc > 0 : true)}
                  onPress={act}
                >
                  <Drawn d={feeds ? "fish" : phase === "waits" ? "wait" : hand ? "wheel" : "sail"} />
                </Action>
              )}
              {plans && state.clock && !hand && !point && !busy && (
                <div className="b-zoom b-over ms-nudge">
                  {([1, -1] as const).map((by) => (
                    <button
                      key={by}
                      type="button"
                      aria-label={by > 0 ? "לצאת קצת אחר כך" : "לצאת קצת קודם"}
                      onClick={() => turn(by)}
                    >
                      <Drawn d={by > 0 ? "later" : "sooner"} />
                    </button>
                  ))}
                </div>
              )}
              {hand && !busy && feeds && (
                <button
                  type="button"
                  className="ms-helm b-over"
                  data-beside={near || undefined}
                  aria-label="שההגה יחזיר את הסירה"
                  onClick={() => void voyage.helm()}
                >
                  <Drawn d="wheel" />
                </button>
              )}
              {tips && sea && !point && <Tip text={say} />}
              <p className="ms-heard" role="status">
                {feeds && !done ? (names[state.mark] ?? "") : ""}
              </p>
            </>
          )}
          {shown && sails && !open && (flat || (done && feeds) || hand || near) && (
            <div className="ms-across" data-flat={flat || undefined}>
              <WaySign
                to={SAILING}
                at={sign}
                onPress={() => (flat ? sails() : void voyage.across().then((there) => there && sails()))}
              />
            </div>
          )}
          {shown && sails && near && !open && <Door name={`אל ${SAILING}`} ready beside onPress={sails} />}
          {offer && (
            <button
              type="button"
              className="ms-link b-over"
              aria-label={`קשור לנושא אחר: ${offer.title}`}
              onClick={() => setTaste(true)}
            >
              <Drawn d="sea" />
              <span aria-hidden="true">{offer.title}</span>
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
          {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
        </div>
      </Frame>
    </div>
  );
}

/** What the button does now, for whoever hears the screen. */
function actionOf({ round, phase }: State, hand: boolean) {
  if (round.kind === "feed") return "לזרוק דג";
  if (phase === "waits") return "לחכות עוד";
  if (phase === "goes") return "שטים";
  return hand ? "שההגה יחזיר את הסירה" : "יוצאים";
}
/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn", "מיתולוגיה", "יוון", "ים"],
    items: session.rounds.map((r, i) => ({
      id: r.id,
      name: r.title,
      note: r.kind === "feed" ? "למצוא את הסדר" : "למצוא את הזמן",
      words: r.kind === "feed" ? ["סקילה", "דגים"] : ["כריבדיס", "מערבולת", "שעון"],
      on: session.state.at === i,
      pick: () => {
        close();
        session.begin(i);
      },
    })),
  };
}
