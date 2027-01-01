import type { GameProps } from "@brainy/game-sdk";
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
  Stick,
  signsOf,
  soundTopic,
  useBack,
  useHelp,
  useMenu,
} from "@brainy/ui";
import { Race, raceFiles, type Says } from "@brainy/world/race";
import { has3D, Sound } from "@brainy/world/street";
import { useCallback, useEffect, useRef, useState } from "react";
import { Course, type Fork, type Pair, type Word } from "../logic";
import { useKeys } from "./keys";
import { taskOf } from "./task";
import { callers, Voices } from "./voice";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [...raceFiles()];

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
    const begin = () => {
      score.current = { right: 0, all: 0, since: Date.now() };
      return new Course(first.current.items, callers.length);
    };
    course.current = begin();
    const voice = new Voices(sound, bin.signal);
    voices.current = voice;
    const runs = first.current.character ?? "decoder";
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
          return f;
        },
        onPicked(_, right) {
          course.current?.picked(right);
          score.current.all++;
          score.current.right += Number(right);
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
    void voices.current?.ready();
  };
  const go = useCallback(() => {
    if (!race) return;
    if (phase === "ends") {
      setDone(0);
      return race.restart();
    }
    if (race.can.go) return race.go();
    race.again();
  }, [race, phase]);
  const plays = !!race && !menu;
  useKeys(race, plays, go);
  const signs = useMenu(menu, () => setMenu(false));
  const back = () => (menu ? signs.back() : help.set(false));
  useBack(menu ? signs.steps : Number(help.open), back);

  const asks = phase === "asks" || phase === "stands";
  const task = taskOf(says, fork, course.current, turns);
  const over = menu;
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
              missed={false}
              hint={asks && { more: false, go: () => race?.hint() }}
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
            </div>
          )}
          {race && !over && !ends && phase !== "waits" && (
            <div className="er-far b-over">
              <Progress label="זוגות שכבר שומעים" value={done} max={content.items.length} steps />
            </div>
          )}
          {ends && !over && (
            <Message
              name="סוף המרוץ"
              title="הגעת לסוף!"
              text="ארבעה זוגות, והאוזן מצאה בכל אחד מה שונה."
              actions={<Go to="again" name="עוד סיבוב" data-next onClick={go} />}
            />
          )}
          {plays && !ends && <Stick onMove={(x, y) => race.steer(x, y)} />}
          {plays &&
            !ends &&
            (phase === "waits" || phase === "told" ? (
              <Next>
                <Go to="next" name={phase === "waits" ? "להתחיל" : "הלאה"} data-next onClick={go} />
                {phase === "told" && (
                  <Go to="again" look="quiet" name="לשמוע שוב את שתיהן" onClick={() => race.again()} />
                )}
              </Next>
            ) : (
              <Action
                name="לשמוע שוב"
                ready={race.can.again}
                calls={phase === "stands"}
                onPress={() => race.again()}
              >
                {ear}
              </Action>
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
