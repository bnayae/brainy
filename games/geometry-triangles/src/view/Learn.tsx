import { dir } from "@brainy/language";
import { Button, Close, Go, Steps } from "@brainy/ui";
import { useEffect, useState } from "react";
import { type LessonStep, lesson, onBase, type Triangle, turned } from "../logic";
import { CornerOn, path } from "./drawing";

const flip = (t: Triangle, x: number, y: number) => t.map((p) => [x + p[0], y - p[1]]) as Triangle;
/** How wide a triangle is drawn, so that each one fills the picture. */
const width: Record<string, number> = { right: 210, obtuse: 270 };
const draw = ({ id, angles, turns }: LessonStep) =>
  angles &&
  (turns ? flip(turned(angles, 0, 170), 200, 186) : flip(onBase(angles, width[id] ?? 200), 200, 196));

/** How one tells the kinds apart, step after step. Each step stays until the player goes on. */
export function Learn({
  covered,
  onDone,
  onSkip,
  onTest,
}: {
  /** Something lies over all of it, such as the map, and takes the keys. */
  covered?: boolean;
  onDone(): void;
  onSkip(): void;
  onTest(): void;
}) {
  const [at, setAt] = useState(0);
  const last = at === lesson.length - 1;
  const s = lesson[at] as LessonStep;
  const tri = draw(s);
  // The arrows go from step to step as one reads: in Hebrew to the left is on.
  useEffect(() => {
    if (covered) return;
    const turn = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const on = dir === "ltr" ? -1 : 1;
      const by = e.key === "ArrowLeft" ? on : e.key === "ArrowRight" ? -on : 0;
      if (by) setAt((n) => Math.min(lesson.length - 1, Math.max(0, n + by)));
    };
    addEventListener("keydown", turn);
    return () => removeEventListener("keydown", turn);
  }, [covered]);
  return (
    <section className="gt-sheet b-veil" aria-label="איך מזהים">
      <div className="b-panel gt-learn">
        {!last && <Close name="לדלג" onPress={onSkip} />}
        <svg viewBox="0 0 400 216" className="gt-scene" aria-hidden="true" key={at}>
          {tri ? (
            <g className={s.turns ? "gt-spin" : undefined}>
              <path className="gt-tri" d={path(tri)} />
              <CornerOn points={tri} most={62} from={[330, 20]} />
            </g>
          ) : (
            <>
              <path className="gt-tri" d="M125 36H275V186H125Z" />
              <g className="gt-corner" style={{ transform: "translate(125px, 186px) rotate(-90deg)" }}>
                <path d="M0 0H56V56H0Z" />
                <path className="gt-corner-mark" d="M15 0V15H0" />
              </g>
            </>
          )}
        </svg>
        <div className="gt-words" aria-live="polite">
          <h2>{s.title}</h2>
          <p>{s.text}</p>
        </div>
        <div className="gt-turn">
          <Go to="back" look="quiet" name="הקודם" disabled={!at} onClick={() => setAt(at - 1)} />
          <Steps step={at} of={lesson.length} />
          {last ? (
            <Go to="start" name="עכשיו תורי" onClick={onDone} />
          ) : (
            <Go to="next" name="הבא" onClick={() => setAt(at + 1)} />
          )}
        </div>
        {last && (
          <Button look="quiet" onClick={onTest}>
            למבחן
          </Button>
        )}
      </div>
    </section>
  );
}
