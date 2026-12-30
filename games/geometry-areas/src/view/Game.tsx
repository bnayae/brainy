import type { GameProps } from "@brainy/game-sdk";
import { Button, Choices, Frame, Progress, SettingsButton, useBack, Wash } from "@brainy/ui";
import { has3D, Sound } from "@brainy/world/street";
import type { Yard } from "@brainy/world/yard";
import { useEffect, useState, useSyncExternalStore } from "react";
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

/** The floors wait here while the player is in another place, and go on when they come back. */
let kept: Session | undefined;
let now: { cue(cue: Cue): void; finish: GameProps<Item>["onFinish"]; leave(): void };
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept = undefined;
};

export default function Game({ content, look, onFinish, onLeave, settings, ways, from }: GameProps<Item>) {
  const way = ways?.[0];
  /** out: the explorer runs to the side. gone: the light covers the screen, and the other place opens. */
  const [leaving, setLeaving] = useState<"out" | "gone" | null>(null);
  const [sound] = useState(() => new Sound());
  const [session] = useState(() => {
    // Who left at the end comes back to a new floor.
    if (kept?.state.screen === "over")
      kept.practice(kept.state.test?.subject === "corner" ? "corner" : "count");
    kept ??= new Session({
      items: content.items,
      flat: !has3D(),
      fresh: !localStorage.getItem(PLAYED),
      onStarted: () => save(PLAYED, "yes"),
      onCue: (cue) => now.cue(cue),
      onFinish: (result) => now.finish(result),
      onLeave: () => now.leave(),
    });
    return kept;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [yard, setYard] = useState<Yard | null>(null);
  const go = way ? way.go : onLeave;
  const leave = () => {
    if (!go || leaving) return;
    if (!yard) return go();
    setLeaving("out");
    void yard.leave().then(() => setLeaving("gone"));
  };
  // The session may be older than this screen, so it talks to whichever is there.
  now = { cue: (cue) => sound.play(cues[cue]), finish: onFinish, leave };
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
        onBack={deep || go ? () => session.back() : undefined}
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
              arrive={!!way && way.id === from}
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
            <Play task={task} session={session} yard={yard} way={way} onWay={leave} away={!!leaving}>
              {state.together && <Together state={state.together} session={session} />}
            </Play>
          )}
          {state.screen === "over" && !leaving && (
            <Summary
              summary={summaryOf(state)}
              onPractice={(subject) => session.practice(subject === "corner" ? "corner" : "count")}
              onTest={(subject) => session.examine(subject)}
            >
              {way && (
                <Button look="quiet" onClick={leave}>
                  אל {way.title}
                </Button>
              )}
            </Summary>
          )}
          {leaving === "gone" && <Wash onDone={() => go?.()} />}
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
