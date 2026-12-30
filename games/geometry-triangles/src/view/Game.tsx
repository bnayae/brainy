import type { GameProps } from "@brainy/game-sdk";
import { Button, Choices, Frame, Progress, SettingsButton, useBack } from "@brainy/ui";
import { has3D, Sound, type Street } from "@brainy/world/street";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Cue, type How, type Item, Session, type Stage, summaryOf, taskView } from "../logic";
import { Learn } from "./Learn";
import { Play } from "./Play";
import { Summary } from "./Summary";
import { streetScene } from "./scene";
import { Together } from "./Together";
import { World } from "./World";
import "./game.css";

const HOW = "brainy.triangles.how";
const PLAYED = "brainy.triangles.played";
const ways: [How, string][] = [
  ["do", "עושים"],
  ["watch", "פותרים ורואים"],
];
/** A way that isn't offered any more, such as the one on paper, becomes the first one. */
const savedHow = (): How => ways.find((w) => w[0] === localStorage.getItem(HOW))?.[0] ?? "do";
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing: it is asked or told again next time.
  }
};
const cues: Record<Cue, Parameters<Sound["play"]>[0]> = { right: "right", miss: "place", saved: "tap" };

export default function Game({ content, look, onFinish, onLeave, settings }: GameProps<Item>) {
  const out = useRef({ onFinish, onLeave });
  out.current = { onFinish, onLeave };
  const [sound] = useState(() => new Sound());
  const [session] = useState(
    () =>
      new Session({
        items: content.items,
        how: savedHow(),
        flat: !has3D(),
        fresh: !localStorage.getItem(PLAYED),
        onStarted: () => save(PLAYED, "yes"),
        onHow: (how) => save(HOW, how),
        onCue: (cue) => sound.play(cues[cue]),
        onFinish: (result) => out.current.onFinish(result),
        onLeave: () => out.current.onLeave?.(),
      }),
  );
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [street, setStreet] = useState<Street | null>(null);
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => () => sound.close(), [sound]);
  // Another look builds another street, and one wants to see it.
  const [seen, setSeen] = useState(look);
  useEffect(() => {
    if (seen === look) return;
    setSeen(look);
    if (session.state.menu) session.back();
  }, [seen, look, session]);

  const { how, deep } = session;
  useBack(deep, () => session.back());
  const task = taskView(session);
  const press = (index: number) => session.press(index);
  const { round } = state;

  return (
    // Sound may start only after a touch or a key, wherever it is.
    <div className="gt-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="גאומטריה"
        full
        onBack={deep || onLeave ? () => session.back() : undefined}
        aside={
          <>
            {task && <Progress steps label="ההתקדמות שלי" value={task.done} max={task.total} />}
            {state.screen !== "learn" && (
              <SettingsButton open={state.menu} onPress={() => session.toggleMenu()} />
            )}
          </>
        }
      >
        <div className="gt" data-menu={state.menu || undefined}>
          {how !== "solve" && (
            <World
              key={look}
              look={look}
              calm={calm}
              sound={sound}
              onReady={(s) => {
                setStreet(s);
                session.attach(s && streetScene(s, sound));
              }}
              onPick={press}
              onEnter={() => session.enter()}
              onTouch={(i) => session.touch(i)}
              onOff={() => session.goFlat()}
            >
              {content.title}. תוכן: {content.credit}
            </World>
          )}
          {task && (
            <Play task={task} session={session} street={street} press={press}>
              {state.together && <Together state={state.together} session={session} />}
            </Play>
          )}
          {state.screen === "learn" && <Learn calm={calm} onDone={(to) => session.begin(to)} />}
          {state.screen === "over" && (
            <Summary summary={summaryOf(round)} onNext={(to) => session.begin(to)} />
          )}
          {state.menu && (
            <section className="gt-sheet gt-menu" aria-label="הגדרות">
              <div className="b-panel">
                <Choices title="מה עושים">
                  <Button look="quiet" onClick={() => session.learn()}>
                    לומדים
                  </Button>
                  {(["practice", "test"] as Stage[]).map((stage) => (
                    <Button
                      key={stage}
                      look="quiet"
                      aria-pressed={state.screen === "play" && round.stage === stage}
                      onClick={() => session.begin(stage)}
                    >
                      {stage === "test" ? "מבחן" : "מתאמנים"}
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
                {state.flat ? (
                  <p className="b-note">הרחוב התלת-ממדי לא נפתח במכשיר הזה, אז המשימות מופיעות בציור.</p>
                ) : (
                  <Choices title="איך משחקים">
                    {ways.map(([id, title]) => (
                      <Button
                        key={id}
                        look="quiet"
                        aria-pressed={how === id}
                        onClick={() => session.setHow(id)}
                      >
                        {title}
                      </Button>
                    ))}
                  </Choices>
                )}
                {settings}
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
