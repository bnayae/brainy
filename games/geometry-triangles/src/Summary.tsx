import { Button } from "@brainy/ui";
import { Drawing } from "./drawing";
import { answerOf, type Item } from "./item";
import { correct, LEARNED, mixedUp, type Round, type Stage } from "./round";
import { type Kind, kindOf } from "./triangle";
import { against, kindName, question } from "./words";

const example: Record<Kind, Item["things"][number]> = {
  right: { angles: [90, 35, 55] },
  acute: { angles: [58, 52, 70] },
  obtuse: { angles: [34, 26, 120] },
};

export function Summary({ round, onNext }: { round: Round; onNext(to: Stage): void }) {
  const good = correct(round);
  const test = round.stage === "test";
  const learned = good >= LEARNED;
  const mixed = mixedUp(round);
  const all = round.items.length;
  return (
    <section className="gt-sheet" aria-label="סיכום">
      <div className="b-panel gt-summary">
        <h2>{test ? `${good} מתוך ${all} במבחן` : "חמש המשימות נפתרו"}</h2>
        <p>
          {test
            ? learned
              ? "הנושא נלמד: ההבדל בין המשולשים ברור."
              : "חלק מהסוגים עוד מתבלבלים. ההסבר שלהם מחכה כאן, ואחריו אפשר להתאמן ולנסות מבחן חדש."
            : good === all
              ? "כל המשולשים זוהו כבר בניסיון הראשון."
              : `${good} מהם זוהו כבר בניסיון הראשון, והשאר אחרי בדיקה עם הפינה.`}
        </p>
        <div className="b-row gt-actions">
          <Button look={test && !learned ? undefined : "quiet"} onClick={() => onNext("practice")}>
            עוד אימון
          </Button>
          <Button look={test && !learned ? "quiet" : undefined} onClick={() => onNext("test")}>
            {test ? "מבחן חדש" : "למבחן"}
          </Button>
        </div>
        {test && (
          <ol className="gt-answers">
            {[...round.items.entries()].map(([i, t]) => {
              const a = round.answers[i];
              const right = answerOf(t);
              const chosen = t.things[a?.first ?? 0] as Item["things"][number];
              return (
                <li key={i} data-right={a?.right}>
                  <strong>{question(t)}</strong>
                  <span className="gt-verdict">{a?.right ? "✓ נכון" : "לא הפעם"}</span>
                  <div className="gt-pair">
                    {!a?.right && (
                      <figure>
                        <Drawing shape={chosen} stand={t.stand} index={a?.first ?? 0} corner bare />
                        <figcaption>נבחר: {kindName[kindOf(chosen.angles)]}</figcaption>
                      </figure>
                    )}
                    <figure>
                      <Drawing
                        shape={t.things[right] as Item["things"][number]}
                        stand={t.stand}
                        index={right}
                        corner
                        bare
                      />
                      <figcaption>
                        {a?.right ? "" : "התשובה: "}
                        {kindName[t.ask]}
                      </figcaption>
                    </figure>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {test && mixed.length > 0 && (
          <>
            <h3>ככה מבדילים ביניהם</h3>
            <ul className="gt-answers">
              {mixed.map((k) => (
                <li key={k}>
                  <strong>משולש {kindName[k]}</strong>
                  <Drawing shape={example[k]} stand="roof" index={0} corner bare />
                  <span>{against[k]}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
