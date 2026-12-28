import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({ look, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: "quiet" }) {
  return <button type="button" {...rest} className="b-button" data-look={look} />;
}

/** The frame around every game and screen: the way out is always in the same place. */
export function Frame({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="b-frame">
      <header>
        {onBack && (
          <Button look="quiet" onClick={onBack}>
            חזרה
          </Button>
        )}
        <h1>{title}</h1>
      </header>
      <main className="b-stack">{children}</main>
    </div>
  );
}

export function Progress({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div
      className="b-progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={max}
    >
      <span style={{ width: `${max ? (100 * value) / max : 0}%` }} />
    </div>
  );
}
