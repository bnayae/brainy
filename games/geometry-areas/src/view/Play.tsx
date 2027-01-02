import { dir } from "@brainy/language";
import { Action, Amount, Button, Close, Go, Next, Repeat, Steps, Stick, Tip, Verdicts } from "@brainy/ui";
import { actionsOf, changeOf, type Pad, type PowerName, wayPads, type Yard } from "@brainy/world/yard";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { GroundOf, Kind, Round, TaskView } from "../logic";
import { pick } from "./icons";
import { useKeys } from "./keys";
import type { Place } from "./place";
import { Sum } from "./Sum";
import { Why } from "./Why";

const goOn: Record<Exclude<NonNullable<TaskView["next"]>, "floor">, string> = {
  again: "לנסות שוב",
  together: "פותרים יחד דומה",
  stage: "לשלב הבא",
  summary: "לסיכום",
  why: "ואיך יודעים?",
  start: "עכשיו תורי",
  step: "הבא",
  back: "",
  ways: "להמשיך",
};
const icons = {
  again: "again",
  together: "together",
  floor: "next",
  stage: "stage",
  summary: "end",
  why: "why",
  start: "start",
  step: "next",
  back: "end",
  ways: "next",
} as const;
/** A place that one can go on to. */
export interface Onward {
  title: string;
  drawing: ReactNode;
  go(): void;
}
/** Somebody who lives here, while there is something to give them. */
export interface Hosted {
  name: string;
  give: { name: string; drawing: ReactNode };
  /** Goes to them, and gives it. */
  go(): void;
  act(): void;
}
const SIGN = "sign";
const HOST = "host";
/** The spot whose circle the explorer stands in. */
const spotOf = <K extends Kind, G extends GroundOf<K>>({ pads }: Place<K, G>, yard: Yard) =>
  (Object.keys(pads) as K["spot"][]).find((s) => pads[s] === yard.at) ?? null;

/**
 * What lies over the world: the question above, the stick and the action below, and in a low window at the sides. `asked`
 * is how far down the question reaches, because all of the ground stays in sight, however long it is.
 */
function insets(
  w: number,
  h: number,
  asked: number,
  thumbs: boolean,
): [top: number, bottom: number, left?: number, right?: number, beside?: boolean] {
  // Upright there is room under the circles for the dial, and under it are the stick and the action. When it is short, as
  // inside another app, the dial is beside the circle.
  if (w <= 560 || w < h) return h >= 740 ? [Math.max(130, asked + 12), 300] : [asked + 10, 156, 0, 0, true];
  if (h <= 480) return [Math.max(62, asked + 8), 8, 136, 112];
  // On a tablet the stick and the action are in the corners, and the ground is between them.
  return thumbs ? [Math.max(130, asked + 16), 30, 166, 140] : [Math.max(130, asked + 16), 70];
}

/** One task on the screen. What is shown comes from `task`, and what is pressed goes to `session`. */
export function Play<K extends Kind, G extends GroundOf<K>>({
  place,
  task,
  character,
  session,
  yard,
  covered,
  tips,
  away,
  onward,
  host,
  children,
}: {
  place: Place<K, G>;
  task: TaskView;
  /** Who plays, for what is drawn on the action button. */
  character?: string;
  session: Round<K, G>;
  /** Null while the place is still being built, and on a device that can't show it. */
  yard: Yard | null;
  /** Something lies over all of it, such as the map, and takes the keys. */
  covered?: boolean;
  /** How to play is told on the screen. */
  tips?: boolean;
  /** The explorer is on the way out. */
  away: boolean;
  /** Another place that a sign in this one leads to. */
  onward?: Onward;
  host?: Hosted;
  /** What lies over the task. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  /**
   * How far down the words reach, in pixels, and what they are about. What is told about a ground may be longer than what was
   * asked, and then the ground makes room for it once, and doesn't go back and forth.
   */
  const asked = useRef<{ about: string | number; low: number }>({ about: 0, low: 0 });
  const { state, open, walks } = session;
  const { spots } = session.ground;
  const { aiming, flat } = state;
  // The ways to calculate are circles on the ground too.
  const { choosing, ground } = session;
  const { together, over } = task;
  // On paper they are cards, with words of their own.
  const explains = state.phase === "why" && flat;
  // The floor where the last frame saw that the action works. A new floor may come before its first frame, and there the
  // explorer isn't in the circle yet.
  const [readyOn, setReadyOn] = useState<number | null>(null);
  const ready = readyOn === state.id;
  const [at, setAt] = useState<K["spot"] | null>(null);
  const [beside, setBeside] = useState(false);
  const [byHost, setByHost] = useState(false);
  /** Something happens with them now, and nothing else is there to do. */
  const [visits, setVisits] = useState(false);
  const [hand] = useState<"touch" | "keys">(() =>
    matchMedia("(any-pointer: coarse)").matches ? "touch" : "keys",
  );
  const [power, setPower] = useState<PowerName>();
  const [powers, setPowers] = useState<readonly PowerName[]>();
  const [turner] = useState(() => new Repeat((by) => session.turn(by)));
  // The arrows run, and while the dial is open they turn it.
  const move = useCallback(
    (x: number, y: number) => {
      if (session.open && session.state.aiming) turner.move(x, y);
      else turner.stop();
      session.steer(x, y);
    },
    [session, turner],
  );
  // The sign counts only when there is nothing else to do here.
  const { demo } = task;
  const free = !at && !aiming && walks;
  const go: { name: string; drawing: ReactNode; go(): void } | undefined =
    free && beside && onward
      ? { name: `אל ${onward.title}`, drawing: onward.drawing, go: onward.go }
      : free && byHost && host
        ? { ...host.give, go: host.act }
        : undefined;
  const on = () => {
    if (task.next === "step") session.turnPage(1);
    else if (demo) session.start();
    else if (state.phase === "review") session.skip();
    else session.goOn();
  };
  const act = () => {
    if (go) go.go();
    else if (task.next) on();
    else session.act();
  };
  useKeys(covered ? null : yard, move, {
    // In a demonstration the arrows turn its pages, and the letters still walk.
    open: (arrow) => (session.open || session.walks) && !(arrow && session.state.demo),
    act,
    press: (i) => {
      const spot = (Object.keys(place.pads) as K["spot"][])[i];
      if (spot) session.press(spot);
    },
  });
  useEffect(() => {
    if (!aiming || !open) turner.stop();
  }, [aiming, open, turner]);
  useEffect(() => () => turner.stop(), [turner]);
  // The arrows go from step to step as one reads: in Hebrew to the left is on.
  useEffect(() => {
    if (!demo || covered) return;
    const turn = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || session.state.menu) return;
      const [left, right] = dir === "ltr" ? ([-1, 1] as const) : ([1, -1] as const);
      if (e.key === "ArrowLeft") session.turnPage(left);
      if (e.key === "ArrowRight") session.turnPage(right);
    };
    addEventListener("keydown", turn);
    return () => removeEventListener("keydown", turn);
  }, [demo, covered, session]);
  const size = useRef({ width: 0, height: 0 });
  const measure = useCallback(() => {
    const [all, tell] = [box.current, words.current];
    if (!yard || !all || !tell) return;
    // The words are always above, and all of the ground is under them.
    const low = tell.getBoundingClientRect().bottom - all.getBoundingClientRect().top;
    const about = session.state.demo ? "demo" : session.state.id;
    asked.current = { about, low: asked.current.about === about ? Math.max(asked.current.low, low) : low };
    const { width, height } = size.current;
    if (width) yard.setInsets(...insets(width, height, asked.current.low, hand === "touch"));
  }, [yard, session, hand]);
  useEffect(() => {
    const [all, tell] = [box.current, words.current];
    if (!yard || !all || !tell) return;
    const watch = new ResizeObserver((entries) => {
      for (const e of entries) if (e.target !== tell) size.current = e.contentRect;
      measure();
    });
    watch.observe(all);
    watch.observe(tell);
    return () => watch.disconnect();
  }, [yard, measure]);
  // Another question may be as big as what was told below, and then only its place changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: what is asked is why it is measured again
  useEffect(measure, [measure, task.title, task.next, state.why]);
  // Setting the amount and pouring it are up to whoever plays. The rest is the same for everyone.
  // Which power it is was chosen, and the button shows it from the start, also where the amount is still to be set.
  const { set, pour } = actionsOf(character, power);
  const other = pour !== actionsOf(character).pour;
  const action = go
    ? go
    : choosing
      ? { name: ground.choices ? "לבחור בזה" : "לבחור בדרך הזאת", drawing: pick }
      : aiming
        ? { name: place.say.send ?? pour.name.he, drawing: pour.drawing }
        : at === null || at === "aim"
          ? { name: set.name.he, drawing: other ? pour.drawing : set.drawing }
          : place.actions[at as Exclude<K["spot"], "aim">];
  // Under the settings nobody would see it.
  const tip =
    yard && !away && !go && !state.menu && task.howTo?.[aiming ? "set" : ready ? "act" : "go"][hand];
  const next = task.next && (
    <>
      <Go
        autoFocus
        to={icons[task.next]}
        name={
          task.next === "floor"
            ? place.say.next
            : task.next === "back"
              ? place.say.back
              : `${goOn[task.next]}${task.next === "stage" ? `: ${task.stage}` : ""}`
        }
        onClick={on}
      />
      {task.replay && <Go to="again" look="quiet" name="עוד פעם" onClick={() => session.replay()} />}
      {demo && (
        <Go to="back" look="quiet" name="הקודם" disabled={!demo.step} onClick={() => session.turnPage(-1)} />
      )}
    </>
  );
  // On paper there is no stick, and the drawing is in the middle, so all of it is told under it.
  const paper = flat && !!next;
  // The first question also says what this is.
  const said =
    task.text ??
    (together && (together.found !== null ? place.say.also : together.step ? undefined : place.say.like));

  return (
    <div
      className="ga-play"
      ref={box}
      data-aiming={aiming || undefined}
      data-next={!!next || undefined}
      data-told={task.told ?? undefined}
      data-away={away || undefined}
      data-demo={!!demo || undefined}
      data-visits={visits || undefined}
    >
      {/* What is asked and what is told are above, and never over the ground. Under them the stick is always free. */}
      {!explains && (
        <div className="ga-tell" ref={words} data-low={paper || undefined}>
          <div className="b-panel b-over ga-ask" data-told={task.told ?? "ask"} aria-live="polite">
            {demo && task.next !== "start" && <Close name="לדלג" onPress={() => session.start()} />}
            {together && !task.next && <Close name={place.say.back} onPress={() => session.goOn()} />}
            <h2>{together?.found == null ? task.title : place.say.found(together.found)}</h2>
            {task.math && (
              <Sum
                tokens={task.math}
                again={state.again}
                onAgain={demo ? undefined : () => session.retrace()}
              />
            )}
            {(said ?? (tips && task.rule)) && <p>{said ?? task.rule}</p>}
            {(demo ?? together) && <Steps {...(demo ?? (together as NonNullable<typeof together>))} />}
            {!!over?.answers.length && <Verdicts answers={over.answers} />}
            <p className="ga-heard">{task.heard}</p>
          </div>
          {paper && <div className="b-over ga-next">{next}</div>}
        </div>
      )}
      {flat && <Paper place={place} session={session} onward={onward} />}
      {yard && !flat && (
        <>
          <Spots
            place={place}
            yard={yard}
            spots={spots}
            ways={ground.choices?.map((c) => c?.text ?? null) ?? ground.ways?.reasons.map((r) => r.math)}
            words={!!ground.choices}
            wrong={
              ground.choices?.map((c) => !!c?.wrong) ??
              ground.ways?.reasons.map((_, i) => !!ground.ways?.wrong.includes(i))
            }
            choose={(way) => session.choose(way)}
            open={open}
            onward={onward}
            host={host}
            press={(spot) => session.press(spot)}
            onFrame={() => {
              const go = (yard.bySign || (yard.byHost && !!host)) && session.walks;
              setReadyOn(session.ready || go ? session.state.id : null);
              setPower(yard.next);
              setPowers(yard.powers);
              setAt(spotOf(place, yard));
              setBeside(yard.bySign);
              setByHost(yard.byHost);
              setVisits(yard.visits);
              if (!box.current) return;
              // For the tests: where the ground is on the screen, and whoever plays.
              box.current.dataset.ground = yard.ground().join(" ");
              box.current.dataset.who = yard.who().join(" ");
            }}
          />
          {aiming && !demo ? (
            <Amount thumb name={place.say.amount} value={state.amount} onTurn={(by) => session.turn(by)} />
          ) : (
            <Stick onMove={move} />
          )}
          <p className="ga-heard" aria-live="polite">
            {aiming ? `${place.say.amount}: ${state.amount}` : ""}
          </p>
          {next && !go ? (
            <Next>{next}</Next>
          ) : (
            <Action
              name={action.name}
              ready={ready && (open || choosing || !!go)}
              onPress={act}
              change={go || choosing ? undefined : changeOf(character, power, powers)}
            >
              {action.drawing}
            </Action>
          )}
        </>
      )}
      {tips && <Tip text={tip || null} />}
      {explains && <Why place={place} title={task.title} heard={task.heard} session={session} />}
      {children}
    </div>
  );
}

/** The same on paper, for a device that can't show the place. */
function Paper<K extends Kind, G extends GroundOf<K>>({
  place,
  session,
  onward,
}: {
  place: Place<K, G>;
  session: Round<K, G>;
  onward?: Onward;
}) {
  const { ground: g, open, state } = session;
  return (
    <div className="ga-paper">
      <place.Ground ground={g} />
      {state.phase === "ask" && (
        <div className="ga-set">
          <Amount name={place.say.amount} value={g.amount} onTurn={(by) => session.turn(by)}>
            <output aria-label={place.say.amount}>{g.amount}</output>
          </Amount>
          <Button aria-disabled={!open} onClick={() => session.send()}>
            {place.say.send ?? "לירות את האור"}
          </Button>
          {g.spots
            .filter((s): s is Exclude<K["spot"], "aim"> => s !== "aim")
            .map((s) => (
              <Button key={s} look="quiet" onClick={() => session.press(s)}>
                {place.actions[s].name}
              </Button>
            ))}
          {onward && (
            <Button look="quiet" onClick={onward.go}>
              אל {onward.title}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** The circles on the ground as buttons: each follows its circle, frame by frame. */
function Spots<K extends Kind, G extends GroundOf<K>>({
  place,
  yard,
  spots,
  ways = [],
  words,
  wrong,
  choose,
  open,
  onward,
  host,
  press,
  onFrame,
}: {
  place: Place<K, G>;
  yard: Yard;
  spots: K["spot"][];
  /** The exercises of the ways that one can go to. */
  ways?: (string | null)[];
  /** They are words or numbers, and not exercises. */
  words: boolean;
  /** Those that were chosen already and aren't right. */
  wrong?: boolean[];
  choose(way: number): void;
  open: boolean;
  onward?: Onward;
  host?: Hosted;
  press(spot: K["spot"]): void;
  onFrame(): void;
}) {
  const places = useRef(new Map<Pad | typeof SIGN | typeof HOST, HTMLElement>());
  const [chosen, setChosen] = useState<Pad | null>(null);
  const each = useRef(onFrame);
  each.current = onFrame;
  useEffect(() => {
    yard.onFrame = () => {
      for (const [spot, button] of places.current) {
        const at = spot === SIGN ? yard.sign() : spot === HOST ? yard.host() : yard.circle(spot);
        // What isn't seen now can't be pressed by mistake.
        button.hidden = !at;
        if (!at) continue;
        const [x, y, w, h] = at;
        button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        button.style.width = `${Math.max(48, Math.round(w))}px`;
        button.style.height = `${Math.max(48, Math.round(h))}px`;
      }
      setChosen(yard.at);
      each.current();
    };
    return () => {
      yard.onFrame = undefined;
    };
  }, [yard]);
  const hold = (spot: Pad | typeof SIGN | typeof HOST) => (e: HTMLElement | null) => {
    if (e) places.current.set(spot, e);
    else places.current.delete(spot);
  };
  const all = spots.map((spot) => (
    <button
      type="button"
      className="ga-spot"
      key={spot}
      ref={hold(place.pads[spot])}
      aria-pressed={chosen === place.pads[spot]}
      aria-disabled={!open}
      aria-label={place.spotName[spot]}
      onClick={() => press(spot)}
    />
  ));
  return (
    <>
      {all}
      {ways.map((math, i) => {
        const pad = wayPads[i] as Pad;
        if (math === null) return null;
        return (
          <button
            type="button"
            className="ga-spot"
            key={pad}
            ref={hold(pad)}
            aria-pressed={chosen === pad}
            aria-disabled={wrong?.[i] || undefined}
            onClick={() => choose(i)}
          >
            <span className="ga-heard">
              {words ? (
                math
              ) : (
                <>
                  הדרך <bdi dir="ltr">{math}</bdi>
                </>
              )}
            </span>
          </button>
        );
      })}
      {onward && (
        <button
          type="button"
          className="ga-spot"
          ref={hold(SIGN)}
          aria-label={`השלט אל ${onward.title}`}
          onClick={onward.go}
        />
      )}
      {host && (
        <button type="button" className="ga-spot" ref={hold(HOST)} aria-label={host.name} onClick={host.go} />
      )}
    </>
  );
}
