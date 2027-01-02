import type { Link } from "@brainy/game-sdk";
import { sentence } from "@brainy/language";
import { Button, Close, Go, Steps } from "@brainy/ui";
import { SCALE } from "@brainy/world/potions";
import { type ReactNode, useEffect, useRef } from "react";
import { answerOf, EVEN, far, GLOW, HEATS, sum, type Task } from "../logic";
import { Needs, Pours } from "./Gauge";
import { wayOf } from "./scene";
import { MARK } from "./signs";
import type { Step } from "./words";

const px = (x: number) => 110 + x * 8.4;
const py = (y: number) => 52 - y * 8.4;
/** The cauldron from before it, and what is marked on it. */
function Pot({
  task: t,
  shows,
}: {
  task: Extract<Task, { ask: "last" | "when" | "meet" }>;
  shows: Step["shows"];
}) {
  const way = t.ask === "when" ? wayOf(t) : null;
  const marks = t.ask === "when" ? [way?.near, way?.far] : t.marks;
  const right = t.ask === "when" ? 1 : answerOf(t);
  const from = t.ask === "meet" ? [t.touch, t.other] : [t.touch];
  const mark = marks[right];
  const all = mark ? far(t.touch, mark) : 0;
  const r = shows === 0 ? 0 : shows === 1 ? all * 0.55 : all;
  return (
    <svg className="po-pot" viewBox="0 0 220 104" role="img" aria-label="הקדרה מלפנים">
      <clipPath id="po-inside">
        <path d="M34 8h152c12 30 8 62-30 90H64C26 70 22 38 34 8z" />
      </clipPath>
      <g clipPath="url(#po-inside)">
        <path className="po-liquid" d="M0 0h220v104H0z" />
        {from.map((s) => (
          <circle key={`${s.x} ${s.y}`} className="po-ice" cx={px(s.x)} cy={py(s.y)} r={r * 8.4} />
        ))}
      </g>
      <path className="po-rim" d="M34 8h152c12 30 8 62-30 90H64C26 70 22 38 34 8z" />
      {way?.dots.map((d) => (
        <circle key={d.x} className="po-gap" cx={px(d.x)} cy={py(d.y)} r="2" />
      ))}
      {from.map((s) => (
        <path
          key={`${s.x} ${s.y}`}
          className="po-seed"
          d="M0-8 5 0 0 8-5 0z"
          transform={`translate(${px(s.x)} ${py(s.y)})`}
        />
      ))}
      {marks.map(
        (m, i) =>
          m && (
            <g
              key={MARK[i]}
              className="po-mark"
              data-on={(shows === 2 && i === right) || undefined}
              transform={`translate(${px(m.x) - 10} ${py(m.y) - 10}) scale(.83)`}
            >
              <path d={MARK[i]} />
            </g>
          ),
      )}
    </svg>
  );
}
function Picture({ task: t, shows }: { task: Task; shows: Step["shows"] }) {
  switch (t.ask) {
    case "need":
    case "mend": {
      const right = HEATS.find((h) => GLOW[h].bright >= t.need.bright && GLOW[h].long >= t.need.long);
      const have = shows === 2 && right ? GLOW[right] : t.ask === "mend" ? GLOW[t.was] : null;
      return <Needs need={t.need} have={have} />;
    }
    case "half":
      return (
        <p className="po-chain" dir="ltr">
          {Array.from({ length: t.steps + 1 }, (_, i) => t.from / 2 ** i)
            .slice(0, shows === 0 ? 1 : shows === 1 ? 2 : undefined)
            .join("  →  ")}
        </p>
      );
    case "left":
    case "hid": {
      const pours = t.ask === "left" ? t.pours : shows === 2 ? [t.had, t.pour] : [t.pour];
      const left = sum(pours);
      return (
        <>
          <Pours pours={pours} done={shows === 2 ? 99 : 0} />
          {shows === 2 && (
            <i className="po-blob" style={{ background: SCALE[left > 0 ? 1 : left < 0 ? 13 : EVEN] }} />
          )}
        </>
      );
    }
    case "water":
      return (
        <p className="po-steps" dir="ltr">
          {SCALE.slice(1).map((c, i) => {
            const to = t.from < EVEN ? 1 : -1;
            const steps = (i + 1 - t.from) * to;
            const on = steps >= 0 && steps <= (shows === 0 ? 0 : shows === 1 ? 1 : t.times);
            return (
              <i key={c} data-on={on || undefined} style={{ background: c }}>
                {on ? i + 1 : ""}
              </i>
            );
          })}
        </p>
      );
    default:
      return <Pot task={t} shows={shows} />;
  }
}

function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil po-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel po-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}

/** The first look at another subject. It is told right here, and only whoever wants to goes there. */
export function Taste({ link, onClose }: { link: Link; onClose(): void }) {
  return (
    <Board name={link.title} onClose={onClose}>
      <h2>{link.title}</h2>
      <div className="po-page">
        {link.taste.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className="b-row">
        <Button look="quiet" onClick={onClose}>
          להישאר כאן
        </Button>
        <Button look="quiet" onClick={link.go}>
          ללכת לשם
        </Button>
      </div>
    </Board>
  );
}

/** Another exercise of the same kind, solved together to the end. One's own waits meanwhile as it is. */
export function Guide({
  task,
  step,
  page,
  onTurn,
  onClose,
}: {
  task: Task;
  step: Step;
  page: { step: number; of: number };
  onTurn(by: 1 | -1): void;
  onClose(): void;
}) {
  const last = page.step === page.of - 1;
  return (
    <Board name="דוגמה אחרת" onClose={onClose}>
      <h2>פותרים יחד אחד אחר</h2>
      <div className="po-page" aria-live="polite">
        <Picture task={task} shows={step.shows} />
        <p>{sentence(step.say)}</p>
      </div>
      <div className="po-turn">
        <Go to="back" look="quiet" name="הקודם" disabled={!page.step} onClick={() => onTurn(-1)} />
        <Steps step={page.step} of={page.of} />
        <Go to={last ? "end" : "next"} name={last ? "עכשיו תורי" : "הבא"} onClick={() => onTurn(1)} />
      </div>
    </Board>
  );
}
