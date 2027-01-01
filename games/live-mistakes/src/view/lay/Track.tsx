import { type PointerEvent, type RefObject, useMemo } from "react";
import { track, type Word } from "../../logic";

/** A word as a line that one goes along with a finger. Over it are the letters of every part. */
export function Track({
  word,
  stage,
  bead,
  onDrag,
}: {
  word: Word;
  stage: number;
  /** Whoever moves it writes how far it is into `--at`. */
  bead: RefObject<HTMLDivElement | null>;
  onDrag(share: number): void;
}) {
  const { begins, letters } = useMemo(() => track(word), [word]);
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    onDrag((e.clientX - box.left) / box.width);
  };
  return (
    <div
      className="lm-track"
      dir="ltr"
      role="slider"
      aria-label="להזיז את המילה קדימה ואחורה"
      aria-valuemin={0}
      aria-valuemax={word.stages.length}
      aria-valuenow={stage + 1}
      tabIndex={0}
      ref={bead}
      onPointerDown={drag}
      onPointerMove={drag}
      onKeyDown={(e) => {
        const way = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!way) return;
        e.preventDefault();
        onDrag(Number.parseFloat(e.currentTarget.style.getPropertyValue("--at") || "0") / 100 + way * 0.03);
      }}
    >
      <u />
      <u data-gone="" />
      {begins.map((at) => (
        <s key={at} style={{ left: `${(at * 100).toFixed(1)}%` }} />
      ))}
      {letters.map(({ on: [a, n], stages, from, to }) => (
        <em
          key={from}
          data-now={stages.includes(stage) || undefined}
          style={{ left: `${((from + to) * 50).toFixed(1)}%` }}
        >
          {word.id.slice(a, a + n)}
        </em>
      ))}
      <i />
    </div>
  );
}
