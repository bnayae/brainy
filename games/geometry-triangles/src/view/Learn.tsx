import { Button } from "@brainy/ui";
import { type CSSProperties, useEffect, useState } from "react";
import { type LessonStep, lesson, onBase, STEP_SECONDS, type Triangle, turned } from "../logic";
import { CornerOn, path } from "./drawing";

const flip = (t: Triangle, x: number, y: number) => t.map((p) => [x + p[0], y - p[1]]) as Triangle;
/** How wide a triangle is drawn, so that each one fills the picture. */
const width: Record<string, number> = { right: 210, obtuse: 270 };
const draw = ({ id, angles, turns }: LessonStep) =>
  angles &&
  (turns ? flip(turned(angles, 0, 170), 200, 186) : flip(onBase(angles, width[id] ?? 200), 200, 196));

export function Learn({ calm, onDone }: { calm: boolean; onDone(to: "practice" | "test"): void }) {
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(!calm);
  const last = at === lesson.length - 1;
  useEffect(() => {
    if (!run || last) return;
    const id = setTimeout(() => setAt(at + 1), STEP_SECONDS * 1000);
    return () => clearTimeout(id);
  }, [run, at, last]);
  const go = (to: number) => {
    setRun(false);
    setAt(to);
  };
  const s = lesson[at] as LessonStep;
  const tri = draw(s);
  return (
    <section className="gt-sheet b-veil" aria-label="לומדים">
      <div className="b-panel gt-learn">
        <svg viewBox="0 0 400 216" className="gt-scene" aria-hidden="true" key={at}>
          {tri ? (
            <g
              className={s.turns ? "gt-spin" : undefined}
              style={{ "--seconds": `${STEP_SECONDS}s` } as CSSProperties}
            >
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
          <p className="b-note">
            שלב {at + 1} מתוך {lesson.length}
          </p>
          <h2>{s.title}</h2>
          <p>{s.text}</p>
        </div>
        <div className="b-row gt-actions">
          {last ? (
            <>
              <Button onClick={() => onDone("practice")}>מתאמנים</Button>
              <Button look="quiet" onClick={() => onDone("test")}>
                למבחן
              </Button>
              <Button look="quiet" onClick={() => go(0)}>
                מההתחלה
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => go(at + 1)}>הבא</Button>
              {at > 0 && (
                <Button look="quiet" onClick={() => go(at - 1)}>
                  הקודם
                </Button>
              )}
              <Button look="quiet" onClick={() => setRun(!run)}>
                {run ? "לעצור" : "להריץ ברצף"}
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
