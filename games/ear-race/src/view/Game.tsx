import { Example, type ExamplePage, type GameProps, type Showing, show } from "@brainy/game-sdk";
import {
  Action,
  Frame,
  Go,
  Help,
  Loading,
  Menu,
  Message,
  Next,
  Progress,
  SettingsButton,
  Steps,
  Stick,
  signsOf,
  soundTopic,
  useBack,
  useHelp,
  useMenu,
} from "@brainy/ui";
import { Race, raceFiles, type Says, type Spots } from "@brainy/world/race";
import { callsFile } from "@brainy/world/race/calls";
import { has3D, Sound } from "@brainy/world/street";
import { useCallback, useEffect, useRef, useState } from "react";
import { Course, type ExampleStep, type Fork, type Pair, type Word } from "../logic";
import { useKeys } from "./keys";
import { ends as endOf, taskOf } from "./task";
import { callersFor, clear, Voices } from "./voice";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [...raceFiles(), callsFile];

/** A word of the other language in big letters, and the sound that decides stands out in it. */
function Written({ word }: { word: Word }) {
  const [before, sound, after] = word.parts;
  return (
    <span className="er-word" dir="ltr" lang="en">
      {before}
      <b>{sound}</b>
      {after}
    </span>
  );
}
/** So long one stands before the circles, in seconds, before the way to stop and learn lights up. */
const LONG = 6;
const ear = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      strokeWidth="1.7"
      d="M4 9.800v4.400h3.200l4.300 3.600V6.200L7.200 9.800zM15 9.200a4 4 0 0 1 0 5.600M17.800 6.600a7.700 7.700 0 0 1 0 10.800"
    />
  </svg>
);

export default function Game({ content, character, onFinish, onLeave, onMap, topics }: GameProps<Pair>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const holder = useRef<HTMLDivElement>(null);
  const course = useRef<Course | null>(null);
  const voices = useRef<Voices | null>(null);
  const [race, setRace] = useState<Race | null>(null);
  const [share, setShare] = useState(0);
  const [off, setOff] = useState(() => !has3D());
  const [says, setSays] = useState<Says>({ phase: "waits" });
  const [fork, setFork] = useState<Fork | null>(null);
  const [done, setDone] = useState(0);
  /** How many times one has chosen. At first it is told how. */
  const [turns, setTurns] = useState(0);
  const score = useRef({ right: 0, all: 0, since: 0 });
  /** The last turn was the other way, and the same word is asked again. */
  const [missed, setMissed] = useState(false);
  /** How many hints were asked for here. */
  const [hint, setHint] = useState(0);
  /** Where the two words stand while one learns them. */
  const [spots, setSpots] = useState<Spots | null>(null);
  /** One stands before the circles for a while now. */
  const [long, setLong] = useState(false);
  const [touched, setTouched] = useState(false);
  const example = useRef(new Example<ExampleStep>());
  const lookOn = useRef(() => {});
  const [page, setPage] = useState<ExamplePage>();
  const [menu, setMenu] = useState(false);
  const help = useHelp();
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const first = useRef({ character, items: content.items });

  useEffect(() => {
    if (off) return;
    const canvas = document.createElement("canvas");
    canvas.className = "er-canvas";
    canvas.setAttribute("aria-hidden", "true");
    holder.current?.append(canvas);
    const bin = new AbortController();
    const runs = first.current.character ?? "decoder";
    // Whoever runs doesn't stand there and call as well.
    const callers = callersFor(runs);
    const begin = () => {
      score.current = { right: 0, all: 0, since: Date.now() };
      return new Course(first.current.items, callers.length, {
        before: course.current?.pairs.map((p) => p.id),
        can: (who, pair) => clear(callers[who] as string, pair),
      });
    };
    course.current = begin();
    const voice = new Voices(sound, bin.signal, callers);
    voices.current = voice;
    const stop = (why: unknown) => {
      if (bin.signal.aborted) return;
      console.warn("The race can't be shown:", why);
      setRace(null);
      setOff(true);
    };
    let mine: Race | undefined;
    try {
      mine = new Race(canvas, {
        character: runs,
        callers,
        calm,
        adapt: true,
        sound,
        next() {
          // After the end another round begins, with all of the pairs again.
          if (course.current?.over) course.current = begin();
          const f = course.current?.next() ?? null;
          setFork(f);
          setHint(0);
          if (f) voice.ready(f.who, [...f.words, f.pair]);
          return f;
        },
        onPicked(_, right) {
          course.current?.picked(right);
          score.current.all++;
          score.current.right += Number(right);
          setMissed(!right);
          setTurns((n) => n + 1);
          setDone(course.current?.done ?? 0);
        },
        onSays(now) {
          setSays(now);
          if (now.phase !== "ends") return;
          const { right, all, since } = score.current;
          finish.current({ correct: right, total: all, durationMs: Date.now() - since });
        },
        say: (who, what) => voice.say(who, what),
        onProgress: setShare,
        onLost: () => stop("the graphics were taken away"),
      });
      const it = mine;
      it.load().then(() => {
        if (bin.signal.aborted) return;
        // The tests go by it, on every screen and however slow the machine is.
        Object.assign(canvas, { where: () => it.where });
        setRace(it);
      }, stop);
    } catch (e) {
      queueMicrotask(() => stop(e));
    }
    return () => {
      bin.abort();
      voice.hush();
      mine?.dispose();
      canvas.remove();
      setRace(null);
    };
  }, [calm, off, sound]);
  useEffect(() => () => sound.close(), [sound]);

  const { phase } = says;
  const wake = () => {
    sound.wake();
    sound.quiet(true);
  };
  const go = useCallback(() => {
    if (!race) return;
    if (phase === "ends") {
      setDone(0);
      return race.restart();
    }
    if (example.current.on) return lookOn.current();
    if (race.can.go) return race.go();
    race.again();
  }, [race, phase]);
  const plays = !!race && !menu;
  useKeys(race, plays, go);
  const signs = useMenu(menu, () => setMenu(false));
  /** One step on or back in the example, or back to one's own question. */
  const look = (way: Showing) => {
    const it = example.current;
    show(it, way, () => course.current?.example() ?? []);
    setPage(it.page);
    race?.shows(it.now);
  };
  lookOn.current = () => look("on");
  const shown = page && example.current.now;
  const back = () => (menu ? signs.back() : help.open ? help.set(false) : look("close"));
  useBack(menu ? signs.steps : Number(help.open) + Number(!!page), back);
  // While one looks for help, she waits.
  useEffect(() => {
    race?.rest(help.open || menu);
  }, [race, help.open, menu]);

  const learns = phase === "learns";
  useEffect(() => {
    const box = holder.current;
    if (!race || !learns || !box) return setSpots(null);
    // The words stay under their things, also when the phone is turned round.
    const see = new ResizeObserver(() => setSpots(race.spots));
    see.observe(box);
    setSpots(race.spots);
    return () => see.disconnect();
  }, [race, learns]);
  useEffect(() => {
    setLong(false);
    if (phase !== "stands") return;
    const id = setTimeout(() => setLong(true), LONG * 1000);
    return () => clearTimeout(id);
  }, [phase]);
  const learn = () => {
    course.current?.compared();
    race?.learn();
  };
  const both = learns && fork ? fork.words.map((w) => course.current?.wordOf(w, fork.pair)) : [];

  const asks = phase === "asks" || phase === "stands";
  const task = taskOf({ says, fork, course: course.current, turns, hint, missed, touched, shown });
  // Whoever turned the other way, or doesn't know which way, is offered to stop and learn the two. It never opens by itself.
  const offers = asks && (missed || long);
  const end = endOf(course.current);
  const over = menu;
  const { right, all } = score.current;
  const ends = phase === "ends";

  return (
    <div className="er-all" onPointerDownCapture={wake} onKeyDownCapture={wake}>
      <Frame
        title="מרוץ לפי האוזן"
        full
        onMap={onMap && (() => onMap())}
        onBack={onLeave}
        aside={
          <>
            <Help
              help={help}
              about={`${fork?.pair} ${turns}`}
              missed={missed && asks}
              hint={
                asks &&
                hint < 2 && {
                  more: hint > 0,
                  go: () => {
                    setHint(hint + 1);
                    // The second time it is said slowly, so that one can say it along.
                    race?.again(hint > 0);
                  },
                }
              }
              steps={asks && { name: "לשמוע על זוג אחר", go: () => look("open") }}
              so={{ wrong: all - right, right, over: phase === "ends", at: fork?.pair }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="er" data-menu={menu || undefined}>
          <div
            className="er-world"
            ref={holder}
            onPointerDown={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              race?.lean(e.clientX - box.left > box.width / 2 ? 1 : -1);
            }}
          />
          {!off && share < 1 && <Loading share={share}>שומעים, ופונים</Loading>}
          {off && <p className="er-off">המשחק הזה צריך מכשיר שמציג תלת ממד.</p>}
          {race && !over && !ends && (
            <div
              className="b-panel b-over er-ask"
              data-told={phase === "right" ? "right" : undefined}
              aria-live="polite"
            >
              {task.word && (
                <h2>
                  <Written word={task.word} />
                </h2>
              )}
              {task.title && <h2>{task.title}</h2>}
              {task.text && <p>{task.text}</p>}
              {task.more && <p>{task.more}</p>}
              {page && <Steps {...page} />}
            </div>
          )}
          {plays &&
            learns &&
            spots &&
            both.map(
              (w, i) =>
                w && (
                  <button
                    type="button"
                    key={w.word}
                    className="er-two b-over"
                    style={{ left: `${(spots[i]?.[0] ?? 0) * 100}%`, top: `${(spots[i]?.[1] ?? 0) * 100}%` }}
                    data-said={says.word === w.word || undefined}
                    onClick={() => {
                      setTouched(true);
                      race.hear(i ? 1 : 0);
                    }}
                  >
                    <Written word={w} />
                    <span>{w.means}</span>
                  </button>
                ),
            )}
          {race && !over && !ends && phase !== "waits" && !page && (
            <div className="er-far b-over">
              <Progress label="זוגות שכבר שומעים" value={done} max={course.current?.of ?? 1} steps />
            </div>
          )}
          {ends && !over && (
            <Message
              name="סוף המרוץ"
              title={end.title}
              text={end.text}
              actions={<Go to="again" name="עוד סיבוב" data-next onClick={go} />}
            />
          )}
          {plays && !ends && !page && <Stick onMove={(x, y) => race.steer(x, y)} />}
          {plays &&
            !ends &&
            (page ? (
              <Next>
                <Go
                  to={page.step + 1 < page.of ? "next" : "start"}
                  name={page.step + 1 < page.of ? "הבא" : "עכשיו תורי"}
                  data-next
                  onClick={() => look("on")}
                />
                <Go to="again" look="quiet" name="לשמוע שוב" onClick={() => race.again()} />
              </Next>
            ) : phase === "waits" || phase === "told" || learns ? (
              <Next>
                <Go
                  to="next"
                  name={phase === "waits" ? "להתחיל" : learns ? "להמשיך לרוץ" : "הלאה"}
                  data-next
                  onClick={go}
                />
                {phase !== "waits" && (
                  <Go to="again" look="quiet" name="לשמוע שוב את שתיהן" onClick={() => race.again()} />
                )}
              </Next>
            ) : (
              <>
                <Action
                  name="לשמוע שוב"
                  ready={race.can.again}
                  calls={phase === "stands" && !offers}
                  onPress={() => race.again()}
                >
                  {ear}
                </Action>
                {race.can.learn && (
                  <div className="er-stop b-over">
                    <Go
                      to="stop"
                      look="quiet"
                      name="לעצור ולשמוע את שתיהן"
                      data-next={offers || undefined}
                      onClick={learn}
                    />
                  </div>
                )}
              </>
            ))}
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
                { close: () => setMenu(false), leave: (away) => away() },
              )}
            >
              {content.title}. {content.credit}
            </Menu>
          )}
        </div>
      </Frame>
    </div>
  );
}
