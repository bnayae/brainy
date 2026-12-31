import { Button, Close } from "@brainy/ui";
import { type GroundOf, type Kind, type Round, stepOf } from "../logic";
import type { Place } from "./place";

/** One like the one in the task, solved from start to end, one small question after another. */
export function Together<K extends Kind, G extends GroundOf<K>>({
  place,
  state,
  session,
}: {
  place: Place<K, G>;
  state: K["together"];
  session: Round<K, G>;
}) {
  const { say } = place;
  const step = stepOf(state);
  return (
    <section className="ga-sheet b-veil" aria-label="פותרים יחד">
      <div className="b-panel ga-learn">
        {step && <Close name={say.back} onPress={() => session.goOn()} />}
        <place.Step together={state} />
        <div className="ga-words" aria-live="polite">
          <p className="b-note">{say.like}</p>
          <h2>{step ? step.title : say.found(state.steps.at(-1)?.answer ?? 0)}</h2>
          <p>{step ? (state.again ? step.help : "") : say.also}</p>
        </div>
        <div className="b-row ga-actions">
          {step ? (
            step.options.map((n) => (
              <Button look="quiet" key={`${state.index}-${n}`} onClick={() => session.tell(n)}>
                {n}
              </Button>
            ))
          ) : (
            <Button onClick={() => session.goOn()}>{say.back}</Button>
          )}
        </div>
      </div>
    </section>
  );
}
