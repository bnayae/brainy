import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import {
  Action,
  Button,
  Frame,
  Go,
  Help,
  Menu,
  Next,
  SettingsButton,
  Stick,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import { has3D, Sound } from "@brainy/world/street";
import { vessel as place, type Vessel } from "@brainy/world/vessel";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { type Journey, Session, type Start, soFar } from "../logic";
import words from "../packs/words.json";
import { stepsOf } from "./flat";
import { Guide, NAME } from "./Guide";
import { useKeys } from "./keys";
import { Drawn, type Line } from "./signs";
import { World } from "./World";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [place.file, ...Object.values(place.pictures)];

/** Where one may begin again, as it is called in the menu. */
const parts: { id: Start; name: string; note: string }[] = [
  { id: "trunk", name: "מהתחלה", note: "כלי הדם הרחב" },
  { id: "near", name: "לפני המזלג השני", note: "להשוות שוב" },
  { id: "venule", name: "ליד הפצע", note: "לצאת דרך הדופן" },
];
/** What stays when the player goes to another place and comes back. */
const kept: { session?: Session; now?: Pick<GameProps<Journey>, "onSave" | "onFinish" | "onMoment"> } = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.session = undefined;
};

export default function Game({
  content,
  onFinish,
  onLeave,
  onMoment,
  onSave,
  topics,
  tips,
  ways,
  onMap,
  covered,
  saved,
  keep,
}: GameProps<Journey>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      journeys: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
      keep,
    });
    // Whoever left at the end begins another journey.
    kept.session.next();
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [vessel, setVessel] = useState<Vessel | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  /** Where the journey goes on that waited here. A new one begins at its beginning. */
  const [waited] = useState(() => ({ at: session.state.at, from: session.begun?.from }));
  useEffect(() => () => sound.close(), [sound]);
  useEffect(() => {
    const save = () => kept.now?.onSave?.(session.begun);
    save();
    const stop = session.subscribe(save);
    return () => void stop();
  }, [session]);

  const over = menu || guide;
  // While something lies over it, all of it stands still: nobody is carried past a fork while reading.
  useEffect(() => {
    vessel?.rest(!!covered || over);
    sound.quiet(!!covered || over);
  }, [vessel, sound, covered, over]);

  const { moment, journey } = state;
  const done = session.done;
  const swims = !!vessel && !over && !covered && !done;
  const act = useCallback(() => {
    if (session.done) return session.next();
    vessel?.act();
  }, [session, vessel]);
  const stir = useCallback(() => help.set(false), [help.set]);
  useKeys(vessel, !!vessel && !over && !covered, act, stir);

  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(guide);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    setGuide(false);
  };
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);
  // The way out is to where one came in, and that is the hall with the skeleton on its floor.
  const out = onLeave ?? ways?.at(-1)?.go;

  const told = words[moment];
  const more = state.hint ? "מחכים רגע לפני המזלג, וסופרים את הנקודות הזוהרות בכל צד." : told.more;
  const holds = moment === "beside" ? "hold" : moment === "hold" ? "push" : "dash";
  const does: Record<string, string> = { hold: "להיאחז בדופן", push: "להידחק החוצה", dash: "לשחות מהר" };
  const say = done
    ? "הדגל מחזיר אל ההיכל, והחץ העגול יוצא למסע חדש."
    : holds === "dash"
      ? "הסטיק משמאל מזיז לכל הצדדים. הכפתור מימין דוחף קדימה."
      : `לוחצים על הכפתור מימין: ${does[holds]}.`;
  const mid = session.begun && {
    title: "המסע בכלי הדם",
    drawing: <Drawn d="flow" />,
    help: () => setGuide(true),
  };
  const begin = (id: Start) => {
    setMenu(false);
    session.from(id);
    vessel?.again(id);
  };

  return (
    <div className="vj-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="המסע בכלי הדם"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${state.at} ${moment}`}
              missed={moment === "lost" || moment === "missed"}
              so={soFar(state)}
              hint={session.hints && { more: false, go: () => session.hint() }}
              steps={{ name: NAME, go: () => setGuide(true) }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="vj" data-menu={menu || undefined}>
          {flat ? (
            <div className="vj-flat" />
          ) : (
            <World
              key={journey.id}
              turns={journey.turns}
              from={state.at === waited.at ? waited.from : undefined}
              calm={calm}
              sound={sound}
              onReady={setVessel}
              onTold={(t) => session.on(t)}
              onOff={() => setFlat(true)}
            />
          )}
          {(vessel || flat) && !over && (
            <div className="b-panel b-over vj-ask" data-told={done ? "right" : "ask"} aria-live="polite">
              <h2>{told.title}</h2>
              <p>{more}</p>
            </div>
          )}
          {flat && !over && (
            <div className="vj-choices b-over">
              {stepsOf(state, journey.turns).map((s) => (
                <Button
                  key={s.name}
                  look="quiet"
                  onClick={() => {
                    for (const e of s.does) session.on(e);
                  }}
                >
                  {s.name}
                </Button>
              ))}
            </div>
          )}
          {swims && (
            <Stick
              onMove={(x, y) => {
                if (x || y) stir();
                vessel.steer(x, y);
              }}
            />
          )}
          {(vessel || flat) && !over && done && (
            <Next>
              {out && (
                <Go to="end" data-next name="לחזור להיכל השלדים" onClick={() => setLeaving({ go: out })} />
              )}
              <Go to="again" look={out && "quiet"} name="למסע חדש" onClick={act} />
            </Next>
          )}
          {swims && (
            <Action name={does[holds] ?? ""} ready calls={holds !== "dash"} onPress={act}>
              <Drawn d={holds as Line} />
            </Action>
          )}
          {tips && vessel && !over && <Tip text={say} />}
          {guide && <Guide onClose={() => setGuide(false)} />}
          {menu && (
            <Menu
              menu={signs}
              topics={signsOf(
                [
                  {
                    id: "learn",
                    name: "לימוד",
                    ask: "מאיפה ממשיכים?",
                    words: ["ללמוד", "learn", "דם", "חיסון"],
                    items: parts.map((p) => ({ ...p, words: ["דם", "מסע"], pick: () => begin(p.id) })),
                  } satisfies MenuTopic,
                  soundTopic(loud, (on) => {
                    sound.on = on;
                    setLoud(on);
                  }),
                ],
                topics,
                { close: () => setMenu(false), leave: (go) => setLeaving({ go }) },
              )}
            >
              {content.title}. תוכן: {content.credit}
            </Menu>
          )}
          {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
        </div>
      </Frame>
    </div>
  );
}
