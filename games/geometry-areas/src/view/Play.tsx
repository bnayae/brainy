import { Action, Button, Go, Stick, Tip } from "@brainy/ui";
import { actionsOf, type Yard } from "@brainy/world/yard";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { GroundOf, Kind, Round, TaskView } from "../logic";
import { Turner } from "./dial";
import { Bulb, Show, Skip } from "./icons";
import { useKeys } from "./keys";
import type { Place } from "./place";
import { Why } from "./Why";

const goOn: Record<Exclude<NonNullable<TaskView["next"]>, "floor">, string> = {
  again: "לנסות שוב",
  together: "פותרים יחד דומה",
  stage: "לשלב הבא",
  summary: "לסיכום",
  why: "ואיך יודעים?",
  start: "עכשיו תורי",
  step: "הבא",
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
} as const;
/** A place that one can go on to. */
export interface Onward {
  title: string;
  drawing: ReactNode;
  go(): void;
}
const SIGN = "sign";
/** The spot whose circle the explorer stands in. */
const spotOf = <K extends Kind, G extends GroundOf<K>>({ pads }: Place<K, G>, yard: Yard) =>
  (Object.keys(pads) as K["spot"][]).find((s) => pads[s] === yard.at) ?? null;
const turns = [10, 1, -1, -10] as const;
const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);
const turnName = (n: number) => `${n > 0 ? "עוד" : "פחות"} ${Math.abs(n) === 1 ? "אחד" : "עשר"}`;

/**
 * What lies over the world: the question above, the stick and the action below, and in a low window at the sides. `asked`
 * is how far down the question reaches, because all of the ground stays in sight, however long it is.
 */
function insets(
  w: number,
  h: number,
  asked: number,
): [top: number, bottom: number, left?: number, right?: number, beside?: boolean] {
  // Upright there is room under the circles for the dial, and under it are the stick and the action. When it is short, as
  // inside another app, the dial is beside the circle.
  if (w <= 560) return h >= 740 ? [Math.max(130, asked + 12), 300] : [asked + 10, 156, 0, 0, true];
  if (h <= 480) return [Math.max(62, asked + 8), 8, 136, 112];
  return [Math.max(130, asked + 16), 70];
}

/** One task on the screen. What is shown comes from `task`, and what is pressed goes to `session`. */
export function Play<K extends Kind, G extends GroundOf<K>>({
  place,
  task,
  character,
  session,
  yard,
  tips,
  away,
  onward,
  children,
}: {
  place: Place<K, G>;
  task: TaskView;
  /** Who plays, for what is drawn on the action button. */
  character?: string;
  session: Round<K, G>;
  /** Null while the place is still being built, and on a device that can't show it. */
  yard: Yard | null;
  /** How to play is told on the screen. */
  tips?: boolean;
  /** The explorer is on the way out. */
  away: boolean;
  /** Another place that a sign in this one leads to. */
  onward?: Onward;
  /** What lies over the task. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  /** How far down the question reaches, in pixels. */
  const asked = useRef(0);
  const { state, open, spots } = session;
  const { aiming, flat } = state;
  // The floor where the last frame saw that the action works. A new floor may come before its first frame, and there the
  // explorer isn't in the circle yet.
  const [readyOn, setReadyOn] = useState<number | null>(null);
  const ready = readyOn === state.id;
  const [at, setAt] = useState<K["spot"] | null>(null);
  const [beside, setBeside] = useState(false);
  const [hand] = useState<"touch" | "keys">(() =>
    matchMedia("(any-pointer: coarse)").matches ? "touch" : "keys",
  );
  const [turner] = useState(() => new Turner(session));
  // The same stick runs, and while the dial is open it turns it.
  const move = useCallback(
    (x: number, y: number) => {
      if (session.open && session.state.aiming) turner.move(x, y);
      else {
        turner.stop();
        session.steer(x, y);
      }
    },
    [session, turner],
  );
  // The sign counts only when there is nothing else to do here.
  const { demo } = task;
  const go = beside && !at && !aiming && open ? onward : undefined;
  const act = () => (go ? go.go() : session.act());
  useKeys(yard, move, {
    open: () => session.open,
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
  // The arrows go from step to step as one reads: to the left is on.
  useEffect(() => {
    if (!demo) return;
    const turn = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || session.state.menu) return;
      if (e.key === "ArrowLeft") session.turnPage(1);
      if (e.key === "ArrowRight") session.turnPage(-1);
    };
    addEventListener("keydown", turn);
    return () => removeEventListener("keydown", turn);
  }, [demo, session]);
  const size = useRef({ width: 0, height: 0 });
  const measure = useCallback(() => {
    const [all, tell] = [box.current, words.current];
    if (!yard || !all || !tell) return;
    // What is told after something was done is below, and the ground stays where it was.
    if (!tell.hasAttribute("data-low"))
      asked.current = tell.getBoundingClientRect().bottom - all.getBoundingClientRect().top;
    const { width, height } = size.current;
    if (width) yard.setInsets(...insets(width, height, asked.current));
  }, [yard]);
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
  useEffect(measure, [measure, task.title, task.next]);
  // Setting the amount and pouring it are up to whoever plays. The rest is the same for everyone.
  const { set, pour } = actionsOf(character);
  const action = go
    ? { name: `אל ${go.title}`, drawing: go.drawing }
    : aiming
      ? { name: place.say.send ?? pour.name.he, drawing: pour.drawing }
      : at === null || at === "aim"
        ? { name: set.name.he, drawing: set.drawing }
        : place.actions[at as Exclude<K["spot"], "aim">];
  // Under the settings nobody would see it.
  const tip =
    yard && !away && !go && !state.menu && task.howTo?.[aiming ? "set" : ready ? "act" : "go"][hand];
  const on = () => {
    if (task.next === "step") session.turnPage(1);
    else if (demo) session.start();
    else if (state.phase === "review") session.skip();
    else session.goOn();
  };
  const next = task.next && (
    <>
      <Go
        autoFocus
        to={icons[task.next]}
        name={
          task.next === "floor"
            ? place.say.next
            : `${goOn[task.next]}${task.next === "stage" ? `: ${task.stage}` : ""}`
        }
        onClick={on}
      />
      {task.replay && <Go to="again" look="quiet" name="עוד פעם" onClick={() => session.replay()} />}
    </>
  );
  const show = !!task.told && task.told === "right" && !task.test;

  return (
    <div
      className="ga-play"
      ref={box}
      data-aiming={aiming || undefined}
      data-show={show || undefined}
      data-next={!!next || undefined}
      data-away={away || undefined}
      data-demo={!!demo || undefined}
      data-why={state.phase === "why" || undefined}
    >
      {/* The question is above. What is told about the ground is below it, on the pavement, and never over it. */}
      <div className="ga-tell" ref={words} data-low={!!next || undefined}>
        {demo && (
          <div className="b-over ga-next">
            <Go
              to="back"
              look="quiet"
              name="הקודם"
              disabled={!demo.step}
              onClick={() => session.turnPage(-1)}
            />
          </div>
        )}
        <div className="b-panel b-over ga-ask" data-told={task.told ?? "ask"} aria-live="polite">
          <h2>{task.title}</h2>
          {task.math && (
            <p className="ga-math">
              <bdi dir="ltr">{task.math}</bdi>
            </p>
          )}
          {(task.text ?? (tips && task.rule)) && <p>{task.text ?? task.rule}</p>}
          {demo && <Steps {...demo} />}
          <p className="ga-heard">{task.heard}</p>
        </div>
        {next && <div className="b-over ga-next">{next}</div>}
      </div>
      {flat && <Paper place={place} session={session} onward={onward} />}
      {yard && !flat && (
        <>
          <Spots
            place={place}
            yard={yard}
            spots={spots}
            open={open}
            onward={onward}
            press={(spot) => session.press(spot)}
            onFrame={() => {
              const go = yard.bySign && session.open && !session.state.aiming;
              setReadyOn(session.ready || go ? session.state.id : null);
              setAt(spotOf(place, yard));
              setBeside(yard.bySign);
              if (box.current) box.current.dataset.ground = yard.ground().join(" ");
            }}
          />
          <Stick onMove={move} />
          {aiming && !demo && hand === "touch" && (
            <div className="b-over ga-ticks" aria-hidden="true">
              {turns.map((n) => (
                <b key={n} data-by={n}>
                  {signed(n)}
                </b>
              ))}
            </div>
          )}
          {aiming && !demo && hand === "keys" && <Turns over session={session} />}
          <p className="ga-heard" aria-live="polite">
            {aiming ? `${place.say.amount}: ${state.amount}` : ""}
          </p>
          <Action name={action.name} ready={ready && open} onPress={act}>
            {action.drawing}
          </Action>
        </>
      )}
      {tips && <Tip text={tip || null} />}
      {task.hints !== null && (
        <div className="b-over ga-hint">
          <Button look="quiet" aria-disabled={!open} onClick={() => session.hint()}>
            <Bulb /> {task.hints === 1 ? "עוד רמז" : "רמז"}
          </Button>
          {session.lesson.demo && (
            <Button look="quiet" aria-disabled={!open} onClick={() => session.watch()}>
              <Show /> איך מחשבים?
            </Button>
          )}
        </div>
      )}
      {demo && task.next !== "start" && (
        <div className="b-over ga-hint">
          <Button look="quiet" onClick={() => session.start()}>
            <Skip /> לדלג
          </Button>
        </div>
      )}
      {state.phase === "why" && <Why place={place} title={task.title} heard={task.heard} session={session} />}
      {children}
    </div>
  );
}

/** How far the demonstration is: a dot for each step. */
function Steps({ step, of }: { step: number; of: number }) {
  return (
    <p className="ga-steps" role="img" aria-label={`צעד ${step + 1} מתוך ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the steps are always the same ones
        <i key={i} data-now={i === step || undefined} />
      ))}
    </p>
  );
}

/** More light or less, for a mouse and for paper. */
function Turns({ session, over }: { session: { turn(by: number): void }; over?: boolean }) {
  return (
    <div className={over ? "b-over ga-turns" : "ga-turns"}>
      {turns.map((n) => (
        <Button key={n} look="quiet" aria-label={turnName(n)} onClick={() => session.turn(n)}>
          {signed(n)}
        </Button>
      ))}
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
          <output aria-label={place.say.amount}>{g.amount}</output>
          <Turns session={session} />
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
  open,
  onward,
  press,
  onFrame,
}: {
  place: Place<K, G>;
  yard: Yard;
  spots: K["spot"][];
  open: boolean;
  onward?: Onward;
  press(spot: K["spot"]): void;
  onFrame(): void;
}) {
  const places = useRef(new Map<K["spot"] | typeof SIGN, HTMLElement>());
  const [chosen, setChosen] = useState<K["spot"] | null>(null);
  const each = useRef(onFrame);
  each.current = onFrame;
  useEffect(() => {
    yard.onFrame = () => {
      for (const [spot, button] of places.current) {
        const at = spot === SIGN ? yard.sign() : yard.circle(place.pads[spot as K["spot"]]);
        if (!at) continue;
        const [x, y, w, h] = at;
        button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        button.style.width = `${Math.max(48, Math.round(w))}px`;
        button.style.height = `${Math.max(48, Math.round(h))}px`;
      }
      setChosen(spotOf(place, yard));
      each.current();
    };
    return () => {
      yard.onFrame = undefined;
    };
  }, [yard, place]);
  const hold = (spot: K["spot"] | typeof SIGN) => (e: HTMLElement | null) => {
    if (e) places.current.set(spot, e);
    else places.current.delete(spot);
  };
  const all = spots.map((spot) => (
    <button
      type="button"
      className="ga-spot"
      key={spot}
      ref={hold(spot)}
      aria-pressed={chosen === spot}
      aria-disabled={!open}
      aria-label={place.spotName[spot]}
      onClick={() => press(spot)}
    />
  ));
  return (
    <>
      {all}
      {onward && (
        <button
          type="button"
          className="ga-spot"
          ref={hold(SIGN)}
          aria-disabled={!open}
          aria-label={`השלט אל ${onward.title}`}
          onClick={() => open && onward.go()}
        />
      )}
    </>
  );
}
