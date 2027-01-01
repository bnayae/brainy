import { Action, Close } from "@brainy/ui";
import type { Hall, Side } from "@brainy/world/mirrors";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { keyStage, type Pair, type State, same, slowly, stageAt, track } from "../logic";
import { Drawn, lines } from "./signs";
import { Spelled, Written } from "./words";

/**
 * One mouth fills the screen, and one goes through the word with a finger or with the voice. `frames`: whoever wants to hear
 * of every picture.
 */
export function Slowly({
  hall,
  state,
  side,
  frames,
  onSide,
  onClose,
}: {
  hall: Hall;
  state: State;
  side: Side;
  frames: Set<() => void>;
  onSide(side: Side): void;
  onClose(): void;
}) {
  const { pair, sides, step } = state;
  const which = sides[side];
  const word = pair[which];
  const speech = hall.speech[side];
  /** While one still looks for the word, it isn't told which one this mouth says. */
  const secret = step === "ask" || step === "says";
  const [speed, setSpeed] = useState<"slow" | "real">("slow");
  const [stage, setStage] = useState(0);
  const [goes, setGoes] = useState(false);
  const bead = useRef<HTMLDivElement>(null);
  /** Where the other word was left, so that one sees the same place in this one. */
  const from = useRef<{ s: number; goes: boolean }>({ s: 0, goes: true });
  const how = useRef(speed);
  how.current = speed;

  useEffect(() => {
    hall.near = side;
    const { s, goes } = from.current;
    speech.look(s);
    if (goes) void speech.play(how.current, s);
    const frame = () => {
      const { share, goes, s } = speech.slow;
      bead.current?.style.setProperty("--at", `${(share * 100).toFixed(2)}%`);
      setGoes(!!goes);
      setStage(speech.now?.stage ?? stageAt(word, s));
    };
    frames.add(frame);
    return () => {
      frames.delete(frame);
      hall.voice.hush();
      speech.look(null);
      hall.near = null;
    };
  }, [hall, side, speech, word, frames]);

  const go = (to: "slow" | "real") => {
    const { s } = speech.slow;
    const key = slowly(word, hall.speech[side].word?.key ?? 0);
    // From the end, and from the place that it was opened at, one wants to hear all of it.
    const again = to === "real" || s > (speech.word?.long ?? 0) - 0.9 || Math.abs(s - key) < 0.05;
    void speech.play(to, again ? 0 : s);
  };
  const press = () => (speech.slow.goes ? speech.stop() : go(speed));
  const other: Side = side ? 0 : 1;
  const turn = (to: Side) => {
    if (to === side) return;
    const { s, goes } = speech.slow;
    const next: Pair["want"] = pair[sides[to]];
    const t = speech.word?.real(s) ?? 0;
    from.current = { s: goes ? 0 : slowly(next, same(word, next, t)), goes: !!goes };
    onSide(to);
  };
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    speech.drag((e.clientX - box.left) / box.width);
  };
  const { begins, letters } = useMemo(() => track(word), [word]);
  const [hot, many] = word.hot;
  const beside = pair.apart && !secret && stage === keyStage(word);
  const now = word.stages[stage];
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      const way = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!way) return;
      e.preventDefault();
      speech.drag(speech.slow.share + (way * 0.12) / (speech.word?.long ?? 1));
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [speech]);

  return (
    <section className="lm-slow b-over" aria-label="לראות לאט" data-secret={secret || undefined}>
      <div className="lm-shade" />
      <Close name="לחזור לאולם" onPress={onClose} />
      <div className="lm-ask" aria-live="polite">
        <h2>
          {secret ? (
            "מה הפה הזה עושה?"
          ) : (
            <Spelled word={word.id} on={now?.on ?? word.hot} which={which} big />
          )}
        </h2>
        <p>
          {now?.say}
          {beside && ` הקו המנוקד: הלשון ב-${pair[sides[other]].id}.`}
        </p>
      </div>
      <div
        className="lm-track"
        dir="ltr"
        role="slider"
        aria-label="להזיז את המילה קדימה ואחורה"
        aria-valuemin={0}
        aria-valuemax={word.stages.length}
        aria-valuenow={stage + 1}
        tabIndex={0}
        ref={bead}
        onPointerDown={drag}
        onPointerMove={drag}
      >
        <u />
        <u data-gone="" />
        {begins.map((at) => (
          <s key={at} style={{ left: `${(at * 100).toFixed(1)}%` }} />
        ))}
        {letters.map(({ on: [a, n], stages, from: start, to }) => (
          <em
            key={start}
            data-now={stages.includes(stage) || undefined}
            style={{ left: `${((start + to) * 50).toFixed(1)}%` }}
          >
            {secret && a >= hot && a < hot + many ? "?" : word.id.slice(a, a + n)}
          </em>
        ))}
        <i />
      </div>
      <div className="lm-ways">
        <fieldset aria-label="מהירות">
          {(["slow", "real"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={speed === s}
              onClick={() => {
                setSpeed(s);
                void speech.play(s, 0);
              }}
            >
              <Drawn d={s === "slow" ? lines.snail : lines.hear} />
              {s === "slow" ? "לאט" : "רגיל"}
            </button>
          ))}
        </fieldset>
        {!secret && (
          <fieldset aria-label="איזו מילה" dir="ltr">
            {([0, 1] as const).map((i) => (
              <button key={i} type="button" aria-pressed={i === side} onClick={() => turn(i)}>
                <Written pair={pair} which={sides[i]} />
              </button>
            ))}
          </fieldset>
        )}
      </div>
      <Action name={goes ? "לעצור" : "לראות ולשמוע"} ready onPress={press}>
        <Drawn d={goes ? lines.stop : lines.play} />
      </Action>
    </section>
  );
}
