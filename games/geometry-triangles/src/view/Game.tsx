import type { GameProps, Midway } from "@brainy/game-sdk";
import {
  Button,
  Frame,
  Help,
  Menu,
  Progress,
  SettingsButton,
  signsOf,
  soundTopic,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import { has3D, Sound, type Street, streetFiles } from "@brainy/world/street";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Cue, type How, type Item, Session, soFar, summaryOf, taskOf, taskView } from "../logic";
import { Drawing } from "./drawing";
import { Learn } from "./Learn";
import { Play } from "./Play";
import { Summary } from "./Summary";
import { streetScene } from "./scene";
import { Together } from "./Together";
import { learnTopic } from "./topics";
import { World } from "./World";
import "./game.css";

/** What this place is made of, so that it can be brought ahead. */
export const files = streetFiles;

const HOW = "brainy.triangles.how";
const ways: [How, string, string][] = [
  ["do", "עושים", "רצים אל המשולש ופועלים"],
  ["watch", "פותרים ורואים", "בוחרים, והדמות פועלת"],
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

/** A round waits here while the player is in another place, and goes on when they come back. */
let kept: Session | undefined;
let now: { cue(cue: Cue): void; finish: GameProps<Item>["onFinish"]; leave?(): void };
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept = undefined;
};

export default function Game({
  content,
  look,
  character,
  onFinish,
  onLeave,
  topics,
  tips,
  ways: to,
  from,
  onMap,
  covered,
  saved,
  onSave,
  keep: memory,
}: GameProps<Item>) {
  // One gate for now. When there are more places, the world decides where each gate stands.
  const way = to?.[0];
  const [away, setAway] = useState(!!way && way.id === from);
  // On the way to the gate from the summary, which then is out of the way, and through it.
  const [going, setGoing] = useState(false);
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  const [sound] = useState(() => new Sound());
  const [session] = useState(() => {
    // Who left at the end of a round comes back to a new one.
    if (kept?.state.screen === "over") kept.begin("practice");
    kept ??= new Session({
      saved,
      keep: memory,
      how: savedHow(),
      flat: !has3D(),
      onHow: (how) => save(HOW, how),
      onCue: (cue) => now.cue(cue),
      onFinish: (result) => now.finish(result),
      onLeave: () => now.leave?.(),
    });
    return kept;
  });
  // The session may be older than this screen, so it talks to whichever is there.
  now = { cue: (cue) => sound.play(cues[cue]), finish: onFinish, leave: onLeave };
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [street, setStreet] = useState<Street | null>(null);
  // The map covers all of it: nothing moves behind it.
  useEffect(() => street?.rest(!!covered), [street, covered]);
  const keep = useRef(onSave);
  keep.current = onSave;
  const waits = JSON.stringify(session.saved);
  useEffect(() => {
    if (waits !== undefined) keep.current?.(JSON.parse(waits));
  }, [waits]);
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => () => sound.close(), [sound]);
  // Whoever left had enough of what was told here.
  useEffect(() => () => session.moveOn(), [session]);
  // Another look builds another street, and one wants to see it.
  const [seen, setSeen] = useState(look);
  useEffect(() => {
    if (seen === look) return;
    setSeen(look);
    if (session.state.menu) session.back();
  }, [seen, look, session]);

  const { how, deep } = session;
  /** There is no street, so what is explained is on paper. */
  const flat = how === "solve";
  const menu = useMenu(state.menu, () => session.back());
  const listens = !!menu.at.heard;
  useEffect(() => sound.hush(listens), [sound, listens]);
  const help = useHelp();
  useBack(
    state.menu ? menu.steps : Number(deep) + Number(help.open),
    () => {
      if (state.menu) menu.back();
      else if (help.open) help.set(false);
      else session.back();
    },
    covered,
  );
  const signs = signsOf(
    [
      learnTopic(session, ways),
      soundTopic(loud, (on) => {
        sound.on = on;
        setLoud(on);
      }),
    ],
    topics,
    { close: () => session.back(), leave: (go) => setLeaving({ go }) },
  );
  const task = taskView(session);
  const press = (index: number) => session.press(index);
  const { round } = state;
  const asked = taskOf(round);
  const mid: Midway | undefined =
    state.screen === "over"
      ? undefined
      : {
          title:
            round.stage === "test"
              ? "המבחן מחכה בדיוק מהמקום שעצרת בו"
              : asked?.stand === "statue"
                ? "הפסלים שלך עוד מחכים לתשובה"
                : "הגגות שלך עוד מחכים לתשובה",
          drawing: asked && <Drawing shape={asked.things[0]} stand={asked.stand} index={0} />,
          help: task?.help.steps ? () => session.learn() : undefined,
        };

  return (
    // Sound may start only after a touch or a key, wherever it is.
    <div className="gt-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="גאומטריה"
        full
        onBack={deep || onLeave ? () => session.back() : undefined}
        onMap={onMap && (() => onMap(mid))}
        aside={
          <>
            {task && !task.steps && !task.answers && (
              <Progress steps label="ההתקדמות שלי" value={task.done} max={task.total} />
            )}
            {task && (
              <Help
                help={help}
                about={`${state.round.index} ${state.round.phase}`}
                missed={task.help.missed}
                so={soFar(round)}
                // At the gate the question isn't in the picture, and neither is what a hint speaks of.
                hint={
                  task.help.hint && !(away && !state.flat) && { more: !!task.hints, go: () => session.hint() }
                }
                steps={task.help.steps && { name: "איך מזהים?", go: () => session.learn() }}
                alone={task.help.alone && (() => session.begin("practice"))}
              />
            )}
            {!(flat && state.screen === "learn") && (
              <SettingsButton open={state.menu} onPress={() => session.toggleMenu()} />
            )}
          </>
        }
      >
        <div className="gt" data-menu={state.menu || undefined} data-help={help.open || undefined}>
          {how !== "solve" && (
            <World
              key={look}
              look={look}
              character={character}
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
              gate={!!way}
              arrive={!!way && way.id === from}
              onGate={setAway}
              onThrough={() => way && setLeaving(way)}
            >
              {content.title}. תוכן: {content.credit}
            </World>
          )}
          {task && (
            <Play
              task={task}
              character={character}
              session={session}
              street={street}
              press={press}
              covered={covered}
              tips={tips}
              way={way}
              away={away && !state.flat}
            >
              {flat && state.together && <Together state={state.together} session={session} />}
            </Play>
          )}
          {flat && state.screen === "learn" && (
            <Learn
              covered={covered}
              onSkip={() => session.back()}
              onDone={() => (state.round.phase === "over" ? session.begin("practice") : session.back())}
              onTest={() => session.begin("test")}
            />
          )}
          {flat && state.screen === "over" && !going && (
            <Summary summary={summaryOf(round)} onNext={(stage) => session.begin(stage)}>
              {way && (
                <Button
                  look="quiet"
                  onClick={() => {
                    setGoing(true);
                    if (street) void street.goThrough();
                    else way.go();
                  }}
                >
                  אל {way.title}
                </Button>
              )}
            </Summary>
          )}
          {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
          {state.menu && (
            <Menu topics={signs} menu={menu}>
              {content.title}. תוכן: {content.credit}
            </Menu>
          )}
        </div>
      </Frame>
    </div>
  );
}
