import { type PointerEvent, useRef } from "react";

/** A stick on the screen, for a thumb. The keyboard and pressing the ground do the same. */
export function Stick({ onMove }: { onMove(x: number, y: number): void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    const r = box.width / 2;
    let x = (e.clientX - box.left - r) / (r * 0.6);
    let y = (e.clientY - box.top - r) / (r * 0.6);
    const far = Math.max(1, Math.hypot(x, y));
    x /= far;
    y /= far;
    if (knob.current) knob.current.style.transform = `translate(${x * r * 0.5}px, ${y * r * 0.5}px)`;
    onMove(x, -y);
  };
  const stop = () => {
    if (knob.current) knob.current.style.transform = "";
    onMove(0, 0);
  };
  return (
    <div
      className="gt-stick"
      aria-hidden="true"
      onPointerDown={move}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      <span ref={knob} />
    </div>
  );
}
