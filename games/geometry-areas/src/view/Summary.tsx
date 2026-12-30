import { Button } from "@brainy/ui";
import type { Summary as State, Subject } from "../logic";
import { Plan } from "./Plan";

export function Summary({
  summary: s,
  onPractice,
  onTest,
}: {
  summary: State;
  onPractice(subject: Subject): void;
  onTest(subject: Subject): void;
}) {
  const tested = s.answers.length > 0;
  return (
    <section className="ga-sheet" aria-label="סיכום">
      <div className="b-panel ga-summary">
        <h2>{s.title}</h2>
        <p>{s.text}</p>
        <div className="b-row ga-actions">
          <Button look={tested && !s.learned ? undefined : "quiet"} onClick={() => onPractice(s.subject)}>
            עוד אימון
          </Button>
          <Button look={tested && !s.learned ? "quiet" : undefined} onClick={() => onTest(s.subject)}>
            {tested ? "מבחן חדש" : "למבחן"}
          </Button>
        </div>
        {tested && (
          <ol className="ga-answers">
            {[...s.answers.entries()].map(([i, a]) => (
              <li key={i} data-right={a.right}>
                <span className="ga-verdict">{a.right ? "✓ בול" : `נשלחו ${a.sent}, וצריך ${a.area}`}</span>
                <Plan floor={a.floor} />
                <span>{a.how}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
