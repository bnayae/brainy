import type { CSSProperties } from "react";
import type { Token } from "../logic";

/**
 * A calculation in digits. Each number that a line on the ground belongs to lights up when that line is drawn, in the same
 * order. Pressed, it all begins again.
 */
export function Sum({ tokens, again, onAgain }: { tokens: Token[]; again: number; onAgain?(): void }) {
  const all = (
    <bdi dir="ltr" key={again}>
      {tokens.map(({ text, order }, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the same calculation always has the same pieces
          key={i}
          style={order === null ? undefined : ({ "--order": order } as CSSProperties)}
          data-order={order ?? undefined}
        >
          {text}
        </span>
      ))}
    </bdi>
  );
  if (!onAgain || tokens.every((t) => t.order === null)) return <p className="ga-math">{all}</p>;
  return (
    <button type="button" className="ga-math" onClick={onAgain}>
      {all}
      <span className="ga-heard">להראות שוב, מספר אחרי מספר</span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12a7 7 0 1 0 2.2-5.100M7 3v4.200h4.200" />
      </svg>
    </button>
  );
}
