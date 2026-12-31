import { Action, Button, Stick, Tip } from "@brainy/ui";
import { actionsOf, type Yard } from "@brainy/world/yard";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { GroundOf, Kind, Round, TaskView } from "../logic";
import { Turner } from "./dial";
import { Bulb } from "./icons";
import { useKeys } from "./keys";
import type { Place } from "./place";

const goOn: Record<Exclude<NonNullable<TaskView["next"]>, "floor">, string> = {
  again: "לנסות שוב",
  together: "פותרים יחד דומה",
  stage: "לשלב הבא",
  summary: "לסיכום",
};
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

const UPRIGHT = "(max-width: 560px)";
/** The same width as in game.css. */
function useUpright() {
  const [upright, set] = useState(() => matchMedia(UPRIGHT).matches);
  useEffect(() => {
    const list = matchMedia(UPRIGHT);
    const change = () => set(list.matches);
    list.addEventListener?.("change", change);
    return () => list.removeEventListener?.("change", change);
  }, []);
  return upright;
}

/** What lies over the world: the question above, the stick and the action below, and in a low window at the sides. */
function insets(
  w: number,
  h: number,
): [top: number, bottom: number, left?: number, right?: number, beside?: boolean] {
  // Upright there is room under the circles for the dial, and under it are the stick and the action. When it is short, as
  // inside another app, the dial is beside the circle.
  if (w <= 560) return h >= 740 ? [196, 300] : [172, 156, 0, 0, true];
  if (h <= 480) return [70, 8, 136, 112];
  return [150, 70];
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
  const { state, open, spots } = session;
  const { aiming, flat } = state;
  const upright = useUpright();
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
  useEffect(() => {
    if (!yard || !box.current) return;
    const watch = new ResizeObserver(([e]) =>
      yard.setInsets(...insets(e?.contentRect.width ?? 0, e?.contentRect.height ?? 0)),
    );
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [yard]);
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
  // Upright it is far below, or it would lie over the tiles that it is about.
  const next = task.next && (
    <Button autoFocus onClick={() => (state.phase === "review" ? session.skip() : session.goOn())}>
      {task.next === "floor" ? place.say.next : goOn[task.next]}
    </Button>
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
    >
      <div className="b-panel ga-ask" data-told={task.told ?? "ask"}>
        <div aria-live="polite">
          <h2>{task.title}</h2>
          {task.text && <p>{task.text}</p>}
          <p className="ga-heard">{task.heard}</p>
        </div>
        {!upright && next}
      </div>
      {upright && next && <div className="ga-next">{next}</div>}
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
            }}
          />
          <Stick onMove={move} />
          {aiming && hand === "touch" && (
            <div className="ga-ticks" aria-hidden="true">
              {turns.map((n) => (
                <b key={n} data-by={n}>
                  {signed(n)}
                </b>
              ))}
            </div>
          )}
          {aiming && hand === "keys" && <Turns session={session} />}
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
        <div className="ga-hint">
          <Button look="quiet" aria-disabled={!open} onClick={() => session.hint()}>
            <Bulb /> {task.hints === 1 ? "עוד רמז" : "רמז"}
          </Button>
        </div>
      )}
      {children}
    </div>
  );
}

/** More light or less, for a mouse and for paper. */
function Turns({ session }: { session: { turn(by: number): void } }) {
  return (
    <div className="ga-turns">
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
