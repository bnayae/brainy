import { Button } from "@brainy/ui";
import { type CSSProperties, useState } from "react";
import { CornerOn, path } from "./drawing";
import { type Angles, type Kind, kindOf, measure, type Triangle, turned } from "./triangle";
import { kindName } from "./words";

const answers: [Kind, string][] = [
  ["right", "מתאימה בדיוק"],
  ["acute", "קטנה מהפינה"],
  ["obtuse", "גדולה מהפינה"],
];

/** A triangle like the one in the task, solved from start to end, one small question after another. */
export function Together({ angles, onDone }: { angles: Angles; onDone(): void }) {
  const [step, setStep] = useState(0);
  const [again, setAgain] = useState(false);
  const up = turned(angles, 14, 200);
  const high = Math.max(...up.map((p) => p[1]));
  const p = up.map(([x, y]) => [150 + x, 40 + high - y]) as Triangle;
  const box = { w: 300, h: high + 80 };
  const all = measure(p);
  const big = all.indexOf(Math.max(...all));
  const kind = kindOf(angles);
  const answer = (right: boolean) => {
    setAgain(!right);
    if (right) setStep(step + 1);
  };
  return (
    <section className="gt-sheet" aria-label="פותרים יחד">
      <div className="b-panel gt-learn">
        <div className="gt-scene gt-ask-scene" style={{ "--shape": box.w / box.h } as CSSProperties}>
          <svg viewBox={`0 0 ${box.w} ${box.h}`} aria-hidden="true">
            <path className="gt-tri" d={path(p)} />
            {step > 0 && <CornerOn points={p} most={52} from={[260, 20]} />}
          </svg>
          {step === 0 &&
            [...p.entries()].map(([i, q]) => (
              <button
                type="button"
                className="gt-dot"
                key={i}
                style={{ left: `${(100 * q[0]) / box.w}%`, top: `${(100 * q[1]) / box.h}%` }}
                onClick={() => answer(i === big)}
              >
                {["א", "ב", "ג"][i]}
              </button>
            ))}
        </div>
        <div className="gt-words" aria-live="polite">
          <p className="b-note">פותרים יחד משולש דומה</p>
          {step === 0 && <h2>איפה הזווית הגדולה ביותר?</h2>}
          {step === 1 && <h2>הזווית הגדולה מול הפינה: מה רואים?</h2>}
          {step === 2 && <h2>לכן זה משולש {kindName[kind]}</h2>}
          {again && step === 0 && <p>יש זווית גדולה יותר. מחפשים איפה המשולש נפתח הכי הרבה.</p>}
          {again && step === 1 && <p>מסתכלים על הצלע השנייה: היא בתוך הפינה, בדיוק עליה או מעבר לה?</p>}
          {step === 2 && <p>ככה בודקים כל משולש: מוצאים את הזווית הגדולה ומשווים לפינה.</p>}
        </div>
        <div className="b-row gt-actions">
          {step === 1 &&
            answers.map(([k, text]) => (
              <Button look="quiet" key={k} onClick={() => answer(k === kind)}>
                {text}
              </Button>
            ))}
          {step === 2 && <Button onClick={onDone}>בחזרה למשימה</Button>}
        </div>
      </div>
    </section>
  );
}
