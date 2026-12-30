import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({ look, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: "quiet" }) {
  return <button type="button" {...rest} className="b-button" data-look={look} />;
}

/** The frame around every game and screen: the way out is always in the same place. */
export function Frame({
  title,
  onBack,
  full,
  aside,
  children,
}: {
  title: string;
  onBack?: () => void;
  /** The content fills the whole screen, and the way out lies over it. For games that take place in the world. */
  full?: boolean;
  /** Stands at the other end of the header, such as the button for the sound. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="b-frame" data-full={full || undefined}>
      <header>
        {onBack && (
          <Button look="quiet" onClick={onBack}>
            <span className="b-arrow" aria-hidden="true" />
            חזרה
          </Button>
        )}
        <h1>{title}</h1>
        {aside && <div className="b-aside">{aside}</div>}
      </header>
      <main className="b-stack">{children}</main>
    </div>
  );
}

/** One bar, or a few separate steps when there are only a few. */
export function Progress({
  label,
  value,
  max,
  steps,
}: {
  label: string;
  value: number;
  max: number;
  steps?: boolean;
}) {
  return (
    <div
      className="b-progress"
      data-steps={steps || undefined}
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      {steps ? (
        Array.from({ length: max }, (_, i) => i).map((i) => <i key={i} data-on={i < value || undefined} />)
      ) : (
        <span style={{ width: `${max ? (100 * value) / max : 0}%` }} />
      )}
    </div>
  );
}
