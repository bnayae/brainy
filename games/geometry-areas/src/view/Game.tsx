import type { GameProps } from "@brainy/game-sdk";
import { Button, Choices, Frame, Progress, SettingsButton, useBack } from "@brainy/ui";
import { has3D, Sound } from "@brainy/world/street";
import type { Yard } from "@brainy/world/yard";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  type Cue,
  type Item,
  Session,
  type Subject,
  stageName,
  stages,
  subjectName,
  summaryOf,
  taskView,
} from "../logic";
import { Play } from "./Play";
import { Summary } from "./Summary";
import { stageScene } from "./scene";
import { Together } from "./Together";
import { World } from "./World";
import "./game.css";

const PLAYED = "brainy.areas.played";
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: it is told again next time.
  }
};
const cues: Record<Cue, Parameters<Sound["play"]>[0]> = {
  right: "right",
  miss: "place",
  saved: "tap",
  count: "tap",
  turn: "tap",
};
const subjects: Subject[] = ["rect", "corner"];

export default function Game({ content, look, onFinish, onLeave, settings }: GameProps<Item>) {
  const out = useRef({ onFinish, onLeave });
  out.current = { onFinish, onLeave };
  const [sound] = useState(() => new Sound());
  const [session] = useState(
    () =>
      new Session({
        items: content.items,
        flat: !has3D(),
        fresh: !localStorage.getItem(PLAYED),
        onStarted: () => save(PLAYED, "yes"),
        onCue: (cue) => sound.play(cues[cue]),
        onFinish: (result) => out.current.onFinish(result),
        onLeave: onLeave && (() => out.current.onLeave?.()),
      }),
  );
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [yard, setYard] = useState<Yard | null>(null);
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => () => sound.close(), [sound]);
  // Another look builds another stage, and one wants to see it.
  const [seen, setSeen] = useState(look);
  useEffect(() => {
    if (seen === look) return;
    setSeen(look);
    if (session.state.menu) session.back();
  }, [seen, look, session]);

  const { deep } = session;
  useBack(deep, () => session.back());
  const task = taskView(session);
  const { course, test } = state;

  return (
    // Sound may start only after a touch or a key, wherever it is.
    <div className="ga-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="רחבות האור"
        full
        onBack={deep || onLeave ? () => session.back() : undefined}
        aside={
          <>
            {task && <Progress steps label="ההתקדמות שלי" value={task.done} max={task.total} />}
            <SettingsButton open={state.menu} onPress={() => session.toggleMenu()} />
          </>
        }
      >
        <div className="ga" data-menu={state.menu || undefined}>
          {!state.flat && (
            <World
              key={look}
              look={look}
              calm={calm}
              sound={sound}
              onReady={(y) => {
                setYard(y);
                session.attach(y && stageScene(y, sound));
              }}
              onPick={(spot) => session.press(spot)}
              onEnter={() => session.arrive()}
              onStep={(x, y) => session.step(x, y)}
              onOff={() => session.goFlat()}
            >
              {content.title}. תוכן: {content.credit}
            </World>
          )}
          {task && (
            <Play task={task} session={session} yard={yard}>
              {state.together && <Together state={state.together} session={session} />}
            </Play>
          )}
          {state.screen === "over" && (
            <Summary
              summary={summaryOf(state)}
              onPractice={(subject) => session.practice(subject === "corner" ? "corner" : "count")}
              onTest={(subject) => session.examine(subject)}
            />
          )}
          {state.menu && (
            <section className="ga-sheet ga-menu" aria-label="הגדרות">
              <div className="b-panel">
                <Choices title="מתאמנים">
                  {stages.map((stage) => (
                    <Button
                      key={stage}
                      look="quiet"
                      aria-pressed={!test && course.stage === stage}
                      onClick={() => session.practice(stage)}
                    >
                      {stageName[stage]}
                    </Button>
                  ))}
                </Choices>
                <Choices title="מבחן">
                  {subjects.map((subject) => (
                    <Button
                      key={subject}
                      look="quiet"
                      aria-pressed={test?.subject === subject}
                      onClick={() => session.examine(subject)}
                    >
                      {subjectName[subject]}
                    </Button>
                  ))}
                </Choices>
                <Choices title="צליל">
                  {[true, false].map((on) => (
                    <Button
                      key={`${on}`}
                      look="quiet"
                      aria-pressed={loud === on}
                      onClick={() => {
                        sound.on = on;
                        setLoud(on);
                      }}
                    >
                      {on ? "פועל" : "הכול כבוי"}
                    </Button>
                  ))}
                </Choices>
                {settings}
                {state.flat && (
                  <p className="b-note">הבמה התלת-ממדית לא נפתחת במכשיר הזה, אז הרחבות מופיעות בציור.</p>
                )}
                <p className="b-note">
                  {content.title}. תוכן: {content.credit}
                </p>
              </div>
            </section>
          )}
        </div>
      </Frame>
    </div>
  );
}
