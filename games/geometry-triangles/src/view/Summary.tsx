import { Button } from "@brainy/ui";
import type { ReactNode } from "react";
import type { Shown, Stage, Summary as State } from "../logic";
import { Drawing } from "./drawing";

const Triangle = ({ of }: { of: Shown }) => (
  <Drawing shape={of.shape} stand={of.stand} index={of.index} corner bare />
);
const Figure = ({ of }: { of: Shown }) => (
  <figure>
    <Triangle of={of} />
    <figcaption>{of.text}</figcaption>
  </figure>
);

export function Summary({
  summary: s,
  onNext,
  children,
}: {
  summary: State;
  onNext(to: Stage): void;
  /** Where else one can go now. */
  children?: ReactNode;
}) {
  const look = (to: Stage) => (s.next === to ? undefined : "quiet");
  return (
    <section className="gt-sheet" aria-label="סיכום">
      <div className="b-panel gt-summary">
        <h2>{s.title}</h2>
        <p>{s.text}</p>
        <div className="b-row gt-actions">
          <Button look={look("practice")} onClick={() => onNext("practice")}>
            עוד אימון
          </Button>
          <Button look={look("test")} onClick={() => onNext("test")}>
            {s.test ? "מבחן חדש" : "למבחן"}
          </Button>
          {children}
        </div>
        {s.test && (
          <ol className="gt-answers">
            {[...s.answers.entries()].map(([i, a]) => (
              <li key={i} data-right={a.right}>
                <strong>{a.question}</strong>
                <span className="gt-verdict">{a.right ? "✓ נכון" : "לא הפעם"}</span>
                <div className="gt-pair">
                  {a.chosen && <Figure of={a.chosen} />}
                  <Figure of={a.answer} />
                </div>
              </li>
            ))}
          </ol>
        )}
        {s.mixed.length > 0 && (
          <>
            <h3>ככה מבדילים ביניהם</h3>
            <ul className="gt-answers">
              {s.mixed.map((m) => (
                <li key={m.title}>
                  <strong>{m.title}</strong>
                  <Triangle of={m} />
                  <span>{m.text}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
