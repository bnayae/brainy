import type { GameProps, Midway } from "@brainy/game-sdk";
import {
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
import { has3D, Sound } from "@brainy/world/street";
import type { Yard } from "@brainy/world/yard";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type Cue, endOf, type GroundOf, type Kind, type Round, type Seen, viewOf } from "../logic";
import { Play } from "./Play";
import type { Place } from "./place";
import { Summary } from "./Summary";
import { Together } from "./Together";
import { learnTopic } from "./topics";
import { World } from "./World";
import { wayAt } from "./ways";
import "./game.css";

const cues: Record<Cue, Parameters<Sound["play"]>[0]> = {
  right: "right",
  miss: "place",
  saved: "tap",
  count: "tap",
  turn: "tap",
};

/** What is around a place, by the ids of the games there. */
export interface Around {
  /** Where the way back leads, to the right, when the player didn't come from somewhere else. */
  back: string;
  /** Another place, to the left, and what is drawn for it on the action button. */
  onward?: { id: string; drawing: ReactNode };
}
/** What stays when the player goes to another place and comes back. */
export interface Kept<K extends Kind, G extends GroundOf<K>> {
  /** The place that the player came from. The way back leads there, also after a visit to the place onward. */
  home?: string;
  round?: Round<K, G>;
  now?: { cue(cue: Cue): void; finish: GameProps<K["item"]>["onFinish"]; leave(): void };
}

/** Which demonstrations were seen on this device, in this place. */
function seenIn(id: string): Seen {
  const key = `brainy.demo.${id}`;
  const all = new Set<string>();
  try {
    for (const stage of (localStorage.getItem(key) ?? "").split(" ")) all.add(stage);
  } catch {
    // Where nothing can be kept, it is remembered until the page closes.
  }
  return {
    has: (stage) => all.has(stage),
    add: (stage) => {
      all.add(stage);
      try {
        localStorage.setItem(key, [...all].join(" ").trim());
      } catch {
        // As above.
      }
    },
  };
}

/** The whole game in one of the places. */
export function Screen<K extends Kind, G extends GroundOf<K>>({
  place,
  around,
  kept,
  content,
  look,
  character,
  onFinish,
  onLeave,
  topics,
  tips,
  ways,
  from,
  onMap,
  covered,
  saved,
  onSave,
}: GameProps<K["item"]> & { place: Place<K, G>; around: Around; kept: Kept<K, G> }) {
  if (from !== undefined && from !== around.onward?.id && ways?.some((w) => w.id === from)) kept.home = from;
  const way = ways?.find((w) => w.id === (kept.home ?? around.back));
  const other = ways?.find((w) => w.id === around.onward?.id);
  /** out: the explorer runs to the side. gone: the light covers the screen, and the other place opens. */
  const [leaving, setLeaving] = useState<"out" | "gone" | null>(null);
  const [target, setTarget] = useState<(() => void) | undefined>();
  const [sound] = useState(() => new Sound());
  const [session] = useState(() => {
    // Who left at the end comes back to a new floor.
    const old = kept.round?.state;
    if (old?.screen === "over")
      kept.round?.practice(
        old.test ? place.stageOf(old.test.subject) : (kept.round.lesson.stages[0] as K["stage"]),
      );
    kept.round ??= place.begin({
      items: content.items,
      saved,
      flat: !has3D(),
      seen: seenIn(content.gameId),
      onCue: (cue) => kept.now?.cue(cue),
      onFinish: (result) => kept.now?.finish(result),
      onLeave: () => kept.now?.leave(),
    });
    return kept.round;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [yard, setYard] = useState<Yard | null>(null);
  // The map covers all of it: nothing moves behind it, and nothing is heard.
  useEffect(() => yard?.rest(!!covered), [yard, covered]);
  const keep = useRef(onSave);
  keep.current = onSave;
  const waits = JSON.stringify(session.saved);
  useEffect(() => {
    if (waits !== undefined) keep.current?.(JSON.parse(waits));
  }, [waits]);
  const go = way ? way.go : onLeave;
  const run = (to: (() => void) | undefined, side: 1 | -1) => {
    if (!to || leaving) return;
    // The watch is closed first, or it would wait open when one comes back.
    if (session.state.aiming) session.back();
    if (!yard) return to();
    setTarget(() => to);
    setLeaving("out");
    void yard.leave(side).then(() => setLeaving("gone"));
  };
  // The session may be older than this screen, so it talks to whichever is there.
  kept.now = { cue: (cue) => sound.play(cues[cue]), finish: onFinish, leave: () => run(go, 1) };
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => () => sound.close(), [sound]);
  // Whoever left had enough of what was told here.
  useEffect(() => () => session.moveOn(), [session]);
  // Another look builds another world, and one wants to see it.
  const [seen, setSeen] = useState(look);
  useEffect(() => {
    if (seen === look) return;
    setSeen(look);
    if (session.state.menu) session.back();
  }, [seen, look, session]);

  const { deep } = session;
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
      learnTopic(place, session),
      soundTopic(loud, (on) => {
        sound.on = on;
        setLoud(on);
      }),
    ],
    topics,
    {
      close: () => session.back(),
      leave(go) {
        yard?.hush();
        setTarget(() => go);
        setLeaving("gone");
      },
    },
  );
  const { lesson } = session;
  const task = viewOf(state, lesson);
  const subject = state.test?.subject ?? lesson.words.subjectOf(state.course.stage);

  const mid: Midway | undefined = task
    ? {
        title: state.test ? "המבחן מחכה בדיוק מהמקום שעצרת בו" : place.say.waits,
        drawing: <place.Ground ground={session.ground} />,
        help: task.help.steps && !state.demo ? () => session.watch() : undefined,
      }
    : undefined;

  return (
    // Sound may start only after a touch or a key, wherever it is.
    <div className="ga-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title={place.title}
        full
        onBack={deep || go ? () => session.back() : undefined}
        onMap={onMap && (() => onMap(mid))}
        aside={
          <>
            {task && !task.over && !task.together && (
              <Progress steps label="ההתקדמות שלי" value={task.done} max={task.total} />
            )}
            {task && (
              <Help
                help={help}
                about={`${state.id} ${state.phase}`}
                missed={task.help.missed}
                hint={task.help.hint && { more: !!task.hints, go: () => session.hint() }}
                steps={task.help.steps && { name: "איך מחשבים?", go: () => session.watch() }}
                alone={task.help.alone && (() => session.practice(place.stageOf(subject)))}
              />
            )}
            <SettingsButton open={state.menu} onPress={() => session.toggleMenu()} />
          </>
        }
      >
        <div className="ga" data-menu={state.menu || undefined} data-help={help.open || undefined}>
          {!state.flat && (
            <World
              key={look}
              site={place.site}
              look={look}
              character={character}
              calm={calm}
              sound={sound}
              arrive={
                from === undefined ? undefined : from === way?.id ? 1 : from === other?.id ? -1 : undefined
              }
              sign={other?.title}
              onReady={(y) => {
                setYard(y);
                session.attach(y && place.scene(y, sound));
              }}
              onPick={(pad) => {
                const way = wayAt(pad);
                if (way !== null) return session.choose(way);
                const spot = (Object.keys(place.pads) as K["spot"][]).find((s) => place.pads[s] === pad);
                if (spot) session.press(spot);
              }}
              onEnter={() => session.arrive()}
              onStep={(x, y) => place.onStep?.(session, x, y)}
              onOff={() => session.goFlat()}
            >
              {content.title}. תוכן: {content.credit}
            </World>
          )}
          {task && (
            <Play
              place={place}
              task={task}
              character={character}
              session={session}
              yard={yard}
              covered={covered}
              tips={tips}
              away={!!leaving}
              onward={
                other && { title: other.title, drawing: around.onward?.drawing, go: () => run(other.go, -1) }
              }
            >
              {state.flat && state.together && (
                <Together place={place} state={state.together} session={session} />
              )}
            </Play>
          )}
          {state.flat && state.screen === "over" && !leaving && (
            <Summary
              place={place}
              summary={endOf(state, lesson)}
              onPractice={(subject) => session.practice(place.stageOf(subject))}
              onTest={(subject) => session.examine(subject)}
              ways={other ? [{ title: other.title, go: () => run(other.go, -1) }] : []}
            />
          )}
          {leaving === "gone" && <Wash onDone={() => target?.()} />}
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
