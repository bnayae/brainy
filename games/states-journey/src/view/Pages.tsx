import { Close, Go, Steps } from "@brainy/ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Point, Step } from "../logic";
import { Drawn, lines } from "./signs";

/** What is read, over the world. The keyboard goes into it, and it closes with its X or with the way back. */
function Board({ name, onClose, children }: { name: string; onClose(): void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <section className="b-message b-veil sj-sheet" data-long aria-label={name} ref={box} tabIndex={-1}>
      <div className="b-panel sj-board">
        <Close name="לסגור" onPress={onClose} />
        {children}
      </div>
    </section>
  );
}

const told = {
  sponge: "שלג הוא גרגרים של קרח עם מקום ריק ביניהם. מה שנמס ראשון נשאר שם, כמו בספוג.",
  only: "רק כשאין עוד מקום בין הגרגרים המים מתחילים לרדת.",
};
/** Another exercise of the same kind, in steps that wait for whoever reads. It never says the answer of this one. */
function say(step: Step): string {
  switch (step.say) {
    case "ask":
      return `דוגמה אחרת: גבעה קטנה ששלג שלה מחזיק ${step.of.holds}, וחומה של ${step.of.top} סימנים. כמה חום צריך?`;
    case "first":
      return `קודם השלג מתמלא: ${step.n}. בינתיים למטה יבש.`;
    case "then":
      return `אחר כך המים צריכים לעלות עד ראש החומה: עוד ${step.n}.`;
    case "all":
      return `ביחד: ${step.n}. עכשיו אותו דבר עם ההר שלנו.`;
  }
}
/** How one finds it out, one step after another. */
export function Guide({ steps, onClose }: { steps: readonly Step[]; onClose(): void }) {
  const [at, setAt] = useState(0);
  const pages = [
    { sign: lines.grains, text: told.sponge },
    { sign: lines.drinks, text: told.only },
    ...steps.map((s) => ({
      sign: s.say === "first" ? lines.drinks : s.say === "then" ? lines.wall : lines.sun,
      text: say(s),
    })),
  ];
  const page = pages[at];
  if (!page) return null;
  const name = "איך שלג נעשה נחל?";
  return (
    <Board name={name} onClose={onClose}>
      <h2>{name}</h2>
      <div className="sj-page" aria-live="polite">
        <div className="sj-signs">
          <Drawn className="sj-icon" d={page.sign} />
        </div>
        <p>{page.text}</p>
      </div>
      <div className="sj-turn">
        <Go to="back" look="quiet" name="הקודם" disabled={!at} onClick={() => setAt(at - 1)} />
        <Steps step={at} of={pages.length} />
        {at === pages.length - 1 ? (
          <Go to="end" name="הבנתי" onClick={onClose} />
        ) : (
          <Go to="next" name="הבא" onClick={() => setAt(at + 1)} />
        )}
      </div>
    </Board>
  );
}
export type { Point };
