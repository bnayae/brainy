import { Fragment } from "react";
import type { Piece } from "../logic";

const FRACTION = /((?:\d+ )?\d+\/\d+)/;
/** An amount such as 2 2/3, written one over the other as in a book. */
function Amount({ text }: { text: string }) {
  const [, whole, over, under] = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text) ?? [];
  if (!over) return text;
  return (
    <span className="ps-frac" role="img" aria-label={text}>
      {whole}
      <span>
        <i>{over}</i>
        <i>{under}</i>
      </span>
    </span>
  );
}
/** What one reads, with every fraction in it written as a fraction. */
export const Say = ({ text }: { text: string }) => (
  <>
    {text.split(FRACTION).map((t, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a line never change places
      <Fragment key={i}>{i % 2 ? <Amount text={t} /> : t}</Fragment>
    ))}
  </>
);
/** The sum, one step after the other. `now`: it is still worked out, and all of it is there at once. */
export function Sum({ steps, now }: { steps: readonly Piece[][]; now?: boolean }) {
  if (!steps.length) return null;
  return (
    <div
      className="ps-sum"
      data-now={now || undefined}
      role="img"
      aria-label={steps
        .flat()
        .map((p) => p.text)
        .join(" ")}
    >
      {steps.map((step, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the steps never change places
        <span key={i} style={{ animationDelay: `${i * 0.7}s` }}>
          {step.map((p, j) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: nor do their pieces
            <b key={j} data-tone={p.tone}>
              <Say text={p.text} />
              {p.under && <small>{p.under}</small>}
            </b>
          ))}
        </span>
      ))}
    </div>
  );
}
