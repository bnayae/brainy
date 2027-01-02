import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import {
  Action,
  Button,
  Door,
  Frame,
  Help,
  Menu,
  Progress,
  Run,
  SettingsButton,
  Signpost,
  Stick,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import { Found } from "@brainy/ui/cards";
import { type Forge, forge } from "@brainy/world/forge";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { keptOf, type Order, Session, type Story, soFar, waitsOf } from "../logic";
import tales from "../packs/stories.json";
import { Bench, FACE } from "./Bench";
import greece from "./cards";
import { Bar, Rings, read, work } from "./icons";
import { useKeys } from "./keys";
import { walkLine } from "./lines";
import { Guide, Tale, Taste, Traces } from "./Pages";
import { Scene } from "./scene";
import TableSign, { TABLE } from "./TableSign";
import { World } from "./World";
import "./game.css";

const stories = tales as Story[];
/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [
  forge.file,
  ...Object.values(forge.pictures),
  ...(forge.lives ? [forge.lives.file] : []),
];

const BENCH = "bench";
/** The square that the gate leads back to. */
const HOME = "square";
/** Where the table of sparks over the furnace leads: to the street with the house of the elements. */
const ELEMENTS = "chemistry";
/** The mine behind the furnace, and what one brings from there. */
const MINE = "mine";
const ORE = "malachite";
/** How long the giant is seen before a card comes over him, and how long when he is whole and waves. */
const LOOKS = 1300;
const WAVES = 2200;

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: {
  session?: Session;
  /** How many plates there were when this visit began. */
  made?: number;
  now?: Pick<GameProps<Order>, "keep" | "onSave" | "onFinish" | "onMoment" | "cards" | "ways" | "carries">;
} = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.session = undefined;
  kept.made = undefined;
};

/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(
  session: Session,
  close: () => void,
  tell: (id: string) => void,
  collection?: () => void,
): MenuTopic {
  const { test } = session.state;
  const start = (begin: () => void) => () => {
    close();
    begin();
  };
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn"],
    items: [
      {
        id: "practice",
        name: "בונים את הענק",
        note: "עם רמזים",
        words: ["אימון", "להתאמן", "תרגול", "ברונזה"],
        on: !test,
        pick: start(() => session.practise()),
      },
      {
        id: "test",
        name: "מבחן",
        note: "חמש הזמנות, בלי רמזים",
        words: ["בחינה", "להיבחן", "test"],
        on: !!test,
        pick: start(() => session.examine()),
      },
      {
        id: "stories",
        name: "סיפורים",
        note: "ככה סיפרו היוונים",
        words: ["סיפור", "לקרוא", "מיתולוגיה"],
        more: {
          ask: "על מי?",
          items: stories.map((s) => ({ id: s.id, name: s.title, pick: start(() => tell(s.id)) })),
        },
      },
      // It is there only once something came: until then a card is a surprise.
      ...(collection
        ? [
            {
              id: "cards",
              name: "האוסף",
              note: "הקלפים, והקשרים ביניהם",
              words: ["קלפים", "קלף", "כוכבים", "שמיים", "אספתי", "cards"],
              pick: start(collection),
            },
          ]
        : []),
      ...(session.state.made
        ? [
            {
              id: "again",
              name: "מהתחלה",
              note: "מפרקים את הענק ובונים שוב",
              words: ["לאפס", "מחדש"],
              loses: "הלוחות של הענק",
              pick: start(() => session.again()),
            },
          ]
        : []),
    ],
  };
}

export default function Game({
  content,
  character,
  onFinish,
  onLeave,
  onMoment,
  keep,
  onSave,
  cards,
  link,
  topics,
  tips,
  ways,
  from,
  onMap,
  covered,
  saved,
  carries,
}: GameProps<Order>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { keep, onSave, onFinish, onMoment, cards, ways, carries };
  const [session] = useState(() => {
    kept.session ??= new Session({
      orders: content.items,
      kept: keptOf(keep?.read(), content.items.filter((o) => o.use === "build").length),
      keep: (all) => kept.now?.keep?.write(all),
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      has: (c) => !kept.now?.cards || kept.now.cards.held.includes(c),
      give: (c) => kept.now?.cards?.give(c),
      mine: {
        there: () => !!kept.now?.ways?.some((w) => w.id === MINE && !w.late),
        ore: () => !!kept.now?.carries?.has(ORE),
        took: () => kept.now?.carries?.took(ORE),
        wants: () => kept.now?.carries?.asks(ORE),
      },
      saved,
    });
    kept.made ??= kept.session.state.made;
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [scene] = useState(() => new Scene(session, sound));
  const [town, setTown] = useState<Town | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<string | null>(null);
  const [door, setDoor] = useState<At | null>(null);
  /** On which side the circle of the bench is, while it isn't in the picture. */
  const [side, setSide] = useState<"left" | "right" | null>(null);
  /** The circle of a question that the player stands in, or -1. */
  const [pick, setPick] = useState(-1);
  const [walked, setWalked] = useState(false);
  const [menu, setMenu] = useState(false);
  const [tale, setTale] = useState<Story | null>(null);
  const [taste, setTaste] = useState(false);
  const [guide, setGuide] = useState(false);
  /** What one looks into at the anvil. */
  const [look, setLook] = useState<string | null>(null);
  const help = useHelp();
  const [sky, setSky] = useState<{ card: string | null } | null>(null);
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
    if (session.state.phase === "done") kept.now?.onMoment?.(session.state.order.id);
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
    (t: Town | null, f: Forge | null) => {
      setTown(t);
      if (t) t.beckon(BENCH);
      scene.attach(t, f);
    },
    [scene],
  );

  const tell = (id: string) => setTale(stories.find((s) => s.id === id) ?? null);
  const out = ways?.find((w) => w.id === HOME)?.go ?? onLeave;
  const below = ways?.find((w) => w.id === MINE);
  const mine = below && !below.late ? below.go : undefined;
  const opens = !!mine;
  // It was still on its way to this device, and now the lift can be there.
  useEffect(() => {
    if (!town || !opens) return;
    town.coming(1);
    scene.digs();
  }, [town, opens, scene]);
  const elements = ways?.find((w) => w.id === ELEMENTS)?.go;
  const act = useCallback(() => {
    const { open, origin } = session.state;
    if (open && origin?.look) return session.peek(null);
    if (open && origin && (origin.at === "stone" || origin.right)) return session.on();
    if (open && origin?.at === "ore") return session.smelt();
    if (session.state.open && session.choice) return session.choice.pick(pick);
    if (look) return setLook(null);
    if (session.state.open) return session.strike();
    if (spot === BENCH) return session.come();
    if (spot) return setTale(stories.find((s) => s.id === spot) ?? null);
    town?.goIn();
  }, [spot, pick, town, session, look]);
  /** Down with the lift that one stands before. */
  const descend = useCallback(() => {
    session.leave();
    if (!town?.goTo(MINE) && mine) setLeaving({ go: mine });
  }, [session, town, mine]);
  // It is there only while the plate waits for the hammer.
  const waiting = state.open && state.phase === "strike" && !state.struck;
  useEffect(() => {
    if (!waiting) setLook(null);
  }, [waiting]);
  // A glass has the letters, so what lies under it has none.
  const peeks = !!look || (state.phase === "trial" && state.trial.at === "look");
  useEffect(() => scene.inside(peeks), [scene, peeks]);
  const onWalk = useCallback(() => {
    setWalked(true);
    // Between the circles of a question one walks, and only whoever goes further leaves it.
    if (!session.choice) session.leave();
  }, [session]);
  // First one sees the plate on the giant, and then the card comes.
  const coming = state.open ? state.card : null;
  const [came, setCame] = useState<string | null>(null);
  useEffect(() => {
    if (!coming) return setCame(null);
    const id = setTimeout(() => setCame(coming), session.whole ? WAVES : LOOKS);
    return () => clearTimeout(id);
  }, [coming, session]);
  const card = came && came === coming ? greece.cards.find((c) => c.id === came) : undefined;
  const over = menu || !!tale || !!card || taste || !!sky || guide;
  // Only while an amount is set its circle takes the place of the stick. Otherwise one can always just walk away.
  const sets = state.open && state.phase === "mix" && session.given.length < 2;
  const walks = !!town && !over && !covered && !sets;
  useKeys(town, walks, act, onWalk, state.open);
  // Nothing moves behind a board that is read from, and the menu.
  const { busy } = session;

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep =
    Number(help.open) +
    Number(!!tale) +
    Number(guide) +
    Number(taste) +
    Number(!!card) +
    Number(!!sky) +
    Number(!!sky?.card) +
    Number(!!look) +
    Number(state.open && !!state.origin?.look) +
    Number(state.open);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (taste) return setTaste(false);
    if (tale) return setTale(null);
    if (card) return session.seen();
    if (sky) return setSky(sky.card ? { card: null } : null);
    if (look) return setLook(null);
    if (state.origin?.look) return session.peek(null);
    if (state.open) return session.leave();
  };
  // Whoever goes away takes no steps along, so that the way back leads here and not into them.
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const shown = tale || card || taste || sky ? null : spot;
  const story = stories.find((s) => s.id === spot);
  const action =
    spot === BENCH
      ? { name: "לשולחן העבודה", drawing: work }
      : { name: story ? `לקרוא את הסיפור על ${story.title}` : "", drawing: read };
  const doorName = door?.to === ELEMENTS ? `אל ${TABLE}` : door?.to === MINE ? "לרדת אל המכרה" : "חזרה לכיכר";
  const say =
    spot === BENCH
      ? "כאן יוצקים ברונזה ובונים ממנה ענק. לוחצים על הסדן."
      : story
        ? `כאן מחכה הסיפור על ${story.title}.`
        : door
          ? door.to === ELEMENTS
            ? "כאן ממשיכים אל הטבלה המחזורית."
            : door.to === MINE
              ? "כאן יורדים במעלית אל המכרה."
              : "כאן חוזרים לכיכר."
          : walked
            ? "ליד העיגול שמאיר, מול השולחן, יוצקים ברונזה לענק."
            : "הולכים עם הג'ויסטיק או עם החצים, וגוררים כדי להסתכל מסביב.";
  // The one short line of what to do here, in every state. First what was reached, and then what comes next.
  const [said, next] = walkLine(waitsOf(session, kept.made ?? 0), session);
  const task =
    spot === BENCH
      ? said
        ? `${said} לוחצים על הסדן וממשיכים`
        : "לוחצים על הסדן ומתחילים"
      : story
        ? `לוחצים על המגילה וקוראים על ${story.title}`
        : said
          ? `${said} ${next}`
          : next;
  // It stays only as long as what led to it, and whoever goes on isn't asked again.
  const offer = link && !over && state.phase === "done" ? link : undefined;

  const { order, phase } = state;
  const begun = state.open || !!session.begun;
  const mid = begun &&
    phase !== "over" && {
      title: order.name,
      drawing: <Bar metal="bronze" />,
      ...(!state.test && { help: () => setGuide(true) }),
    };

  return (
    <div className="bf-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="הנפחייה של הפייסטוס"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            {state.open && (
              <Progress
                steps
                label={state.test ? "השאלות במבחן" : "הלוחות של הענק"}
                value={state.test ? state.test.all.length : state.made}
                max={state.test ? state.test.count : session.count}
              />
            )}
            <Help
              help={help}
              about={`${order.id} ${phase} ${state.origin?.at ?? state.know.at}`}
              missed={
                state.open &&
                (state.missed ||
                  (phase === "know" && state.know.wrong.length > 0) ||
                  !!state.origin?.wrong.length)
              }
              so={soFar(state)}
              hint={
                state.open &&
                phase === "mix" &&
                !state.test &&
                state.hints < order.hints.length && { more: !!state.hints, go: () => session.hint() }
              }
              steps={
                !state.test &&
                !tale && {
                  name: state.open && state.origin ? "איך מגלים?" : "איך מחשבים?",
                  go: () => setGuide(true),
                }
              }
              alone={!!state.test && phase !== "over" && (() => session.practise())}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="bf" data-menu={menu || undefined} data-open={state.open || undefined}>
          {flat ? (
            <div className="bf-flat" />
          ) : (
            <World
              character={character}
              from={from === undefined ? undefined : from === MINE ? MINE : HOME}
              shut={below ? undefined : [MINE]}
              closed={(to) => to === MINE && !!kept.now?.ways?.find((w) => w.id === MINE)?.late}
              calm={calm}
              sound={sound}
              onReady={ready}
              onSpot={setSpot}
              onDoor={setDoor}
              onPick={setPick}
              onAway={() => session.leave()}
              onAside={setSide}
              onThrough={(to) =>
                setLeaving({ go: () => (to === ELEMENTS ? elements : to === MINE ? mine : out)?.() })
              }
              // First one made bronze, and then one may go and see where its two metals belong.
              grows={() => !!elements && !session.state.open && session.state.made > 0}
              onTrip={() => setWalked(true)}
              onOff={() => setFlat(true)}
            />
          )}
          {flat && !state.open && !over && (
            <section className="b-message bf-sheet" data-long>
              <div className="b-panel bf-board">
                <h2>מה עושים בנפחייה?</h2>
                <p>מערבבים נחושת ובדיל למתכת קשה יותר, ברונזה, ובונים ממנה ענק.</p>
                <Button onClick={() => session.come()}>יוצקים ברונזה</Button>
                {stories.map((s) => (
                  <Button key={s.id} look="quiet" onClick={() => tell(s.id)}>
                    הסיפור על {s.title}
                  </Button>
                ))}
                <p className="b-note">העולם התלת-ממדי לא נפתח במכשיר הזה, אז עובדים מכאן.</p>
              </div>
            </section>
          )}
          {town && walks && (
            <Stick
              onMove={(x, y) => {
                // A thumb that only rests on it goes nowhere yet.
                if (session.state.open && Math.hypot(x, y) < 0.3) return;
                if (x || y) onWalk();
                town.steer(x, y);
              }}
            />
          )}
          {town && !state.open && !over && (
            <>
              {walks && <Run onRun={(on) => town.run(on)} onDoes={(ask) => town.does(ask)} />}
              {door && <Door name={doorName} ready beside={!!shown} onPress={() => town.goIn()} />}
              {shown && (
                <Action name={action.name} calls ready onPress={act}>
                  {action.drawing}
                </Action>
              )}
              <div className="b-over bf-ask bf-task">
                <img src={FACE} alt="" width="72" height="72" />
                <p>{task}</p>
              </div>
              <TableSign town={town} />
              {side && !shown && (
                <Signpost side={side} title="אל השולחן" onPress={() => town.goToSpot(BENCH)}>
                  {work}
                </Signpost>
              )}
              {tips && <Tip text={say} />}
              <p className="bf-heard" role="status">
                {spot ? action.name : door ? doorName : ""}
              </p>
            </>
          )}
          {state.open && (town || flat) && !over && (
            <div className="bf-bench" data-phase={state.phase} data-at={state.origin?.at}>
              <Bench
                session={session}
                flat={flat}
                here={pick}
                onGo={(i) => town?.goToPick(i)}
                onLift={descend}
                look={look}
                onLook={(id) => {
                  sound.play("tap");
                  setLook(id);
                }}
              />
            </div>
          )}
          {offer && (
            <button
              type="button"
              className="bf-link b-over"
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
            (state.open && state.origin ? (
              <Traces onClose={() => setGuide(false)} />
            ) : (
              <Guide onClose={() => setGuide(false)} />
            ))}
          {tale && <Tale key={tale.id} story={tale} onClose={() => setTale(null)} />}
          {card && !busy && !menu && (
            <Found card={card} set={greece} held={cards?.held ?? []} onClose={() => session.seen()} />
          )}
          {sky && cards && !menu && (
            <Suspense>
              <cards.Page card={sky.card} onCard={(c) => setSky({ card: c })} onClose={() => setSky(null)} />
            </Suspense>
          )}
          {menu && (
            <Menu
              menu={signs}
              topics={signsOf(
                [
                  learnTopic(
                    session,
                    () => setMenu(false),
                    tell,
                    cards?.held.length ? () => setSky({ card: null }) : undefined,
                  ),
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
