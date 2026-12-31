import type { Way } from "@brainy/game-sdk";
import { Action, Close, Go, Next, Signpost, Steps, Stick, Tip } from "@brainy/ui";
import { actionOf, changeOf, type PowerName, type Street } from "@brainy/world/street";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Session, TaskView } from "../logic";
import { Drawing } from "./drawing";
import { GoIn, Pick, Roofs, Stage } from "./icons";
import { useKeys } from "./keys";

const slots = [0, 1, 2] as const;
const goOn: Record<NonNullable<TaskView["next"]>, string> = {
  again: "לנסות שוב",
  together: "פותרים יחד דומה",
  task: "למשימה הבאה",
  summary: "לסיכום",
};
/** What lies over the street: the question above, the stick and the action below, and in a low window at the sides. */
function insets(w: number, h: number, words: boolean): [top: number, bottom: number, sides?: number] {
  // What is written under the circles stands over the thumbs.
  const low = words ? 26 : 0;
  if (w <= 560) return [172, 162 + low];
  if (h <= 480) return [76, 10 + low, 112];
  return [150, 100 + low, 60];
}
const ends = { start: "עכשיו תורי", back: "בחזרה למשימה", again: "לבחור איך להמשיך" };

/** One task on the screen. What is shown comes from `task`, and what is pressed goes to `session`. */
export function Play({
  task,
  character,
  session,
  street,
  press,
  covered,
  tips,
  way,
  away,
  children,
}: {
  task: TaskView;
  /** Who plays, for the drawing on the action button. */
  character?: string;
  session: Session;
  /** Null when the round is solved on paper, or while the street is still being built. */
  street: Street | null;
  press(index: number): void;
  /** Something lies over all of it, such as the map, and takes the keys. */
  covered?: boolean;
  /** How to play is told on the screen. */
  tips?: boolean;
  /** Another place that one can go to, and whether the explorer stands at the gate to it now. */
  way?: Way;
  away: boolean;
  /** What lies over the task. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { how, open, walks } = session;
  const [ready, setReady] = useState(false);
  const [hand] = useState<"touch" | "keys">(() =>
    matchMedia("(any-pointer: coarse)").matches ? "touch" : "keys",
  );
  const { proven, things, steps, floor } = task;
  // Other triangles in the same places are marked anew.
  const stood = JSON.stringify(things.map((t) => t.shape));
  const kinds = things.map((t) => t.kind ?? "").join("|");
  /** The power that was chosen, and all that can be. */
  const [power, setPower] = useState<PowerName>();
  const [powers, setPowers] = useState<readonly PowerName[]>();
  const action = actionOf(character, power);
  // Under the settings nobody would see it.
  const tip = street && !away && !session.state.menu && task.howTo?.[ready ? "act" : "go"][hand];
  // On paper there is no gate to walk to, so the sign is there from the start.
  const [side, setSide] = useState<"left" | "right" | null>(how === "solve" ? "left" : null);
  // Leaving is possible also between a miss or a right answer and the next task: the round waits as it is.
  const free = walks || (how !== "do" && !session.state.busy && !session.state.menu);
  const goIn = () => street && free && void (street.atGate ? street.goThrough() : street.toGate());
  const act = away ? goIn : () => (task.next ? session.goOn() : session.act());
  /** Words lie under the circles. */
  const words = !!floor;
  /** Solving together goes on by an answer, and not by turning a page. */
  const solving = !!session.state.together;
  const toWay = () => {
    if (!street) way?.go();
    // Who chooses and watches is also brought in.
    else void (how === "watch" ? street.goThrough() : street.toGate());
  };
  useKeys(session, street, press, act, covered);
  useEffect(() => {
    if (!street || !box.current) return;
    const watch = new ResizeObserver(([e]) =>
      street.setInsets(...insets(e?.contentRect.width ?? 0, e?.contentRect.height ?? 0, words)),
    );
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [street, words]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: what stands there is why it is laid on it again
  useEffect(() => street?.prove(proven), [street, proven, stood]);
  // The one that is told about now says its kind above, and not on a sign of its own. Where it is explained, it says both.
  const quiet = steps ? null : proven;
  // biome-ignore lint/correctness/useExhaustiveDependencies: what stands there is why the signs are hung again
  useEffect(() => {
    kinds.split("|").forEach((kind, i) => {
      street?.sign(i, kind && i !== quiet ? kind : null);
    });
  }, [street, kinds, quiet, stood]);

  const next = task.next && !away && (
    <Go
      autoFocus
      to={task.next === "task" ? "next" : task.next === "summary" ? "end" : task.next}
      name={goOn[task.next]}
      onClick={() => session.goOn()}
    />
  );
  // What is explained waits for the player: a step on, or a step back.
  const pages = steps && !floor && !task.next && !away && (steps.last === "back" || !solving) && (
    <>
      <Go
        autoFocus
        to={steps.last === "start" ? "start" : steps.last === "back" ? "end" : "next"}
        name={steps.last ? ends[steps.last] : "הבא"}
        onClick={() => (solving ? session.goOn() : session.turn(1))}
      />
      {!solving && (
        <Go to="back" look="quiet" name="הקודם" disabled={!steps.step} onClick={() => session.turn(-1)} />
      )}
    </>
  );

  return (
    <div className="gt-play" ref={box} data-how={how} data-stand={task.stand}>
      <div className="b-panel b-over gt-ask" data-told={(!away && task.told) || "ask"}>
        <div aria-live="polite">
          {away && way ? (
            <>
              <h2>{way.title}</h2>
              <p>{way.summary}</p>
            </>
          ) : (
            <>
              {steps && how !== "solve" && steps.last !== "back" && (
                <Close name={steps.close} onPress={() => session.close()} />
              )}
              <h2>{task.title}</h2>
              {task.text && <p>{task.text}</p>}
              {steps && how !== "solve" && <Steps step={steps.step} of={steps.of} />}
              {task.answers && <Marks answers={task.answers} />}
              <p className="gt-heard">{task.marked}</p>
            </>
          )}
        </div>
        {/* On paper there is no thumb to keep free. */}
        {how === "solve" && next}
      </div>
      {how === "solve" ? (
        <Cards task={task} press={press} />
      ) : (
        street && (
          <>
            <Spots
              task={task}
              street={street}
              choosing={how === "do"}
              away={away}
              press={press}
              onFrame={() => {
                setPower(street.next);
                setPowers(street.powers);
                setReady(away ? street.atGate : session.ready);
                setSide(away ? "right" : street.gateSide);
              }}
            />
            {how === "do" && <Stick onMove={(x, y) => session.steer(x, y)} />}
            {next || pages ? (
              <Next>{next || pages}</Next>
            ) : (
              how === "do" && (
                <Action
                  name={away && way ? `להיכנס אל ${way.title}` : floor ? "לבחור בזה" : action.name.he}
                  ready={ready && (away ? free : open)}
                  onPress={act}
                  change={away || floor ? undefined : changeOf(character, power, powers)}
                >
                  {away ? <GoIn /> : floor ? <Pick /> : action.drawing}
                </Action>
              )
            )}
          </>
        )
      )}
      {way && side && !session.state.busy && (
        <Signpost
          side={side}
          title={away ? "חזרה אל הגגות" : `אל ${way.title}`}
          onPress={() => (away ? void street?.toQuestion() : toWay())}
        >
          {away ? <Roofs /> : <Stage />}
        </Signpost>
      )}
      {tips && <Tip text={tip || null} />}
      {children}
    </div>
  );
}

/** The three triangles on paper. */
function Cards({ task, press }: { task: TaskView; press(index: number): void }) {
  return (
    <div className="gt-cards">
      {slots.map((i) => {
        const t = task.things[i] as TaskView["things"][number];
        return (
          <button
            type="button"
            className="b-card gt-card"
            key={i}
            aria-disabled={!t.free}
            data-state={t.mark === "wrong" ? "missed" : (t.mark ?? undefined)}
            onClick={() => press(i)}
          >
            <Drawing shape={t.shape} stand={task.stand} index={i} mark corner={task.proven === i} />
            <strong>
              {i + 1}
              {t.kind && <small>{t.kind}</small>}
            </strong>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The circles on the ground as buttons: each follows its circle, frame by frame. What is seen of a task is all in the
 * street itself, so nothing lies over the explorer.
 */
function Spots({
  task,
  street,
  choosing,
  away,
  press,
  onFrame,
}: {
  task: TaskView;
  street: Street;
  /** A press only brings the player to the circle, so the one where the player stands is marked. */
  choosing: boolean;
  /** At the gate the circles of the question are out of the picture. */
  away: boolean;
  press(index: number): void;
  onFrame(): void;
}) {
  const spots = useRef<(HTMLElement | null)[]>([]);
  const [chosen, setChosen] = useState(-1);
  const each = useRef(onFrame);
  each.current = onFrame;
  useEffect(() => {
    street.onFrame = () => {
      for (const i of slots) {
        const at = street.circle(i);
        const spot = spots.current[i];
        if (!at || !spot) continue;
        const [x, y, w, h] = at;
        spot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        spot.style.width = `${Math.max(48, Math.round(w))}px`;
        spot.style.height = `${Math.max(48, Math.round(h))}px`;
      }
      setChosen(street.chosen);
      each.current();
    };
    return () => {
      street.onFrame = undefined;
    };
  }, [street]);
  return slots.map((i) => {
    const t = task.things[i] as TaskView["things"][number];
    // Asked again here: a new task takes the explorer elsewhere before the next frame tells.
    const here = choosing && chosen === i && street.chosen === i && t.mark !== "wrong";
    return (
      <button
        type="button"
        className="gt-spot"
        hidden={away || (!!task.floor && !task.floor.words[i]) || (!!task.steps && !task.things[i]?.free)}
        key={i}
        ref={(e) => {
          spots.current[i] = e;
        }}
        aria-pressed={choosing ? here : undefined}
        aria-disabled={!t.free}
        aria-label={[t.name, t.kind].filter(Boolean).join(", ")}
        onClick={() => press(i)}
      />
    );
  });
}

/** The end of a test at a glance: a sign for each answer, in the order they were given. */
function Marks({ answers }: { answers: boolean[] }) {
  return (
    <p
      className="gt-marks"
      role="img"
      aria-label={`${answers.filter(Boolean).length} מתוך ${answers.length} נכונות`}
    >
      {answers.map((right, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the answers are always the same ones
        <i key={i} data-right={right || undefined}>
          {right ? "✓" : ""}
        </i>
      ))}
    </p>
  );
}
