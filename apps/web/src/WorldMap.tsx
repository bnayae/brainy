import { Button, useBack } from "@brainy/ui";
import { lies, mapOf, nearTo, titles, views } from "@brainy/world/town";
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import "./world-map.css";

/** Where the player is, for the mark on the near map, and how it runs to a gate there. */
export interface Here {
  x: number;
  z: number;
  /** Runs there by itself. False when it can't. */
  run(to: string): boolean;
}
type Far = "near" | "wide";

/**
 * The map, from two distances: the place one is in from above, with everything one gets to from it, and the world around
 * it. A pinch or the button goes from one to the other. In the near one a press makes the player run there, and in the
 * wide one it brings one there.
 */
export default function WorldMap({
  at,
  from = "near",
  here,
  face,
  shut,
  go,
  onClose,
}: {
  /** The place, or the game inside one. */
  at: string;
  from?: Far;
  here?: Here;
  /** The face of whoever plays. */
  face?: string;
  shut: readonly string[];
  go(to: string): void;
  onClose(): void;
}) {
  useBack(1, onClose);
  // The games of the geometry street are inside it.
  const spot = lies[at] && mapOf(at) ? at : "geometry";
  const [far, setFar] = useState<Far>(from);
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    box.current?.querySelector("button")?.focus({ preventScroll: true });
    const on = (e: KeyboardEvent) => e.code === "Escape" && close.current();
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
  // Closing takes one step back in the history, and only then one goes on, or the step back would undo it.
  const pick = (to: string) => {
    const on = () => {
      clearTimeout(late);
      removeEventListener("popstate", on);
      if (!(far === "near" && here?.run(to))) go(to);
    };
    const late = setTimeout(on, 400);
    addEventListener("popstate", on);
    onClose();
  };
  const pinch = usePinch((out) => setFar(out ? "wide" : "near"));
  return (
    <div
      className="wm b-over"
      role="dialog"
      aria-modal="true"
      aria-label="מפה"
      ref={box}
      style={{ "--here": `url("${views[at] ?? views[spot]}")` } as CSSProperties}
      {...pinch}
    >
      {far === "near" ? (
        <Near spot={spot} at={at} here={here} face={face} shut={shut} pick={pick} />
      ) : (
        <Wide spot={spot} at={at} shut={shut} pick={pick} onHere={() => setFar("near")} />
      )}
      <header>
        <h2>{far === "near" ? titles[spot] : "לאן הולכים?"}</h2>
        <Button look="quiet" onClick={() => setFar(far === "near" ? "wide" : "near")}>
          <Lens out={far === "near"} />
          {far === "near" ? "כל העולם" : "מקרוב"}
        </Button>
        <Button look="quiet" aria-label="לסגור את המפה" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </Button>
      </header>
    </div>
  );
}

const Lens = ({ out }: { out: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="10.500" cy="10.500" r="6.500" />
    <path
      d={out ? "M15.300 15.300 21 21M7.500 10.500h6" : "M15.300 15.300 21 21M7.500 10.500h6M10.500 7.500v6"}
    />
  </svg>
);

/** A small round window into a place. */
function Pin({
  id,
  children,
  ...rest
}: { id: string; children?: ReactNode; style: CSSProperties } & Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "id"
>) {
  return (
    <button type="button" {...rest}>
      <i>
        <img src={views[id]} alt="" />
      </i>
      <span>{titles[id]}</span>
      {children}
    </button>
  );
}

function Near({
  spot,
  at,
  here,
  face,
  shut,
  pick,
}: {
  spot: string;
  at: string;
  here?: Here;
  face?: string;
  shut: readonly string[];
  pick(to: string): void;
}) {
  const map = mapOf(spot);
  const roll = useRef<HTMLDivElement>(null);
  // Inside a game one stands at its gate.
  const me = map && (here && at === spot ? map.on(here.x, here.z) : (map.gates[at] ?? map.start));
  const [x, y] = me ?? [0.5, 0.5];
  // Whoever plays is in the middle of the screen, as far as the map goes.
  useLayoutEffect(() => {
    const r = roll.current;
    if (!r) return;
    const middle = () => {
      r.scrollLeft = x * r.scrollWidth - r.clientWidth / 2;
      r.scrollTop = y * r.scrollHeight - r.clientHeight / 2;
    };
    middle();
    const o = new ResizeObserver(middle);
    o.observe(r);
    return () => o.disconnect();
  }, [x, y]);
  if (!map) return null;
  const [w, h] = map.size;
  const put = ([a, b]: [number, number]) => ({ left: `${a * 100}%`, top: `${b * 100}%` });
  return (
    <div className="wm-roll" ref={roll} dir="ltr">
      <div
        className="wm-near"
        style={{ "--ratio": w / h, backgroundImage: `url("${map.url}")` } as CSSProperties}
      >
        <span className="wm-me" style={put([x, y])}>
          {face && <img src={face} alt="" />}
          <b dir="rtl">כאן</b>
        </span>
        {Object.entries(map.gates)
          .filter(([to]) => !shut.includes(to) && to !== at)
          .map(([to, p]) => (
            <Pin key={to} id={to} style={put(p)} onClick={() => pick(to)} />
          ))}
      </div>
    </div>
  );
}

function Wide({
  spot,
  at,
  shut,
  pick,
  onHere,
}: {
  spot: string;
  at: string;
  shut: readonly string[];
  pick(to: string): void;
  onHere(): void;
}) {
  const near = nearTo(at).filter((id) => id !== at && id !== spot && !shut.includes(id));
  const all = [spot, ...near].map((id) => ({ id, at: lies[id] ?? [1, 1] }));
  const rows = all.map((p) => p.at[1]);
  const first = Math.min(...rows);
  const count = Math.max(...rows) - first + 1;
  const place = (id: string) => {
    const [x, y] = lies[id] ?? [1, 1];
    // In a language that is read from the right, the first column of a grid is on the right.
    return { gridColumn: 3 - x, gridRow: y - first + 1 };
  };
  const [hx, hy] = lies[spot] ?? [1, 1];
  return (
    <div className="wm-land" style={{ gridTemplateRows: `repeat(${count}, 1fr)` }}>
      <svg viewBox={`0 0 3 ${count}`} preserveAspectRatio="none" aria-hidden="true">
        {all.slice(1).map(({ id, at: [x, y] }) => (
          <path
            key={id}
            d={`M${hx + 0.5} ${hy - first + 0.5} Q${(hx + x) / 2 + 0.5 + (y - hy) * 0.09} ${(hy + y) / 2 - first + 0.5 - (x - hx) * 0.09} ${x + 0.5} ${y - first + 0.5}`}
          />
        ))}
      </svg>
      {all.map(({ id }) =>
        id === spot ? (
          <Pin key={id} id={id} style={place(id)} aria-current onClick={onHere}>
            <em>כאן</em>
          </Pin>
        ) : (
          <Pin key={id} id={id} style={place(id)} onClick={() => pick(id)} />
        ),
      )}
    </div>
  );
}

/** Two fingers that come together, or a wheel, look from further away, and the other way round. One change for each pinch. */
function usePinch(onPinch: (out: boolean) => void) {
  const fingers = useRef(new Map<number, [number, number]>());
  const began = useRef(0);
  const wheel = useRef(0);
  const wide = () => {
    const [a, b] = [...fingers.current.values()];
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };
  const off = (e: PointerEvent) => {
    fingers.current.delete(e.pointerId);
    began.current = 0;
  };
  return {
    onPointerDown(e: PointerEvent) {
      fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
      began.current = wide();
    },
    onPointerMove(e: PointerEvent) {
      if (!fingers.current.has(e.pointerId)) return;
      fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
      if (!began.current) return;
      const share = wide() / began.current;
      if (share > 0.72 && share < 1.4) return;
      began.current = 0;
      onPinch(share < 1);
    },
    onPointerUp: off,
    onPointerCancel: off,
    onWheel(e: { deltaY: number; ctrlKey: boolean; timeStamp: number }) {
      if (!e.ctrlKey || e.timeStamp - wheel.current < 500) return;
      wheel.current = e.timeStamp;
      onPinch(e.deltaY > 0);
    },
  };
}
