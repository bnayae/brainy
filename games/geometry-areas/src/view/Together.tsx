import { Button } from "@brainy/ui";
import { type Session, type Together as State, stepOf } from "../logic";
import { Plan } from "./Plan";

/** A floor like the one in the task, solved from start to end, one small question after another. */
export function Together({ state, session }: { state: State; session: Session }) {
  const step = stepOf(state);
  return (
    <section className="ga-sheet" aria-label="פותרים יחד">
      <div className="b-panel ga-learn">
        <Plan
          floor={state.floor}
          split={state.split}
          marked={step?.shows}
          lit={step ? [] : (state.steps.at(-1)?.shows ?? [])}
        />
        <div className="ga-words" aria-live="polite">
          <p className="b-note">פותרים יחד רחבה דומה</p>
          <h2>{step ? step.title : `זהו! ${state.steps.at(-1)?.answer} אריחים`}</h2>
          <p>{step ? (state.again ? step.help : "") : "ככה עושים גם ברחבה שלנו."}</p>
        </div>
        <div className="b-row ga-actions">
          {step ? (
            step.options.map((n) => (
              <Button look="quiet" key={`${state.index}-${n}`} onClick={() => session.tell(n)}>
                {n}
              </Button>
            ))
          ) : (
            <Button onClick={() => session.goOn()}>בחזרה לרחבה</Button>
          )}
        </div>
      </div>
    </section>
  );
}
