import type { Midway } from "@brainy/game-sdk";
import { Button, useBack } from "@brainy/ui";
import {
  around,
  aside,
  inside,
  lies,
  mapOf,
  nearTo,
  onAtlas,
  type Plot,
  plots,
  roofs,
  seats,
  streetOf,
  titles,
  views,
} from "@brainy/world/town";
import {
  type CSSProperties,
  Fragment,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Spot } from "./pins";
import { DRAGS, Roam } from "./roam";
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
 * The map, from two distances: the place one is in from above, with everything one gets to from it and the places beside
 * it, and the world around it. A pinch or the button goes from one to the other. In the near one a press makes the player run there, and in the
 * wide one it brings one there.
 */
export default function WorldMap({
  at,
  from = "near",
  here,
  face,
  shut,
  waits,
  mid,
  closed,
  through,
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
  /** The gates of the games that wait in the middle. */
  waits: readonly string[];
  /** It was opened from the middle of a game, and this waits there. */
  mid?: Midway;
  /** What isn't on this device yet. */
  closed(to: string): boolean;
  /** Where one goes first, for what comes only once somebody is there. */
  through?(to: string): string | undefined;
  go(to: string): void;
  onClose(): void;
}) {
  useBack(1, onClose);
  // A game is inside the street of its gate.
  const street = streetOf(at);
  const spot = mapOf(street) ? street : "geometry";
  const [far, setFar] = useState<Far>(from);
  /** The place that is in the middle of the near map. */
  const [over, setOver] = useState(spot);
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const first = box.current?.querySelector<HTMLElement>(".wm-mid .b-button, button");
    first?.focus({ preventScroll: true });
    const on = (e: KeyboardEvent) => e.code === "Escape" && close.current();
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, []);
  // Closing takes one step back in the history, and only then one goes on, or the step back would undo it.
  const then = (next: () => void) => {
    const on = () => {
      clearTimeout(late);
      removeEventListener("popstate", on);
      next();
    };
    const late = setTimeout(on, 400);
    addEventListener("popstate", on);
    onClose();
  };
  const pick = (to: string) =>
    then(() => {
      if (!(far === "near" && here?.run(to))) go(to);
    });
  // A place waits also when a game inside it does.
  const waiting = (id: string) =>
    waits.includes(id) || (id !== spot && Object.keys(mapOf(id)?.gates ?? {}).some((g) => waits.includes(g)));
  /** How much of the bottom is taken by what waits here. */
  const [foot, setFoot] = useState(0);
  const strip = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const e = strip.current;
    if (!e) return setFoot(0);
    const measure = () => setFoot(e.offsetHeight);
    measure();
    const o = new ResizeObserver(measure);
    o.observe(e);
    return () => o.disconnect();
  }, []);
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
        <Near
          spot={spot}
          at={at}
          here={here}
          face={face}
          shut={shut}
          foot={foot}
          waiting={waiting}
          closed={closed}
          through={through}
          pick={pick}
          onOver={setOver}
        />
      ) : (
        <Wide
          spot={spot}
          at={at}
          shut={shut}
          waiting={waiting}
          closed={closed}
          through={through}
          pick={pick}
          onHere={() => setFar("near")}
        />
      )}
      <header>
        <h2>{far === "near" ? titles[over] : "לאן הולכים?"}</h2>
        <Button look="quiet" onClick={() => setFar(far === "near" ? "wide" : "near")}>
          <Lens out={far === "near"} />
          {far === "near" ? "כל העולם" : "מקרוב"}
        </Button>
        <Button look="quiet" aria-label={mid ? "לחזור למשחק" : "לסגור את המפה"} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </Button>
      </header>
      {mid && (
        <section className="wm-mid b-panel b-over" ref={strip} aria-label={mid.title}>
          <i aria-hidden="true">{mid.drawing}</i>
          <p>
            <b>{mid.title}</b>
            <span>או לבחור במפה מקום אחר</span>
          </p>
          <div>
            <Button onClick={onClose}>להמשיך</Button>
            {mid.help && (
              <Button look="quiet" onClick={() => then(() => mid.help?.())}>
                להמשיך עם עזרה
              </Button>
            )}
          </div>
        </section>
      )}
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
  waits,
  children,
  ...rest
}: {
  id: string;
  waits?: boolean;
  children?: ReactNode;
  "data-pin"?: string;
  "data-gone"?: boolean;
  "data-closed"?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "id">) {
  return (
    <button type="button" data-waits={waits || undefined} {...rest}>
      <i>
        <img src={views[id]} alt="" />
      </i>
      <span>{titles[id]}</span>
      {waits && <em>מחכה לך</em>}
      {children}
    </button>
  );
}

/** What isn't on this device yet: it is on its way, or it comes once one is in another place. */
const Late = ({ by }: { by?: string }) => <em>{by ? `דרך ${titles[by]}` : "בדרך"}</em>;

/**
 * The city from above, as one picture that a finger drags: the place one is in, and the places around it. Roam knows
 * where everything is, and in every picture it goes straight to the page, so that nothing lags behind the finger.
 */
function Near({
  spot,
  at,
  here,
  face,
  shut,
  foot,
  waiting,
  closed,
  through,
  pick,
  onOver,
}: {
  spot: string;
  at: string;
  here?: Here;
  face?: string;
  shut: readonly string[];
  /** How much of the bottom is taken, in pixels. */
  foot: number;
  waiting(id: string): boolean;
  closed(to: string): boolean;
  through?(to: string): string | undefined;
  pick(to: string): void;
  /** Another place is in the middle now. */
  onOver(id: string): void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const land = useRef<HTMLDivElement>(null);
  const mine = useRef<HTMLButtonElement>(null);
  const [roam] = useState(() => {
    const map = mapOf(spot);
    // Inside a game one stands at its gate.
    const me = map && (here && at === spot ? map.on(here.x, here.z) : (map.gates[at] ?? map.start));
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    return new Roam({ spot, at, me: onAtlas(spot, me ?? [0.5, 0.5]), shut, calm });
  });
  /** What is on the page: it changes only when something comes or goes. */
  const [page, setPage] = useState({
    scale: 1,
    pins: [] as string[],
    /** What was here a moment ago, and fades away. */
    gone: [] as string[],
    near: [] as string[],
    away: false,
  });
  const told = useRef(onOver);
  told.current = onOver;
  const paint = useCallback(() => {
    const [x, y] = roam.on([0, 0]);
    if (land.current) land.current.style.translate = `${x}px ${y}px`;
    const put = (e: HTMLElement | null | undefined, left: number, top: number, [gx, gy]: Spot) => {
      if (!e) return;
      e.style.translate = `calc(${left}px - 50%) calc(${top}px - 50%)`;
      e.style.setProperty("--way", `${Math.atan2(gy - top, gx - left)}rad`);
    };
    for (const p of roam.pins) {
      const e = box.current?.querySelector<HTMLElement>(`[data-pin="${p.id}"]`);
      put(e, p.x, p.y, p.spot);
      if (!e) continue;
      e.toggleAttribute("data-away", p.away);
      // A thin line to what it is about, when it had to stand elsewhere.
      const line = e.previousElementSibling as HTMLElement | null;
      const long = Math.hypot(p.spot[0] - p.x, p.spot[1] - p.y);
      if (!line) continue;
      line.hidden = long < 34;
      line.style.translate = `${p.x}px ${p.y}px`;
      line.style.rotate = `${Math.atan2(p.spot[1] - p.y, p.spot[0] - p.x)}rad`;
      line.style.width = `${long}px`;
    }
    const { me } = roam;
    put(mine.current, me.x, me.y, me.spot);
    told.current(roam.over);
    const pins = roam.pins.map((p) => p.id);
    const next = {
      scale: roam.scale,
      pins,
      gone: [] as string[],
      near: roam.near,
      away: me.away,
    };
    setPage((was) => {
      // A picture that was shown stays, so that it doesn't come again.
      next.near = [...was.near, ...roam.near.filter((id) => !was.near.includes(id))];
      next.gone = [...was.pins, ...was.gone].filter((id) => !pins.includes(id)).sort();
      return JSON.stringify(was) === JSON.stringify(next) ? was : next;
    });
  }, [roam]);
  /** It is drawn again and again only while something moves. */
  const raf = useRef(0);
  const last = useRef(0);
  const run = useCallback(() => {
    if (raf.current) return;
    last.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last.current) / 1000));
      last.current = now;
      const more = roam.step(dt);
      paint();
      raf.current = more ? requestAnimationFrame(tick) : 0;
    };
    raf.current = requestAnimationFrame(tick);
  }, [roam, paint]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useLayoutEffect(() => {
    const e = box.current;
    if (!e) return;
    const fit = () => {
      const [wide, high] = [e.clientWidth || innerWidth, e.clientHeight || innerHeight];
      roam.size({ wide, high, top: high < 480 ? 58 : 72, foot: foot && foot + 12 });
      paint();
      run();
    };
    fit();
    const o = new ResizeObserver(fit);
    o.observe(e);
    return () => o.disconnect();
  }, [roam, paint, run, foot]);
  // Whatever has just come onto the page goes to its place at once.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when something came or went.
  useLayoutEffect(paint, [page, paint]);
  // The arrows move the map as well.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!way || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      roam.push((way[0] ?? 0) * 140, (way[1] ?? 0) * 140);
      run();
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, [roam, run]);

  /** The finger that drags, and where it came down. With a second one it is a pinch, and nothing is dragged. */
  const finger = useRef<{ id: number; x: number; y: number; drags: boolean; stops: boolean } | null>(null);
  const down = (e: PointerEvent) => {
    if (finger.current || !e.isPrimary) {
      if (finger.current?.drags) roam.drop(e.timeStamp);
      finger.current = null;
      return;
    }
    if (e.button) return;
    // A touch stops a map that still runs, and then it means nothing else.
    finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, drags: false, stops: roam.runs };
    roam.grab(e.timeStamp);
    roam.drop(e.timeStamp);
  };
  const move = (e: PointerEvent) => {
    const f = finger.current;
    if (f?.id !== e.pointerId) return;
    if (!f.drags) {
      if (Math.hypot(e.clientX - f.x, e.clientY - f.y) < DRAGS) return;
      // From here on it is ours, also when it began on a name: no press comes of it.
      Object.assign(f, { drags: true, x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);
      roam.grab(e.timeStamp);
      run();
    }
    roam.drag(e.clientX - f.x, e.clientY - f.y, e.timeStamp);
  };
  const up = (e: PointerEvent) => {
    const f = finger.current;
    if (f?.id !== e.pointerId) return;
    finger.current = null;
    if (f.drags) {
      roam.drop(e.timeStamp);
      // The press that the browser makes of it comes right after.
      dragged.current = e.timeStamp;
      run();
    } else if (!f.stops && e.type === "pointerup" && !(e.target as Element).closest("button")) {
      const edge = e.currentTarget.getBoundingClientRect();
      const to = roam.touch(e.clientX - edge.left, e.clientY - edge.top);
      if (to && !bars(to) && !shut.includes(to)) pick(to);
    }
  };
  const dragged = useRef(-1e9);
  /** One presses a name, or the place itself. */
  const gates = mapOf(spot)?.gates ?? {};
  /** What isn't on this device yet can't be gone to from afar. To its gate one runs, and there it says how far it is. */
  const bars = (id: string) => closed(id) && !through?.(id) && !(at === spot && here && gates[id]);
  return (
    <div
      className="wm-roll"
      ref={box}
      dir="ltr"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={(e) => {
        if (e.ctrlKey) return;
        roam.push(e.deltaX, e.deltaY);
        run();
      }}
      onClickCapture={(e) => {
        if (e.timeStamp - dragged.current < 60) e.stopPropagation();
      }}
    >
      <div className="wm-city" ref={land} style={{ "--metre": `${page.scale}px` } as CSSProperties}>
        {/* Where there is nothing to go to there are plain roofs, and over them lies the light of what is beside them. */}
        <i
          className="wm-roofs"
          style={{
            ...lay(around),
            backgroundImage: `url("${roofs.url}")`,
            backgroundSize: `calc(${roofs.wide} * var(--metre)) calc(${roofs.high} * var(--metre))`,
          }}
        />
        {Object.entries(plots).map(([id, p]) => (
          <i
            key={id}
            data-closed={closed(id) || undefined}
            style={{
              ...lay(p),
              backgroundImage: page.near.includes(id)
                ? `url("${closed(id) ? views[id] : mapOf(id)?.url}")`
                : undefined,
            }}
          />
        ))}
        <i style={{ ...lay(around), backgroundImage: `url("${around.url}")` }} />
      </div>
      <div className="wm-pins" data-small={Math.min(innerWidth, innerHeight) < 600 || undefined}>
        {[...page.pins, ...page.gone].map((id) => (
          <Fragment key={id}>
            <u hidden />
            <Pin
              id={id}
              data-pin={id}
              data-gone={page.gone.includes(id) || undefined}
              data-closed={closed(id) || undefined}
              waits={waiting(id)}
              aria-disabled={bars(id) || undefined}
              onClick={() => !bars(id) && pick(id)}
            >
              {closed(id) && <Late by={through?.(id)} />}
              {/* What it leads to is off the screen, on this side. */}
              <s />
            </Pin>
          </Fragment>
        ))}
        <button
          type="button"
          className="wm-me"
          ref={mine}
          data-away={page.away || undefined}
          disabled={!page.away}
          aria-label={page.away ? "לחזור למקום שלי במפה" : "כאן"}
          onClick={() => {
            roam.home();
            run();
          }}
        >
          <b>{face && <img src={face} alt="" />}</b>
          <span dir="rtl">כאן</span>
          <s />
        </button>
      </div>
    </div>
  );
}
/** Where something lies on the map of the city, in metres. */
const lay = (p: Plot) => ({
  left: `calc(${p.left} * var(--metre))`,
  top: `calc(${p.top} * var(--metre))`,
  width: `calc(${p.wide} * var(--metre))`,
  height: `calc(${p.high} * var(--metre))`,
});

function Wide({
  spot,
  at,
  shut,
  waiting,
  closed,
  through,
  pick,
  onHere,
}: {
  spot: string;
  at: string;
  shut: readonly string[];
  waiting(id: string): boolean;
  closed(to: string): boolean;
  through?(to: string): string | undefined;
  pick(to: string): void;
  onHere(): void;
}) {
  // A game that waits in the middle has its own spot too, also when it is far from here.
  const left = Object.keys(inside).filter((id) => lies[id] && waiting(id));
  const near = [...new Set([...nearTo(at), ...left])].filter(
    (id) => id !== at && id !== spot && !shut.includes(id),
  );
  const lying = useLying();
  const lie = [spot, ...near].map((id) => ({ id, at: lying[id] ?? [1, 1] }));
  // A column or a row with nothing in it takes no room.
  const used = [0, 1].map((k) => [...new Set(lie.map((p) => p.at[k] as number))].sort((a, b) => a - b));
  const packed = (at: readonly number[]) =>
    [0, 1].map((k) => (used[k] ?? []).indexOf(at[k] as number)) as [number, number];
  const all = lie.map((p) => ({ id: p.id, at: packed(p.at) }));
  const [across = 1, count = 1] = used.map((u) => u.length);
  const place = (id: string) => {
    const [x, y] = all.find((p) => p.id === id)?.at ?? [0, 0];
    // In a language that is read from the right, the first column of a grid is on the right.
    return { gridColumn: across - x, gridRow: y + 1 };
  };
  const [hx, hy] = all[0]?.at ?? [0, 0];
  return (
    <div className="wm-land" style={{ gridTemplate: `repeat(${count}, 1fr) / repeat(${across}, 1fr)` }}>
      <svg viewBox={`0 0 ${across} ${count}`} preserveAspectRatio="none" aria-hidden="true">
        {all.slice(1).map(({ id, at: [x, y] }) => (
          <path
            key={id}
            d={`M${hx + 0.5} ${hy + 0.5} Q${(hx + x) / 2 + 0.5 + (y - hy) * 0.09} ${(hy + y) / 2 + 0.5 - (x - hx) * 0.09} ${x + 0.5} ${y + 0.5}`}
          />
        ))}
      </svg>
      {all.map(({ id }) =>
        id === spot ? (
          <Pin
            key={id}
            id={id}
            style={place(id)}
            aria-current
            onClick={at === spot ? onHere : () => pick(id)}
          >
            <em>כאן</em>
          </Pin>
        ) : (
          <Pin
            key={id}
            id={id}
            waits={waiting(id)}
            style={place(id)}
            disabled={closed(id) && !through?.(id)}
            onClick={() => pick(id)}
          >
            {closed(id) && <Late by={through?.(id)} />}
          </Pin>
        ),
      )}
    </div>
  );
}

const upright = seats(lies, 3);
const wider = seats(aside, 4);
/** Where the places lie on this screen. It may be turned while the map is open. */
function useLying() {
  const [wide] = useState(() => matchMedia("(orientation: landscape)"));
  return useSyncExternalStore(
    (on) => {
      wide.addEventListener("change", on);
      return () => wide.removeEventListener("change", on);
    },
    () => (wide.matches ? wider : upright),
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
