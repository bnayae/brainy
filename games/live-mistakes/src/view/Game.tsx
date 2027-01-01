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
  Steps,
  Stick,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import { type Hall, mirrorFiles, type Side } from "@brainy/world/mirrors";
import { has3D, Sound } from "@brainy/world/street";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { type Pair, Session, told } from "../logic";
import { useKeys } from "./keys";
import { Mirrors } from "./Mirrors";
import { Slowly } from "./Slowly";
import { Scene } from "./scene";
import { Drawn, lines } from "./signs";
import { Written } from "./words";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = mirrorFiles;

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: {
  session?: Session;
  now?: Pick<GameProps<Pair>, "onSave" | "onFinish" | "onMoment">;
} = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.session = undefined;
};

/** What goes on where nothing has to be chosen, for a screen reader. */
const on = { oops: "מה השתנה בפה?", yes: "עכשיו רק לשמוע", told: "הלאה", end: "שוב מההתחלה" } as const;

export default function Game({
  content,
  character,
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
}: GameProps<Pair>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      pairs: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [scene] = useState(() => new Scene(session, sound));
  const [hall, setHall] = useState<Hall | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<Side | null>(null);
  const [near, setNear] = useState<Side | null>(null);
  const [menu, setMenu] = useState(false);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  const [frames] = useState(() => new Set<() => void>());
  useEffect(
    () => () => {
      scene.dispose();
      sound.close();
    },
    [scene, sound],
  );
  useEffect(() => {
    const save = () => kept.now?.onSave?.(session.begun);
    save();
    const stop = session.subscribe(save);
    return () => void stop();
  }, [session]);
  // While the map lies over it all of it stands still.
  useEffect(() => {
    hall?.rest(!!covered);
  }, [hall, covered]);
  // Without the 3D there are only the voices, and what the mouths do is told in words.
  useEffect(() => {
    if (flat) scene.attach(null);
  }, [flat, scene]);
  const ready = useCallback(
    (h: Hall | null) => {
      setHall(h);
      if (!h) return setNear(null);
      // Whoever came here by a press has allowed the sound already.
      if (navigator.userActivation?.hasBeenActive) sound.wake();
      scene.attach(h);
    },
    [scene, sound],
  );

  const { step, pair, at, chosen } = state;
  const act = useCallback(() => {
    if (session.chooses) {
      const side = hall?.spot ?? null;
      if (session.can(side)) session.choose(side);
    } else session.next();
  }, [hall, session]);
  const over = menu || near !== null;
  const walks = !!hall && !over && !covered;
  const walk = useCallback(() => help.set(false), [help.set]);
  useKeys(hall, walks, act, walk);
  /** Comes near a mouth: the one that one stands before, or the one that has something to show now. */
  const slowly = () => {
    sound.wake();
    hall?.steer(0, 0);
    const word =
      step === "told" ? (state.heard ?? "want") : step === "oops" || step === "see" ? "got" : "want";
    setNear(spot ?? (state.sides[0] === word ? 0 : 1));
  };

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(near !== null);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    setNear(null);
  };
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);
  const out = ways?.[0]?.go ?? onLeave;

  const { title, more } = told(state);
  const goes = step === "oops" || step === "yes" || step === "told" || step === "end" ? step : null;
  const choose = session.can(spot);
  const silent = step === "ear" && !loud;
  const say = goes
    ? "לוחצים על החץ כדי להמשיך."
    : choose
      ? "לוחצים על הכפתור מימין כדי לבחור במראה הזאת."
      : step === "see" && spot !== null && spot === chosen
        ? "זה הפה שאמר את המילה האחרת. הולכים לעיגול השני."
        : "הולכים לעיגול שלפני אחת המראות. נגיעה במראה משמיעה אותה שוב.";
  const mid = session.begun && {
    title: `${pair.want.id} או ${pair.got.id}`,
    drawing: <Drawn d={lines.hear} />,
  };
  const ears = step === "ear";

  return (
    <div
      className="lm-all"
      onPointerDownCapture={() => sound.wake()}
      onPointerUpCapture={() => {
        sound.wake();
        scene.woke();
      }}
      onKeyDownCapture={() => sound.wake()}
    >
      <Frame
        title="הטעות קמה לחיים"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${pair.id} ${step}`}
              missed={step === "see"}
              hint={near === null && session.hints && { more: false, go: () => session.hint() }}
              steps={
                !!hall &&
                near === null &&
                !ears &&
                step !== "end" && { name: "לראות לאט איך אומרים", go: slowly }
              }
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="lm" data-menu={menu || undefined} data-near={near !== null || undefined}>
          {flat ? (
            <div className="lm-flat" />
          ) : (
            <Mirrors
              character={character}
              calm={calm}
              sound={sound}
              state={state}
              near={near}
              onReady={ready}
              onSpot={setSpot}
              onFrame={() => {
                for (const f of frames) f();
              }}
              onHear={(side) => {
                if (near === null) scene.hear(side);
                else void hall?.speech[near].play("slow");
              }}
              onOff={() => setFlat(true)}
            />
          )}
          {(hall || flat) && !over && (
            <>
              <div className="lm-at b-over">
                <Steps step={at} of={session.pairs.length} />
              </div>
              <div className="b-panel b-over lm-ask" data-step={step} aria-live="polite">
                <h2>
                  {title.map((t) =>
                    typeof t === "string" ? t : <Written key={t.word} pair={pair} which={t.word} />,
                  )}
                </h2>
                <p>{silent ? "הקול כבוי. אפשר להדליק אותו בהגדרות." : more}</p>
              </div>
            </>
          )}
          {flat && !over && session.chooses && (
            <div className="lm-choices b-over">
              {([0, 1] as const).map((i) => {
                const word = pair[ears ? (i ? "got" : "want") : state.sides[i]];
                return (
                  <div key={i}>
                    <Button look="quiet" aria-disabled={!session.can(i)} onClick={() => session.choose(i)}>
                      {ears ? word.means : word.mouth}
                    </Button>
                    {!ears && (
                      <Button look="quiet" aria-label={`לשמוע: ${word.mouth}`} onClick={() => scene.hear(i)}>
                        <Drawn d={lines.hear} />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {walks && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                hall.steer(x, y);
              }}
            />
          )}
          {(hall || flat) && !over && (
            <>
              {goes ? (
                <Next>
                  <Go
                    to={goes === "end" ? "again" : "next"}
                    name={on[goes]}
                    data-next
                    onClick={() => session.next()}
                  />
                </Next>
              ) : (
                choose && (
                  <Action name="לבחור במראה הזאת" ready calls onPress={act}>
                    <Drawn d={lines.choose} />
                  </Action>
                )
              )}
              {step !== "end" && (hall || ears) && (
                <div className="lm-more b-over">
                  <Button
                    look="quiet"
                    aria-label={ears ? "לשמוע שוב" : "לראות לאט איך אומרים"}
                    onClick={() => (ears ? scene.again() : slowly())}
                  >
                    <Drawn d={ears ? lines.hear : lines.snail} />
                  </Button>
                </div>
              )}
              {tips && hall && <Tip text={say} />}
              <p className="lm-heard" role="status">
                {spot !== null && session.chooses ? `העיגול של המראה ${spot ? "הימנית" : "השמאלית"}` : ""}
              </p>
            </>
          )}
          {hall && near !== null && !menu && (
            <Slowly
              hall={hall}
              state={state}
              side={near}
              frames={frames}
              onSide={setNear}
              onClose={() => setNear(null)}
            />
          )}
          {menu && (
            <Menu
              menu={signs}
              topics={signsOf(
                [
                  learnTopic(session, () => {
                    setMenu(false);
                    setNear(null);
                  }),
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
          {leaving && <Wash onDone={() => leaving.go()} />}
        </div>
      </Frame>
    </div>
  );
}

/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  return {
    id: "learn",
    name: "לימוד",
    ask: "איזה זוג מילים?",
    words: ["ללמוד", "learn", "אנגלית", "הגייה", "צליל"],
    items: session.pairs.map(({ id, want, got }) => ({
      id,
      name: `${want.id}, ${got.id}`,
      note: `${want.means} או ${got.means}`,
      words: [want.id, got.id, want.means, got.means],
      on: session.state.pair.id === id,
      pick: () => {
        close();
        session.begin(id);
      },
    })),
  };
}
