import type { MenuTopic, Visit } from "@brainy/game-sdk";
import { sentence } from "@brainy/language";
import {
  Action,
  Amount,
  Close,
  Door,
  Frame,
  Go,
  Help,
  Loading,
  Menu,
  Next,
  Run,
  SaysContext,
  SettingsButton,
  Signpost,
  Steps,
  Stick,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
  Zoom,
} from "@brainy/ui";
import type { Files } from "@brainy/world/ahead";
import { characterById } from "@brainy/world/characters/list";
import { actionOf, has3D, Sound } from "@brainy/world/street";
import {
  type Act,
  type Door as At,
  carried,
  carry,
  figuresOf,
  type GlobeSays,
  type Guide,
  outside,
  pass,
  piecesOf,
  placeById,
  places,
  Town as Street,
  type Task,
  type Told,
  take,
  titles,
  views,
  waysFrom,
} from "@brainy/world/town";
import { spots } from "@brainy/world/ways/spots";
import { lazy, type ReactNode, Suspense, useContext, useEffect, useRef, useState } from "react";
import { type DialHandle, GlobeDial } from "./GlobeDial";
import { home, inGames } from "./games";
import { useKeys } from "./keys";
import { playIn } from "./plays";
import type { Here } from "./WorldMap";
import "./town.css";

/** Only where something comes about that has more to say. */
const Explained = lazy(() => import("./Explained"));
const OnwardSign = lazy(() => import("./OnwardSign"));
const TaskGuide = lazy(() => import("./TaskGuide"));
const TaskPoints = lazy(() => import("@brainy/ui/points"));
const ClimbSign = lazy(() => import("./ClimbSign"));
const CountrySigns = lazy(() => import("./CountrySigns"));
/** What the button does where something is asked. */
const acts: Record<Exclude<Task["act"], Act>, Act> = {
  // An atom that holds out its hand.
  send: {
    name: "לשלוח את האטום",
    drawing:
      "M4.600 16.800a3.400 3.400 0 1 0 6.800 0a3.400 3.400 0 1 0-6.800 0M10.500 14.300l6.700-6.700M17.100 7.100a1.500 1.500 0 1 0 2.600-1.500a1.500 1.500 0 1 0-2.600 1.500M3.200 11.200l2.200-2.200M12.800 20.800l2.200-2.200",
  },
  // An atom that comes down into a hand, and atoms that hold each other.
  take: {
    name: "לקחת את היסוד",
    drawing:
      "M8.300 6.800a3.700 3.700 0 1 0 7.400 0a3.700 3.700 0 1 0-7.400 0M12 12.500v5M9.600 15.400l2.400 2.400 2.400-2.400M4.500 15.500v3a2.700 2.700 0 0 0 2.700 2.700h9.600a2.700 2.700 0 0 0 2.700-2.700v-3",
  },
  bond: {
    name: "לחבר את האטומים",
    drawing:
      "M8.700 9a3.300 3.300 0 1 0 6.600 0a3.300 3.300 0 1 0-6.600 0M3.200 17.600a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0M16.200 17.600a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0M9.700 11.500l-2.700 4.200M14.300 11.500l2.700 4.200",
  },
  // A snowflake, and a drop.
  cold: {
    name: "לשלוח קור",
    drawing:
      "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.600 4.300l2.400 2.200 2.400-2.200M9.600 19.700l2.400-2.200 2.400 2.200M4.500 11.200l3.100-1-.700-3.200M19.500 12.800l-3.100 1 .700 3.200M19.500 11.200l-3.100-1 .700-3.200M4.500 12.800l3.100 1-.700 3.200",
  },
  // A flame, and molecules that are brought.
  heat: {
    name: "לשלוח חום",
    drawing:
      "M12.300 3c.400 3.300 5 5.300 5 10.400a5.300 5.300 0 0 1-10.600 0c0-2.300 1.200-3.500 2-4.900 1 .700 1.500 1.600 1.600 2.600 1.500-2.100 2.300-4.900 2-8.100z",
  },
  bring: {
    name: "לחבר אותם אל הברזל",
    drawing:
      "M8.700 9a3.300 3.300 0 1 0 6.600 0a3.300 3.300 0 1 0-6.600 0M3.200 17.600a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0M16.200 17.600a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0M9.700 11.500l-2.700 4.200M14.300 11.500l2.700 4.200",
  },
  thaw: {
    name: "להפשיר",
    drawing:
      "M12 3.200s-5.800 6.500-5.800 10.900a5.800 5.800 0 0 0 11.600 0c0-4.400-5.800-10.900-5.800-10.900zM9.200 14.600a2.900 2.900 0 0 0 2.300 2.800",
  },
  // Two pieces that fit, and the same two apart.
  join: {
    name: "לחבר את החלבונים",
    drawing: "M3 7h6.500v3a2 2 0 1 1 0 4v3h-6.500zM21 7h-6.200v3a2 2 0 1 1 0 4v3h6.200z",
  },
  part: {
    name: "להפריד את החלבונים",
    drawing: "M9.500 5l-6 7 6 7M14.500 5l6 7-6 7",
  },
  // In the street of words: a tick, an ear, and the way on.
  pick: { name: "לבחור", drawing: "M4.500 12.800l5 5 10-11.300" },
  hear: {
    name: "לשמוע שוב",
    drawing:
      "M7.500 9.300a5 5 0 1 1 10 0c0 3.200-2.600 4-3.100 6.400-.500 2.700-1.700 4.500-3.800 4.500a3.200 3.200 0 0 1-3.100-3.300M10.200 9.500a2.300 2.300 0 0 1 4.600 0c0 1.300-1.400 1.600-1.400 3",
  },
  next: { name: "הלאה", drawing: "M19.500 12h-15M11 5.500l-6.500 6.500 6.500 6.500" },
  go: { name: "לרוץ אל הדוכן", drawing: "M12 19.500v-15M5.500 11l6.500-6.500 6.500 6.500" },
};
/** A fraction in a line of words, such as 3⁄4, is drawn as in a book: one number over the other. */
const drawn = (text: string): ReactNode[] =>
  figuresOf(text).map((f, i) =>
    typeof f === "string" ? (
      f
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one line never change places
      <bdi key={i} className="tw-part" dir="ltr">
        {f.whole}
        <span>
          <span>{f.n}</span>
          <i>⁄</i>
          <span>{f.of}</span>
        </span>
      </bdi>
    ),
  );
/** Numbers with signs between them are read from the left, also inside Hebrew. */
const inLine = (text: string): ReactNode =>
  piecesOf(text).map((p, i) =>
    p.sum ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the same
      <bdi key={i} dir="ltr">
        {drawn(p.text)}
      </bdi>
    ) : (
      drawn(p.text)
    ),
  );
/** What the button is called when it is told what it does it to. */
const withName: Partial<Record<Exclude<Task["act"], Act>, string>> = { pick: "לבחור", go: "לרוץ אל" };
/** Which gate one comes out of: the one that leads to where one was, and for a game the one that leads into it. */
const gateOf = (from?: string) => Object.entries(inGames).find(([, game]) => game === from)?.[0] ?? from;

/** From the map one gets anywhere. It is said once each time the app is opened, in the square. */
let offered = false;
const OFFER = 10_000;

/** Where that is on the map. Whoever is in a place that isn't on it is where its way in stands. */
const where = (street: Street, id: string): Here => {
  const way = spots[outside(id) ?? ""]?.[id];
  return way ? { x: way.x, z: way.z, run: () => false } : { ...street.at, run: (to) => street.goTo(to) };
};

/** A place of the world: one walks in it, and its gates lead to other places and to the games. */
export default function Town({
  id,
  from,
  visit,
  topics,
  tips,
  character,
  paused,
  shut,
  closed,
  coming,
  files,
  go,
  onMap,
}: {
  id: string;
  /** The place or the game that one comes from. */
  from?: string;
  /** What a game sent the player here to learn. */
  visit?: Visit;
  /** What the app adds to the menu. */
  topics: MenuTopic[];
  tips: boolean;
  character?: string | null;
  /** Something lies over the place, such as the map. */
  paused: boolean;
  /** What isn't ready for players, so no gate leads there. */
  shut: readonly string[];
  /** What isn't on this device yet: the gate is there, and it is closed for now. */
  closed(to: string): boolean;
  /** How far something is that comes. */
  coming(to: string): { share: number; failed?: boolean };
  /** What a game behind a gate is made of, so that it can come ahead. */
  files(to: string): Promise<Files>;
  go(to: string): void;
  /** Opens the map: this place from above, or the world around it. */
  onMap(from: { from: "near" | "wide"; here?: Here }): void;
}) {
  const place = placeById(id) ?? places[0];
  const holder = useRef<HTMLDivElement>(null);
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [share, setShare] = useState(0);
  const [street, setStreet] = useState<Street | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  /** What leads to another place here, and what its button does. */
  const [door, setDoor] = useState<At | null>(null);
  /** The picture of the place before covers this one, until it is ready. */
  const [covered] = useState(() => carried());
  /** The way that one goes, while the light covers it. */
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  const [menu, setMenu] = useState(false);
  /** Where the player runs to by itself. */
  const [trip, setTrip] = useState<string | null>(null);
  /** Where one learns isn't in the picture: a sign leads there. */
  const [guide, setGuide] = useState<Guide | null>(null);
  const [walked, setWalked] = useState(false);
  /** The words under the map that offer to begin from it. */
  const [offer, setOffer] = useState(() => !offered && id === home);
  /** The closed gate that one stands at. */
  const [waits, setWaits] = useState<string | null>(null);
  /** What was touched, and the words it says. */
  const [told, setTold] = useState<Told | null>(null);
  /** Someone is at the globe: what it says, and what its button does. */
  const [globe, setGlobe] = useState<GlobeSays | null>(null);
  /** Someone is where one joins atoms or molecules: what is asked, and what the button does. */
  const [task, setTask] = useState<Task | null>(null);
  /** What a touch on the button for running does here that isn't a jump, and what is before whoever climbs. */
  const [can, setCan] = useState<"climbs" | "off" | null>(null);
  const [climbs, setClimbs] = useState<{ symbol: string; name: string } | null>(null);
  const dial = useRef<DialHandle>(null);
  /** The explanation of what has come about is open. */
  const [more, setMore] = useState(false);
  const signs = useMenu(menu, () => setMenu(false));
  const help = useHelp();
  /** What is asked where one stands, or else what was touched. */
  const asked = globe ?? task;
  /** Another one of the same kind is looked at, and one's own waits. */
  const shows = asked?.example;
  /** What is explained goes on step by step, here or on the floor. */
  const steps = shows ?? task?.steps;
  // One thing is closed at a time. The menu lies over everything, and closing it leads back to what was open.
  useBack(menu ? signs.steps : Number(help.open || more || !!shows), () => {
    if (menu) signs.back();
    else if (help.open) help.set(false);
    else if (shows) street?.example("close");
    else setMore(false);
  });
  // The microphone should hear who speaks, and not the street.
  const listens = !!signs.at.heard;
  useEffect(() => sound.hush(listens), [sound, listens]);
  useEffect(() => () => sound.close(), [sound]);

  const map = useRef(onMap);
  map.current = onMap;
  const enter = useRef(go);
  enter.current = go;
  const bar = useRef({ closed, files });
  bar.current = { closed, files };
  const first = useRef({ from: gateOf(from), visit, character, shut });
  useEffect(() => {
    if (flat) return;
    const canvas = document.createElement("canvas");
    canvas.className = "tw-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    let mine: Street | undefined;
    let gone = false;
    take(holder.current);
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The place can't be shown:", why);
      setStreet(null);
      setFlat(true);
      pass();
    };
    try {
      const made = new Street(canvas, {
        ...first.current,
        place,
        sound,
        calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
        adapt: true,
        onProgress: setShare,
        onDoor: setDoor,
        closed: (to) => bar.current.closed(to),
        onClosed: setWaits,
        files: (to) => bar.current.files(to),
        onThrough: (to, seen) => {
          if (!seen) return setLeaving({ go: () => enter.current(to) });
          carry(canvas, made);
          enter.current(to);
        },
        onTrip: setTrip,
        onSaid: setTold,
        onGlobe: setGlobe,
        onTask: setTask,
        onCan: setCan,
        onClimb: setClimbs,
        onGuide: setGuide,
        play: () => playIn(place.id),
        onDial: (at) => dial.current?.put(at),
        onSecond: () => dial.current?.give() ?? null,
        onOut: () => map.current({ from: "wide", here: where(made, place.id) }),
        onLost: () => off("the graphics were taken away"),
      });
      mine = made;
      made.load().then(() => {
        if (gone) return;
        setStreet(made);
        pass();
      }, off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      // Its picture goes on, over the next place.
      if (carried(canvas)) return;
      mine?.dispose();
      canvas.remove();
    };
  }, [place, sound, flat]);

  // The words under what leads on come only once something does, so that one can walk sooner.
  const [leads, setLeads] = useState(false);
  useEffect(() => {
    setLeads(false);
    if (!street) return;
    const looks = setInterval(() => {
      if (!street.onward) return;
      clearInterval(looks);
      setLeads(true);
    }, 300);
    return () => clearInterval(looks);
  }, [street]);

  // The map covers all of it, and so does one's own place, so nothing is drawn behind them.
  const hidden = paused || (menu && typeof signs.at.page === "string");
  useEffect(() => street?.rest(hidden), [street, hidden]);

  // The light behind the closed gates gathers as the places come, and then they open.
  const next = waysFrom(place.id).find(closed);
  const barred = !!next;
  const much = next ? coming(next).share : 1;
  const held = useRef(false);
  useEffect(() => {
    if (!street || !(barred || held.current)) return;
    held.current = barred;
    street.coming(much);
  }, [street, barred, much]);

  // Long enough to read it twice.
  useEffect(() => {
    if (!told) return;
    const late = setTimeout(() => street?.hush(), 9000);
    return () => clearTimeout(late);
  }, [told, street]);

  // One thing is said at a time.
  useEffect(() => {
    if (told && more) street?.hush();
  }, [told, more, street]);

  // Another one may be chosen in the settings at any time.
  useEffect(() => {
    if (street && first.current.character !== character) {
      first.current.character = character;
      void street.wear(character);
    }
  }, [street, character]);

  useKeys(
    street,
    !menu && !paused,
    !!globe,
    () => setWalked(true),
    climbs ? () => street?.take() : undefined,
  );

  const words = asked ?? told;
  const late = !!waits && closed(waits);
  // The offer goes by itself, or when something else is pressed. Without 3D the map is the only way on, so there it stays.
  const offers = offer && !!street;
  const busy = menu || paused || late || !!words;
  useEffect(() => {
    if (!offers) return;
    offered = true;
    if (busy) return setOffer(false);
    const ends = setTimeout(() => setOffer(false), OFFER);
    return () => clearTimeout(ends);
  }, [offers, busy]);
  const says = useContext(SaysContext);
  const near = !!asked;
  useEffect(() => void (near && says?.("near")), [near, says]);
  const guesses = globe?.act === "guess";
  const amount = task?.amount ?? (guesses && { name: "כמה פעמים", value: globe.amount ?? 1 });
  const sets = !!amount;
  // The stick goes away while it may still be held, and nobody walks on without it.
  useEffect(() => {
    if (sets) street?.steer(0, 0);
  }, [sets, street]);
  const act = task && (typeof task.act === "string" ? acts[task.act] : task.act);
  const gate = door?.to;
  const say = door?.tool
    ? `כאן נכנסים אל ${titles[door.to]}. קודם לוחצים על הכלי ופותחים.`
    : gate
      ? `כאן נכנסים אל ${titles[gate]}. לוחצים על הדלת, או פשוט הולכים פנימה.`
      : walked
        ? "לוחצים על שלט, והדמות רצה לשם לבד."
        : "הולכים עם הג'ויסטיק או עם החצים, וגוררים כדי להסתכל מסביב.";
  return (
    <Frame
      title={place.title}
      full
      onMap={() => {
        setOffer(false);
        onMap({ from: "near", here: street ? where(street, place.id) : undefined });
      }}
      aside={
        <>
          {asked && !menu && (
            <Help
              help={help}
              about={asked.asks?.id ?? ""}
              missed={!!asked.asks?.missed}
              hint={
                !!asked.asks &&
                !shows &&
                asked.asks.more !== false && { more: asked.asks.hints > 0, go: () => street?.hint() }
              }
              steps={
                !!asked.asks?.example &&
                !shows && { name: "לראות דוגמה דומה", go: () => street?.example("open") }
              }
              easier={
                !!asked.asks?.easier && !shows && { name: "תרגיל אחר, קל יותר", go: () => street?.easier() }
              }
              so={globe ? undefined : task?.asks?.so}
            />
          )}
          {!flat && <SettingsButton open={menu} onPress={() => setMenu(!menu)} />}
        </>
      }
    >
      {/* Sound may start only after a touch or a key, wherever it is. */}
      <div
        className="tw"
        data-menu={menu || undefined}
        onPointerDownCapture={() => {
          sound.wake();
          sound.quiet(false);
        }}
      >
        <div className="tw-world" ref={holder}>
          {!flat && !covered && share < 1 && <Loading share={share}>{place.summary}</Loading>}
        </div>
        {flat && <div className="tw-flat" style={{ backgroundImage: `url(${views[place.id]})` }} />}
        {(flat || offers) && !busy && (
          <p className="tw-offer" data-fades={!flat || undefined}>
            אפשר לבחור מכאן לאן ללכת
          </p>
        )}
        {street && !menu && !paused && (
          <>
            {amount ? (
              <Amount thumb name={amount.name} value={amount.value} onTurn={(by) => street.turn(by)}>
                {guesses && <output aria-label={amount.name}>{amount.value}</output>}
              </Amount>
            ) : (
              <Stick
                onMove={(x, y) => {
                  if (x || y) setWalked(true);
                  street.steer(x, y);
                }}
              />
            )}
            {/* At the globe and while an amount is set nobody runs. In an example its two buttons stand there. */}
            {!amount && !globe && !shows && (
              <Run can={can} onRun={(on) => street.run(on)} onDoes={(ask) => street.does(ask)} />
            )}
            {climbs && !told && (
              <Suspense>
                <ClimbSign street={street} {...climbs} />
              </Suspense>
            )}
            {climbs && (
              <Action name={`לבחור את ${climbs.name}`} ready onPress={() => street.take()}>
                <svg viewBox="0 0 24 24" aria-hidden="true" strokeWidth="1.7">
                  <path d={acts.pick.drawing} />
                </svg>
              </Action>
            )}
            {place.globe && (
              <GlobeDial
                handle={dial}
                onSpin={(by, slowly) => street.spin(by, slowly)}
                onSecond={(e) => street.join(e)}
              />
            )}
            {globe?.act === "choose" && !shows && (
              <Zoom
                end={globe.near === "close" ? "near" : globe.near === "far" ? "far" : undefined}
                onZoom={(way) => street.zoom(way)}
              />
            )}
            {globe && !shows && (
              <Action
                name={
                  globe.to
                    ? `לחזור אל ${globe.to}`
                    : globe.act === "back"
                      ? "לחזור לגלובוס"
                      : guesses
                        ? "לראות כמה נכנסות"
                        : "לבחור את המדינה שבסימן"
                }
                ready
                onPress={() => street.enter()}
              >
                {/* A pin on the map, the way back, and a tick under a guess. */}
                <svg viewBox="0 0 24 24" aria-hidden="true" strokeWidth="1.7">
                  {globe.act === "back" ? (
                    <path data-turns d="M4 12h15M13 6l6 6-6 6" />
                  ) : guesses ? (
                    <path d="M5 12.500l4.700 4.700L19 7.500" />
                  ) : (
                    <path d="M12 21.500s-6.500-6.300-6.500-11.200a6.500 6.500 0 0 1 13 0c0 4.900-6.500 11.200-6.500 11.200zM9.700 10.200a2.300 2.300 0 1 0 4.600 0a2.300 2.300 0 1 0-4.600 0" />
                  )}
                </svg>
              </Action>
            )}
            {globe && globe.act !== "choose" && (
              <Suspense>
                <CountrySigns street={street} />
              </Suspense>
            )}
            {shows && (
              <Next>
                <Go
                  autoFocus
                  data-next
                  to={shows.step + 1 < shows.of ? "next" : "start"}
                  name={shows.step + 1 < shows.of ? "הבא" : "עכשיו תורי"}
                  onClick={() => street.example("on")}
                />
                <Go
                  to="back"
                  look="quiet"
                  name="הקודם"
                  disabled={!shows.step}
                  onClick={() => street.example("back")}
                />
              </Next>
            )}
            {task && act && !shows && !climbs && (
              <Action
                name={
                  task.of
                    ? `${(typeof task.act === "string" && withName[task.act]) || "לקחת"} ${task.of}`
                    : act.name
                }
                ready={task.ready}
                calls={task.calls && task.ready}
                onPress={() => street.enter()}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" strokeWidth="1.7">
                  <path d={act.drawing} />
                </svg>
              </Action>
            )}
            {task?.guide && (
              <Suspense>
                <TaskGuide street={street} guide={task.guide} />
              </Suspense>
            )}
            {task?.points && (
              <Suspense>
                <TaskPoints points={task.points} onPress={(id) => street.point(id)} />
              </Suspense>
            )}
            {guide && !asked && !climbs && (
              <Signpost
                side={guide.side}
                title={`אל ${guide.name}`}
                calls={guide.calls}
                onPress={() => street.toGoal(guide.id)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={guide.drawing} />
                </svg>
              </Signpost>
            )}
            {door && !shows && !climbs && (
              <Door
                name={door.tool?.name ?? `להיכנס אל ${titles[door.to]}`}
                ready={!closed(door.to)}
                beside={!!asked}
                tool={
                  door.tool &&
                  // Who has a robot sends it to open what is in the way.
                  (characterById(character).power.helper ? (
                    actionOf(character).drawing
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true" strokeWidth="1.700">
                      <path d={door.tool.drawing} />
                    </svg>
                  ))
                }
                onPress={() => street.goIn()}
                onNext={door.more ? () => street.nextCrossing() : undefined}
              />
            )}
            {late ? (
              <p className="tw-wait b-panel b-over">
                {coming(waits).failed
                  ? `${titles[waits]}: צריך אינטרנט כדי להביא`
                  : `${titles[waits]} בדרך לכאן, ${Math.floor(coming(waits).share * 100)}%`}
              </p>
            ) : (
              tips && !words && !more && <Tip text={say} />
            )}
            {task?.paper && !more && (
              <div className="tw-paper">
                <img src={task.paper.src} alt={task.paper.says} lang="en" />
              </div>
            )}
            {words && !more && (
              <div className="tw-told b-over" data-aside={task?.aside} data-example={!!shows || undefined}>
                {shows && (
                  <>
                    <Close name="בחזרה לתרגיל שלי" onPress={() => street.example("close")} />
                    <small>דוגמה</small>
                  </>
                )}
                <b>{inLine(sentence(words.name))}</b>
                {inLine(sentence(words.text))}
                {steps && <Steps {...steps} />}
              </div>
            )}
          </>
        )}
        {street && place.lab && !paused && (
          <div hidden={menu || (!!task && !more)}>
            <Suspense>
              <Explained street={street} sound={sound} loud={loud} open={more} onOpen={setMore} />
            </Suspense>
          </div>
        )}
        {street && leads && !paused && (
          <div hidden={menu || more || !!asked}>
            <Suspense>
              <OnwardSign street={street} />
            </Suspense>
          </div>
        )}
        <p className="tw-said" role="status">
          {shows && `דוגמה, צעד ${shows.step + 1} מתוך ${shows.of}. `}
          {words
            ? sentence(`${words.name} ${words.text}`)
            : trip
              ? `רצים אל ${titles[trip]}`
              : gate
                ? `השער אל ${titles[gate]}`
                : ""}
          {/* What the voice said, for whoever can't hear it. */}
          {task?.heard && !globe && (
            <span lang="en" dir="ltr">
              {` ${task.heard}`}
            </span>
          )}
        </p>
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
          />
        )}
        {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
      </div>
    </Frame>
  );
}
