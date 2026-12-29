import { Button } from "@brainy/ui";
import { type CSSProperties, useEffect, useState } from "react";
import { CornerOn, path } from "./drawing";
import { type Angles, onBase, type Triangle, turned } from "./triangle";

const flip = (t: Triangle, x: number, y: number) => t.map((p) => [x + p[0], y - p[1]]) as Triangle;
const on = (angles: Angles, width: number) => flip(onBase(angles, width), 200, 196);
const steps: { title: string; text: string; tri?: Triangle; spin?: boolean }[] = [
  { title: "פינה של ריבוע", text: "בכל ריבוע יש ארבע פינות כאלה. לזווית שבפינה קוראים זווית ישרה." },
  {
    title: "מתאימה בדיוק: ישר זווית",
    text: "מניחים את הפינה על הזווית הגדולה של המשולש. היא מתאימה בדיוק, אז זה משולש ישר זווית.",
    tri: on([90, 36, 54], 210),
  },
  {
    title: "הזווית קטנה מהפינה: חד זוויות",
    text: "אפילו הזווית הגדולה קטנה מהפינה, אז כל הזוויות חדות. זה משולש חד זוויות.",
    tri: on([57, 53, 70], 200),
  },
  {
    title: "הזווית גדולה מהפינה: קהה זווית",
    text: "הזווית הגדולה בולטת מעבר לפינה. זה משולש קהה זווית.",
    tri: on([33, 25, 122], 270),
  },
  {
    title: "מסובבים, והסוג לא משתנה",
    text: "הפינה מסתובבת יחד עם המשולש, ועדיין מתאימה בדיוק. לכן בודקים את הזווית ולא איך המשולש עומד.",
    tri: flip(turned([90, 40, 50], 0, 170), 200, 186),
    spin: true,
  },
];
const SECONDS = 7;

export function Learn({ calm, onDone }: { calm: boolean; onDone(to: "practice" | "test"): void }) {
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(!calm);
  const last = at === steps.length - 1;
  useEffect(() => {
    if (!run || last) return;
    const id = setTimeout(() => setAt(at + 1), SECONDS * 1000);
    return () => clearTimeout(id);
  }, [run, at, last]);
  const go = (to: number) => {
    setRun(false);
    setAt(to);
  };
  const s = steps[at] as (typeof steps)[number];
  return (
    <section className="gt-sheet" aria-label="לומדים">
      <div className="b-panel gt-learn">
        <svg viewBox="0 0 400 216" className="gt-scene" aria-hidden="true" key={at}>
          {s.tri ? (
            <g
              className={s.spin ? "gt-spin" : undefined}
              style={{ "--seconds": `${SECONDS}s` } as CSSProperties}
            >
              <path className="gt-tri" d={path(s.tri)} />
              <CornerOn points={s.tri} most={62} from={[330, 20]} />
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
            שלב {at + 1} מתוך {steps.length}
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
