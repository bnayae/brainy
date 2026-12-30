import type { GameProps } from "@brainy/game-sdk";
import { Button, Frame, Progress } from "@brainy/ui";
import { has3D, Sound, type Street } from "@brainy/world/street";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Cue, type How, type Item, intro, Session, type Stage, summaryOf, taskView } from "../logic";
import { Speaker, Ways } from "./icons";
import { Learn } from "./Learn";
import { Play } from "./Play";
import { Summary } from "./Summary";
import { streetScene } from "./scene";
import { Together } from "./Together";
import { World } from "./World";
import "./game.css";

const HOW = "brainy.triangles.how";
const ways: [How, string, string][] = [
  ["do", "עושים", "נכנסים לעיגול ולוחצים, או רצים אל הגג ונוגעים"],
  ["watch", "פותרים ורואים", "בוחרים גג, והדמות עושה"],
  ["solve", "רק פותרים", "אותן משימות בציור"],
];
const savedHow = (): How => {
  const how = localStorage.getItem(HOW);
  return ways.find((w) => w[0] === how)?.[0] ?? "do";
};
const saveHow = (how: How) => {
  try {
    localStorage.setItem(HOW, how);
  } catch {
    // Private browsing: the way is chosen again next time.
  }
};
const cues: Record<Cue, Parameters<Sound["play"]>[0]> = { right: "right", miss: "place", saved: "tap" };

export default function Game({ content, look, onFinish, onLeave }: GameProps<Item>) {
  const out = useRef({ onFinish, onLeave });
  out.current = { onFinish, onLeave };
  const [sound] = useState(() => new Sound());
  const [session] = useState(
    () =>
      new Session({
        items: content.items,
        how: savedHow(),
        flat: !has3D(),
        onHow: saveHow,
        onCue: (cue) => sound.play(cues[cue]),
        onFinish: (result) => out.current.onFinish(result),
        onLeave: () => out.current.onLeave(),
      }),
  );
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [street, setStreet] = useState<Street | null>(null);
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => () => sound.close(), [sound]);

  const { how } = session;
  const task = taskView(session);
  const begin = (stage: Stage) => {
    sound.wake();
    session.begin(stage);
  };
  const press = (index: number) => {
    sound.wake();
    session.press(index);
  };

  const waysList = (
    <div className="gt-ways">
      {ways.map(([id, title, text]) => (
        <Button
          key={id}
          look="quiet"
          aria-pressed={how === id}
          disabled={state.flat && id !== "solve"}
          onClick={() => session.setHow(id)}
        >
          {title}
          <small>{text}</small>
        </Button>
      ))}
      {state.flat && <p className="b-note">הרחוב התלת-ממדי לא נפתח במכשיר הזה, אז המשימות מופיעות בציור.</p>}
    </div>
  );

  return (
    <Frame
      title="גאומטריה"
      full
      onBack={() => session.back()}
      aside={
        <>
          {task && <Progress steps label="ההתקדמות שלי" value={task.done} max={task.total} />}
          {task && (
            <Button
              look="quiet"
              aria-label="איך משחקים"
              aria-expanded={state.choosing}
              onClick={() => session.toggleWays()}
            >
              <Ways />
            </Button>
          )}
          <Button
            look="quiet"
            aria-label="צליל"
            aria-pressed={loud}
            className="gt-sound"
            onClick={() => {
              sound.on = !sound.on;
              sound.wake();
              setLoud(sound.on);
            }}
          >
            <Speaker on={loud} />
          </Button>
        </>
      }
    >
      <div className="gt">
        {how !== "solve" && (
          <World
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
          />
        )}
        {state.screen === "door" && (
          <section className="gt-sheet" aria-label="רחוב הגגות">
            <div className="b-panel gt-door">
              <h2>{content.title}</h2>
              <p>{intro}</p>
              <div className="b-row gt-actions">
                <Button onClick={() => session.learn()}>לומדים</Button>
                <Button look="quiet" onClick={() => begin("practice")}>
                  מתאמנים
                </Button>
                <Button look="quiet" onClick={() => begin("test")}>
                  למבחן
                </Button>
              </div>
              <h3>איך משחקים</h3>
              {waysList}
              <p className="b-note">תוכן: {content.credit}</p>
            </div>
          </section>
        )}
        {state.screen === "learn" && <Learn calm={calm} onDone={begin} />}
        {task && (
          <Play task={task} session={session} street={street} press={press}>
            {state.together && <Together state={state.together} session={session} />}
          </Play>
        )}
        {state.screen === "over" && state.round && (
          <Summary summary={summaryOf(state.round)} onNext={begin} />
        )}
        {task && state.choosing && (
          <section className="gt-sheet" aria-label="איך משחקים">
            <div className="b-panel gt-door">
              <h2>איך משחקים</h2>
              <p>אפשר להחליף באמצע. ההתקדמות נשמרת.</p>
              {waysList}
            </div>
          </section>
        )}
      </div>
    </Frame>
  );
}
