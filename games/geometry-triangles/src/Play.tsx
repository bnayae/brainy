import { Button } from "@brainy/ui";
import type { Point, Sound, Street, Way } from "@brainy/world/street";
import { useEffect, useRef, useState } from "react";
import { CornerOn, Drawing, path, shapeOf, slice } from "./drawing";
import { Ball, Bulb, Hand } from "./icons";
import { answerOf, type Item, nameOf } from "./item";
import { choose, goOn, type Round, taskOf } from "./round";
import { Stick } from "./Stick";
import { Together } from "./Together";
import { kindOf, largest, type Triangle } from "./triangle";
import { against, hints, kindName, question, rule, thingName } from "./words";

/** do: run, choose, act. watch: choose, and the explorer acts. solve: the same tasks on paper. */
export type How = "do" | "watch" | "solve";

const slots = [0, 1, 2] as const;
const keys: Record<string, Point> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
  KeyD: [1, 0],
  KeyA: [-1, 0],
  KeyW: [0, 1],
  KeyS: [0, -1],
};

export function Play({
  round,
  setRound,
  street,
  how,
  sound,
  pool,
  pick,
  held,
}: {
  round: Round;
  setRound(r: Round): void;
  /** Null when the round is solved on paper, or while the street is still being built. */
  street: Street | null;
  how: How;
  sound: Sound;
  pool: Item[];
  /** Filled in with what happens when a triangle in the street itself is pressed. */
  pick: { current: (index: number) => void };
  /** Something else lies over the game, so the keys aren't for it. */
  held: boolean;
}) {
  const task = taskOf(round);
  const paper = how === "solve";
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(0);
  const [saved, setSaved] = useState(false);
  const [chosen, setChosen] = useState(-1);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const [corners, setCorners] = useState<(Triangle | null)[]>([null, null, null]);
  const live = useRef({ round, busy });
  live.current = { round, busy };
  const open = round.phase === "ask" && !busy && !held && (paper || !!street);

  // A new task: its triangles go up, and the explorer goes to where they are.
  useEffect(() => {
    setHint(0);
    if (!street) return;
    const things = task.things.map((t, i) => ({ stand: task.stand, points: shapeOf(t, task.stand, i) }));
    street.setThings(things as Parameters<Street["setThings"]>[0]);
    void street.goToSpot(task.stand);
    // Coming back to a task from another way of playing brings its marks along.
    for (const i of live.current.round.misses) street.mark(i, "wrong");
    if (live.current.round.phase === "right" && live.current.round.chosen !== null)
      street.mark(live.current.round.chosen, "right");
  }, [street, task]);
  useEffect(() => {
    if (!street) return;
    if (round.phase === "ask" && round.misses.length === 0) for (const i of [0, 1, 2]) street.mark(i, null);
    sound.quiet(round.phase === "ask");
  }, [street, sound, round]);

  // The street is shown between the question and the buttons.
  const play = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!street || !play.current) return;
    const watch = new ResizeObserver(([e]) => {
      const { width: w = 0, height: h = 0 } = e?.contentRect ?? {};
      if (w <= 560) street.setInsets(196, 250);
      else if (h <= 480) street.setInsets(76, 10, 88);
      else street.setInsets(150, 84);
    });
    watch.observe(play.current);
    return () => watch.disconnect();
  }, [street]);

  // What lies over the street follows it, frame by frame.
  const wide = useRef({ shown: false });
  wide.current.shown = hint > 0 || round.phase === "shown" || round.phase === "right";
  useEffect(() => {
    if (!street) return;
    let before = "";
    street.onFrame = () => {
      for (const i of [0, 1, 2]) {
        const at = street.foot(i);
        const label = labels.current[i];
        if (at && label)
          label.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) translate(-50%, -50%)`;
      }
      setChosen(street.chosen);
      const next = wide.current.shown ? [0, 1, 2].map((i) => street.corners(i)) : [null, null, null];
      const name = next.map((t) => t?.map((p) => p.map(Math.round)).join()).join("|");
      if (name !== before) {
        before = name;
        setCorners(next);
      }
    };
    return () => {
      street.onFrame = undefined;
    };
  }, [street]);

  const answer = async (index: number, way: Way) => {
    if (!open || round.misses.includes(index)) return;
    setBusy(true);
    if (street) await street.answer(index, way);
    const after = choose(live.current.round, index);
    if (after.phase === "right") {
      street?.mark(index, "right");
      sound.play("right");
    } else if (after.phase === "shown") {
      street?.mark(index, "wrong");
      sound.play("place");
    } else {
      setSaved(true);
      sound.play("tap");
      await new Promise((done) => setTimeout(done, 900));
      setSaved(false);
    }
    setRound(after);
    setBusy(false);
  };
  /** The number of a triangle, or the triangle itself: an answer, except where the answer is an action. */
  const press = (index: number) => {
    if (!open || round.misses.includes(index)) return;
    sound.wake();
    if (how === "do") street?.approach(index);
    else void answer(index, index % 2 ? "touch" : "throw");
  };
  pick.current = press;

  const act = useRef({ press, answer, open, how, street });
  act.current = { press, answer, open, how, street };
  useEffect(() => {
    const down = new Set<string>();
    const steer = () => {
      const v: Point = [0, 0];
      for (const k of down) {
        v[0] += keys[k]?.[0] ?? 0;
        v[1] += keys[k]?.[1] ?? 0;
      }
      act.current.street?.setStick(...v);
    };
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const a = act.current;
      const free = !(e.target instanceof Element && e.target.closest("button, a, input, progress"));
      const n = ["Digit1", "Digit2", "Digit3"].indexOf(e.code.replace("Numpad", "Digit"));
      if (n >= 0) a.press(n);
      else if (keys[e.code] && a.how === "do" && a.open) {
        down.add(e.code);
        steer();
        e.preventDefault();
      } else if ((e.code === "Space" || e.code === "Enter") && free && a.how === "do" && a.street) {
        e.preventDefault();
        if (!e.repeat) void a.answer(a.street.chosen, "throw");
      }
    };
    const off = (e: KeyboardEvent) => {
      if (down.delete(e.code)) steer();
    };
    const blur = () => {
      down.clear();
      steer();
    };
    addEventListener("keydown", on);
    addEventListener("keyup", off);
    addEventListener("blur", blur);
    return () => {
      removeEventListener("keydown", on);
      removeEventListener("keyup", off);
      removeEventListener("blur", blur);
      act.current.street?.setStick(0, 0);
    };
  }, []);
  useEffect(() => {
    if (!open) street?.setStick(0, 0);
  }, [open, street]);

  const seen = round.chosen === null ? undefined : task.things[round.chosen];
  const kind = seen && kindOf(seen.angles);
  const told = round.phase === "shown" || round.phase === "right";
  // Like the one that was asked for, and never the same one.
  const own = nameOf((task.things[answerOf(task)] as Item["things"][0]).angles);
  const shape = pool
    .filter((t) => t.stage === "practice")
    .flatMap((t) => t.things)
    .find((t) => kindOf(t.angles) === task.ask && nameOf(t.angles) !== own);

  return (
    <div className="gt-play" ref={play} data-how={how} data-stand={task.stand}>
      <div className="b-panel gt-ask" data-told={round.phase}>
        <div aria-live="polite">
          {told && kind && round.chosen !== null ? (
            <>
              <h2>
                {round.phase === "right" ? "נכון!" : "לא הפעם."} {thingName[task.stand]} {round.chosen + 1}{" "}
                הוא {kindName[kind]}
              </h2>
              <p>{against[kind]}</p>
            </>
          ) : (
            <>
              <h2>{question(task)}</h2>
              {saved ? (
                <p>התשובה נשמרה</p>
              ) : hint ? (
                <p>{hints[hint - 1]}</p>
              ) : (
                round.stage === "practice" && <p>{rule[task.ask]}</p>
              )}
            </>
          )}
        </div>
        {told && (
          <Button autoFocus onClick={() => setRound(goOn(round))}>
            {round.phase === "shown"
              ? round.misses.length > 1
                ? "פותרים יחד דומה"
                : "לנסות שוב"
              : round.index + 1 === round.items.length
                ? "לסיכום"
                : "למשימה הבאה"}
          </Button>
        )}
      </div>

      {paper ? (
        <div className="gt-cards">
          {slots.map((i) => {
            const t = task.things[i];
            const missed = round.misses.includes(i);
            return (
              <button
                type="button"
                className="gt-card"
                key={i}
                aria-disabled={!open || missed}
                data-state={
                  missed ? "missed" : round.phase === "right" && round.chosen === i ? "right" : undefined
                }
                onClick={() => press(i)}
              >
                <Drawing
                  shape={t}
                  stand={task.stand}
                  index={i}
                  hint={hint > 0}
                  corner={told && round.chosen === i}
                />
                <strong>
                  {i + 1}
                  {missed && <small>{kindName[kindOf(t.angles)]}</small>}
                </strong>
              </button>
            );
          })}
        </div>
      ) : (
        street && (
          <>
            <svg className="gt-over" aria-hidden="true">
              {slots.map((i) => {
                const c = corners[i];
                if (!c) return null;
                if (!told) return hint > 0 && <path key={i} className="gt-slice" d={slice(largest(c), 26)} />;
                return (
                  round.chosen === i && (
                    <g key={i}>
                      <path className="gt-tri gt-tri-over" d={path(c)} />
                      <CornerOn points={c} most={70} from={[c[0][0], 40]} />
                    </g>
                  )
                );
              })}
            </svg>
            {slots.map((i) => {
              const t = task.things[i];
              const missed = round.misses.includes(i);
              const mine = how === "do" && chosen === i && !missed;
              return (
                <button
                  type="button"
                  className="b-button gt-label"
                  data-look="quiet"
                  key={i}
                  ref={(e) => {
                    labels.current[i] = e;
                  }}
                  aria-pressed={how === "do" ? mine : undefined}
                  aria-disabled={!open || missed}
                  aria-label={`${thingName[task.stand]} ${i + 1}${mine ? ", נבחר" : ""}${missed ? `, ${kindName[kindOf(t.angles)]}` : ""}`}
                  onClick={() => press(i)}
                >
                  {i + 1}
                  {mine && <small>נבחר</small>}
                  {missed && <small>{kindName[kindOf(t.angles)]}</small>}
                </button>
              );
            })}
            {how === "do" && (
              <>
                <Stick onMove={(x, y) => open && street.setStick(x, y)} />
                <div className="gt-acts">
                  <Button aria-disabled={!open} onClick={() => void answer(street.chosen, "throw")}>
                    <Ball /> לזרוק כדור
                  </Button>
                  <Button
                    look="quiet"
                    aria-disabled={!open}
                    onClick={() => void answer(street.chosen, "touch")}
                  >
                    <Hand /> לרוץ ולגעת
                  </Button>
                </div>
              </>
            )}
          </>
        )
      )}
      {round.stage === "practice" && !told && (
        <div className="gt-hint">
          <Button look="quiet" aria-disabled={!open} onClick={() => open && setHint(Math.min(2, hint + 1))}>
            <Bulb /> {hint === 1 ? "עוד רמז" : "רמז"}
          </Button>
        </div>
      )}
      {round.phase === "together" && shape && (
        <Together angles={shape.angles} onDone={() => setRound(goOn(round))} />
      )}
    </div>
  );
}
