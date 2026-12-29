import type { GameProps } from "@brainy/game-sdk";
import { Button, Frame, Progress } from "@brainy/ui";
import { has3D, Sound, type Street } from "@brainy/world/street";
import { useEffect, useRef, useState } from "react";
import { Speaker, Ways } from "./icons";
import type { Item } from "./item";
import { Learn } from "./Learn";
import { type How, Play } from "./Play";
import { correct, newRound, PER_ROUND, type Round, type Stage } from "./round";
import { Summary } from "./Summary";
import { World } from "./World";
import "./game.css";

const HOW = "brainy.triangles.how";
const ways: [How, string, string][] = [
  ["do", "עושים", "רצים ברחוב ועונים בנגיעה או בכדור"],
  ["watch", "פותרים ורואים", "בוחרים מספר, והדמות עושה"],
  ["solve", "רק פותרים", "אותן משימות בציור"],
];
const savedHow = (): How => {
  const how = localStorage.getItem(HOW);
  return ways.find((w) => w[0] === how)?.[0] ?? "do";
};

export default function Game({ content, look, onFinish, onLeave }: GameProps<Item>) {
  const [screen, setScreen] = useState<"door" | "learn" | "play">("door");
  const [round, setRound] = useState<Round | null>(null);
  const [how, setHow] = useState<How>(savedHow);
  const [choosing, setChoosing] = useState(false);
  const [flat, setFlat] = useState(() => !has3D());
  const [street, setStreet] = useState<Street | null>(null);
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const used = useRef(new Set<Item>());
  const pick = useRef<(index: number) => void>(() => {});
  const started = useRef(0);
  useEffect(() => () => sound.close(), [sound]);

  const real: How = flat ? "solve" : how;
  const begin = (stage: Stage) => {
    sound.wake();
    started.current = Date.now();
    setRound(newRound(content.items, stage, used.current));
    setScreen("play");
  };
  const change = (r: Round) => {
    setRound(r);
    if (r.phase !== "over") return;
    street?.cheer();
    // Only a test is a score. Practice is for trying.
    if (r.stage === "test")
      onFinish({ correct: correct(r), total: PER_ROUND, durationMs: Date.now() - started.current });
  };
  const choose = (next: How) => {
    setHow(next);
    setChoosing(false);
    try {
      localStorage.setItem(HOW, next);
    } catch {
      // Private browsing: the way is chosen again next time.
    }
  };
  const back = () => {
    if (choosing) setChoosing(false);
    else if (screen === "door") onLeave();
    else {
      setRound(null);
      setScreen("door");
    }
  };
  const playing = screen === "play" && round && round.phase !== "over";

  const waysList = (
    <div className="gt-ways">
      {ways.map(([id, title, text]) => (
        <Button
          key={id}
          look="quiet"
          aria-pressed={real === id}
          disabled={flat && id !== "solve"}
          onClick={() => choose(id)}
        >
          {title}
          <small>{text}</small>
        </Button>
      ))}
      {flat && <p className="b-note">הרחוב התלת-ממדי לא נפתח במכשיר הזה, אז המשימות מופיעות בציור.</p>}
    </div>
  );

  return (
    <Frame
      title="גאומטריה"
      full
      onBack={back}
      aside={
        <>
          {playing && (
            <Progress
              steps
              label="ההתקדמות שלי"
              value={round.index + (round.phase === "right" ? 1 : 0)}
              max={round.items.length}
            />
          )}
          {playing && (
            <Button
              look="quiet"
              aria-label="איך משחקים"
              aria-expanded={choosing}
              onClick={() => setChoosing(!choosing)}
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
        {real !== "solve" && (
          <World
            look={look}
            calm={calm}
            sound={sound}
            onReady={setStreet}
            onPick={(i) => pick.current(i)}
            onOff={() => setFlat(true)}
          />
        )}
        {screen === "door" && (
          <section className="gt-sheet" aria-label="רחוב הגגות">
            <div className="b-panel gt-door">
              <h2>{content.title}</h2>
              <p>שלושה משולשים, ורק אחד מתאים. מה מבדיל ביניהם?</p>
              <div className="b-row gt-actions">
                <Button onClick={() => setScreen("learn")}>לומדים</Button>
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
        {screen === "learn" && <Learn calm={calm} onDone={begin} />}
        {playing && (
          <Play
            round={round}
            setRound={change}
            street={street}
            how={real}
            sound={sound}
            pool={content.items}
            pick={pick}
            held={choosing}
          />
        )}
        {screen === "play" && round?.phase === "over" && <Summary round={round} onNext={begin} />}
        {playing && choosing && (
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
