import { Action, Button, Stick, Tip } from "@brainy/ui";
import { actionsOf, type Yard } from "@brainy/world/yard";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Session, Spot, TaskView } from "../logic";
import { Turner } from "./dial";
import { actions, Bulb } from "./icons";
import { useKeys } from "./keys";
import { Plan } from "./Plan";

const goOn: Record<NonNullable<TaskView["next"]>, string> = {
  again: "לנסות שוב",
  together: "פותרים יחד דומה",
  floor: "לרחבה הבאה",
  stage: "לשלב הבא",
  summary: "לסיכום",
};
const spotName: Record<Spot, string> = {
  aim: "העיגול של כמות האור",
  line: "העיגול של השורות",
  split: "העיגול של החלוקה",
};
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

/** What lies over the stage: the question above, the stick and the action below, and in a low window at the sides. */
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

/** One floor on the screen. What is shown comes from `task`, and what is pressed goes to `session`. */
export function Play({
  task,
  character,
  session,
  yard,
  tips,
  away,
  children,
}: {
  task: TaskView;
  /** Who plays, for what is drawn on the action button. */
  character?: string;
  session: Session;
  /** Null while the stage is still being built, and on a device that can't show it. */
  yard: Yard | null;
  /** How to play is told on the screen. */
  tips?: boolean;
  /** The explorer is on the way out. */
  away: boolean;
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
  const [at, setAt] = useState<Spot | null>(null);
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
  useKeys(session, yard, move);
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
  const mine = aiming ? pour : at === null || at === "aim" ? set : null;
  const action = mine ? { name: mine.name.he, drawing: mine.drawing } : actions[at as Exclude<Spot, "aim">];
  // Under the settings nobody would see it.
  const tip = yard && !away && !state.menu && task.howTo?.[aiming ? "set" : ready ? "act" : "go"][hand];
  // Upright it is far below, or it would lie over the tiles that it is about.
  const next = task.next && (
    <Button autoFocus onClick={() => (state.phase === "review" ? session.skip() : session.goOn())}>
      {goOn[task.next]}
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
      {flat && <Paper session={session} />}
      {yard && !flat && (
        <>
          <Spots
            yard={yard}
            spots={spots}
            open={open}
            press={(spot) => session.press(spot)}
            onFrame={() => {
              setReadyOn(session.ready ? session.state.id : null);
              setAt(yard.at);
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
            {aiming ? `כמות האור: ${state.amount}` : ""}
          </p>
          <Action name={action.name} ready={ready && open} onPress={() => session.act()}>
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
function Turns({ session }: { session: Session }) {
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

/** The floor on paper, for a device that can't show the stage. */
function Paper({ session }: { session: Session }) {
  const { ground: g, open, state } = session;
  return (
    <div className="ga-paper">
      <Plan
        floor={g.floor}
        lit={g.poured?.lit}
        spilled={g.poured?.spilled}
        marked={g.shown.length ? g.shown : g.counted}
        split={g.split}
        tiles={g.help.tiles === "clear"}
        lengths={g.help.lengths}
      />
      {state.phase === "ask" && (
        <div className="ga-set">
          <output aria-label="כמה אור">{g.amount}</output>
          <Turns session={session} />
          <Button aria-disabled={!open} onClick={() => session.send()}>
            לירות את האור
          </Button>
          {g.spots
            .filter((s): s is Exclude<Spot, "aim"> => s !== "aim")
            .map((s) => (
              <Button key={s} look="quiet" onClick={() => session.press(s)}>
                {actions[s].name}
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}

/** The circles on the ground as buttons: each follows its circle, frame by frame. */
function Spots({
  yard,
  spots,
  open,
  press,
  onFrame,
}: {
  yard: Yard;
  spots: Spot[];
  open: boolean;
  press(spot: Spot): void;
  onFrame(): void;
}) {
  const places = useRef(new Map<Spot, HTMLElement>());
  const [chosen, setChosen] = useState<Spot | null>(null);
  const each = useRef(onFrame);
  each.current = onFrame;
  useEffect(() => {
    yard.onFrame = () => {
      for (const [spot, place] of places.current) {
        const at = yard.circle(spot);
        if (!at) continue;
        const [x, y, w, h] = at;
        place.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        place.style.width = `${Math.max(48, Math.round(w))}px`;
        place.style.height = `${Math.max(48, Math.round(h))}px`;
      }
      setChosen(yard.at);
      each.current();
    };
    return () => {
      yard.onFrame = undefined;
    };
  }, [yard]);
  return spots.map((spot) => (
    <button
      type="button"
      className="ga-spot"
      key={spot}
      ref={(e) => {
        if (e) places.current.set(spot, e);
        else places.current.delete(spot);
      }}
      aria-pressed={chosen === spot}
      aria-disabled={!open}
      aria-label={spotName[spot]}
      onClick={() => press(spot)}
    />
  ));
}
