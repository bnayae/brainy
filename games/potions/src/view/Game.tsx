import { Example, type GameProps, type MenuTopic, show } from "@brainy/game-sdk";
import { sentence } from "@brainy/language";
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
import { Formula } from "@brainy/world/formula";
import { BOTTLES, badge, CAULDRON, PLACES, potionFiles, type Room } from "@brainy/world/potions";
import { has3D, Sound } from "@brainy/world/street";
import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { another, HINTS, type Recipe, Session, SHELF, soFar, type Task } from "../logic";
import { BADGE, Badges, badgesTopic } from "./badges";
import { Count } from "./Gauge";
import { Guide, Taste } from "./Guide";
import { useKeys } from "./keys";
import { Look } from "./Look";
import { onPot, Scene, wayOf } from "./scene";
import { Drawn, lines, MARK, Rings } from "./signs";
import { placed, World } from "./World";
import { example, LETTERS, NAMES, ONLY_HERE, POINTS, type Step, said, under } from "./words";
import "./game.css";

const SidePoints = lazy(() => import("@brainy/ui/points"));

/** What the place is made of, for whoever brings it before one gets here. */
export const files = potionFiles;

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: {
  session?: Session;
  now?: Pick<GameProps<Recipe>, "onSave" | "onFinish" | "onMoment">;
} = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.session = undefined;
};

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
  link,
}: GameProps<Recipe>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      recipes: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [scene] = useState(() => new Scene(session, sound));
  const gauge = useSyncExternalStore(scene.subscribe, () => scene.gauge);
  const [room, setRoom] = useState<Room | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [look] = useState(() => new Example<Step>());
  const [shown, setShown] = useState<{ task: Task; at: number } | null>(null);
  /** The bag with the badge lies over all of it, and the badge may be open in it. */
  const [bag, setBag] = useState<{ open: boolean } | null>(null);
  const [taste, setTaste] = useState(false);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  useEffect(
    () => () => {
      scene.dispose();
      sound.close();
    },
    [scene, sound],
  );
  useEffect(() => {
    const save = () => kept.now?.onSave?.(session.waits ? session.kept : null);
    save();
    const stop = session.subscribe(save);
    return () => void stop();
  }, [session]);
  // While the map lies over it all of it stands still.
  useEffect(() => {
    room?.rest(!!covered);
    sound.quiet(!!covered);
  }, [room, sound, covered]);
  useEffect(() => {
    if (flat) scene.attach(null);
  }, [flat, scene]);
  const ready = useCallback(
    (r: Room | null) => {
      setRoom(r);
      scene.attach(r);
    },
    [scene],
  );

  const { phase, potion, task, point } = state;
  const over = menu || !!shown || taste || !!bag;
  scene.still = over;
  const walks = !!room && !over && !covered;
  const open = spot !== null && session.open(spot);
  const on = phase === "opens" || phase === "done" || session.told;
  const act = useCallback(() => {
    if (session.state.phase === "fill") return session.fill();
    if (spot !== null && session.choose(spot)) return;
    session.next();
  }, [session, spot]);
  const walk = useCallback(() => help.set(false), [help.set]);
  useKeys(room, walks, act, walk);

  const showing = (way: "open" | "on" | "back" | "close") => {
    const of = way === "open" ? another(task) : shown?.task;
    show(look, way, () => example(of ?? task));
    setShown(look.on && of ? { task: of, at: look.page?.step ?? 0 } : null);
    room?.steer(0, 0);
  };

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep =
    Number(!!bag?.open) +
    Number(!!bag) +
    Number(help.open) +
    Number(taste) +
    Number(!!shown) +
    Number(!!point);
  const back = () => {
    if (menu) return signs.back();
    if (bag) return setBag(bag.open && state.badge ? { open: false } : null);
    if (help.open) return help.set(false);
    if (taste) return setTaste(false);
    if (shown) return showing("close");
    if (point) return session.point(null);
  };
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);
  const out = ways?.[0]?.go ?? onLeave;

  const { title, text } = said(state);
  const here = (room || flat) && !over;
  const names = under(state);
  const points = POINTS[potion];
  const opened = points.find((p) => p.id === point);
  const letters = LETTERS[potion];
  const tip = on
    ? "לוחצים על החץ כדי להמשיך."
    : phase === "fill"
      ? "לוחצים על הברז, והבקבוק מתמלא."
      : open
        ? `לוחצים על הכפתור מימין: ${names[spot ?? 0]}.`
        : "הולכים אל אחד העיגולים שעל הרצפה, ומשערים.";
  const mid = session.waits && { title: NAMES[potion].name, drawing: <Drawn d={lines.flask} /> };
  // A hint to another subject stays only beside the bottle that led to it.
  const offer = link && !over && phase === "done" ? link : undefined;
  const marks = "marks" in task ? task.marks : task.ask === "when" ? [wayOf(task).near, wayOf(task).far] : [];
  const touched = "touch" in task ? [task.touch, ...("other" in task ? [task.other] : [])] : [];
  const begun =
    phase === "runs" || phase === "off" || phase === "why" || phase === "fill" || phase === "done";

  return (
    <div className="po-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="חדר השיקויים"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={soFar(state).at}
              missed={phase === "off" || !!state.why?.tried.length}
              so={soFar(state)}
              hint={
                session.ready && state.hints < HINTS && { more: state.hints > 0, go: () => session.hint() }
              }
              steps={
                (phase === "ask" || phase === "off") && {
                  name: "לפתור יחד אחד אחר",
                  go: () => showing("open"),
                }
              }
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="po" data-menu={menu || undefined}>
          {flat ? (
            <div className="po-flat" />
          ) : (
            <World
              character={character}
              calm={calm}
              sound={sound}
              scene={scene}
              onReady={ready}
              onSpot={setSpot}
              onOff={() => setFlat(true)}
            >
              {!over && (
                <>
                  {phase !== "opens" &&
                    !opened &&
                    letters.bottles.map(
                      (f, i) =>
                        f && (
                          <div key={f} className="po-at" data-at={placed(above(i))}>
                            <b className="po-letters">
                              <Formula of={f} />
                            </b>
                          </div>
                        ),
                    )}
                  {letters.pot && phase !== "ask" && phase !== "opens" && task.ask !== "when" && (
                    <div className="po-at" data-at={placed([CAULDRON.x + 1.2, 2.55, CAULDRON.z])}>
                      <b className="po-letters" data-late>
                        <Formula of={letters.pot} />
                      </b>
                    </div>
                  )}
                  {potion === "ice" && phase !== "opens" && !state.why && (
                    <>
                      {task.ask === "when" &&
                        wayOf(task).dots.map((d) => (
                          <div key={d.x} className="po-at" data-at={placed(onPot(d))}>
                            <i className="po-dot" />
                          </div>
                        ))}
                      {marks.map((m, i) => (
                        <div key={MARK[i]} className="po-at" data-at={placed(onPot(m))}>
                          <span className="po-sign" data-on={gauge.reached.includes(i) || undefined}>
                            <Drawn d={MARK[i] ?? lines.star} />
                          </span>
                        </div>
                      ))}
                      {touched.map((s) => (
                        <div key={`${s.x} ${s.y}`} className="po-at" data-at={placed(onPot(s))}>
                          <span className="po-touch" data-gone={(begun && phase !== "runs") || undefined}>
                            <Drawn d={lines.crystal} />
                          </span>
                        </div>
                      ))}
                    </>
                  )}
                  {session.ready &&
                    PLACES.map(([x, z], i) => (
                      <div key={x} className="po-at" data-at={placed([x, 0, z])}>
                        <button
                          type="button"
                          className="po-spot"
                          data-on={spot === i || undefined}
                          data-long={!!state.why || undefined}
                          disabled={!session.open(i)}
                          aria-label={names[i]}
                          onClick={() => {
                            walk();
                            if (spot === i) session.choose(i);
                            else scene.go(i);
                          }}
                        >
                          {/^\d+$/.test(names[i] ?? "") ? "" : names[i]}
                        </button>
                      </div>
                    ))}
                </>
              )}
            </World>
          )}
          {here && !opened && (
            <div className="b-panel b-over po-ask" data-phase={phase} aria-live="polite">
              <h2>{title}</h2>
              <p>{sentence(text)}</p>
              {phase === "opens" ? (
                <small>{ONLY_HERE}</small>
              ) : (
                !state.why &&
                (task.ask === "mend" && phase === "ask" ? (
                  <Count task={{ ...task, ask: "need" }} now={was(task)} runs over />
                ) : (
                  <Count
                    task={task.ask === "mend" ? { ...task, ask: "need" } : task}
                    now={gauge}
                    runs={phase === "runs"}
                    over={begun}
                  />
                ))
              )}
            </div>
          )}
          {here && opened && <Look point={opened} potion={potion} />}
          {flat && !over && session.ready && (
            <div className="po-choices b-over">
              {names.map((name, i) => (
                <Button
                  key={name}
                  look="quiet"
                  aria-disabled={!session.open(i)}
                  onClick={() => session.choose(i)}
                >
                  {name}
                </Button>
              ))}
            </div>
          )}
          {here && phase !== "opens" && phase !== "fill" && phase !== "done" && (
            <Suspense>
              <SidePoints
                points={points.map((p) => ({
                  ...p,
                  drawing: lines[p.drawing],
                  open: p.id === point ? "last" : undefined,
                  seen: state.seen.includes(p.id),
                }))}
                onPress={(id) => {
                  sound.play("tap");
                  session.point(id);
                }}
              />
            </Suspense>
          )}
          {walks && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                room.steer(x, y);
              }}
            />
          )}
          {here && (
            <>
              {on ? (
                <Next>
                  <Go
                    to="next"
                    name={phase === "opens" ? "מתחילים" : session.told ? "עוד אחד כזה" : "לשיקוי הבא"}
                    data-next
                    onClick={() => session.next()}
                  />
                </Next>
              ) : phase === "fill" ? (
                <Action name="למלא בקבוק" ready calls onPress={act}>
                  <Drawn d={lines.fill} />
                </Action>
              ) : (
                open && (
                  <Action name={names[spot ?? 0] ?? "לבחור"} ready calls onPress={act}>
                    <Drawn d={lines.choose} />
                  </Action>
                )
              )}
              {phase === "done" && (
                <div className="po-shelf b-over">
                  <Steps step={state.shelf.length} of={SHELF} />
                </div>
              )}
              {tips && room && !point && <Tip text={tip} />}
              <p className="po-heard" role="status">
                {spot !== null && session.ready ? names[spot] : ""}
              </p>
            </>
          )}
          {here && phase === "done" && state.badge === "now" && (
            <button
              type="button"
              className="po-badge b-over"
              aria-label={`התג שלך: ${BADGE}`}
              onClick={() => setBag({ open: true })}
            >
              <img src={badge} alt="" />
            </button>
          )}
          {offer && (
            <button
              type="button"
              className="po-link b-over"
              aria-label={`קשור לנושא אחר: ${offer.title}`}
              onClick={() => setTaste(true)}
            >
              <Rings />
            </button>
          )}
          {taste && link && (
            <Taste
              link={{ ...link, go: () => setLeaving({ go: link.go }) }}
              onClose={() => setTaste(false)}
            />
          )}
          {shown && look.now && look.page && (
            <Guide
              task={shown.task}
              step={look.now}
              page={look.page}
              onTurn={(by) => showing(by > 0 ? "on" : "back")}
              onClose={() => showing("close")}
            />
          )}
          {menu && (
            <Menu
              menu={signs}
              topics={signsOf(
                [
                  learnTopic(session, () => setMenu(false)),
                  badgesTopic(() => {
                    setMenu(false);
                    setBag({ open: false });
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
              {content.title}. {ONLY_HERE}. תוכן: {content.credit}
            </Menu>
          )}
          {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
        </div>
      </Frame>
      {bag && (
        <Badges
          have={!!state.badge}
          open={bag.open}
          onOpen={(open) => setBag({ open })}
          onClose={() => setBag(null)}
        />
      )}
    </div>
  );
}
/** Just over the neck of each of the three bottles. */
const above = (i: number): [number, number, number] => {
  const [x, y, z] = BOTTLES[i] ?? [0, 0, 0];
  return [x, y + 1.52, z];
};
/** How it did the last time. */
const was = (t: Extract<Task, { ask: "mend" }>) => {
  const g = { cold: [1, 4], mild: [2, 2], warm: [4, 1] }[t.was] as [number, number];
  return { bright: g[0], long: g[1], beat: 0, parts: 0, number: null, reached: [] };
};

/** Which potion to make. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  const begin = (p: Parameters<Session["begin"]>[0]) => () => {
    close();
    session.begin(p);
  };
  return {
    id: "learn",
    name: "לימוד",
    ask: "איזה שיקוי מכינים?",
    words: ["ללמוד", "learn", "כימיה", "שיקוי", "potion"],
    items: [
      {
        id: "all",
        name: "כולם בתורם",
        note: "בסדר אקראי",
        words: ["הכול"],
        on: !session.only,
        pick: begin(null),
      },
      ...session.recipes.map(({ id }) => ({ id, ...NAMES[id], on: session.only === id, pick: begin(id) })),
    ],
  };
}
