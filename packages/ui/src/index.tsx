import {
  type ButtonHTMLAttributes,
  Children,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { MenuPageContext } from "./menu/Menu";

export { Amount } from "./amount/Amount";
export { Repeat, type Turn } from "./amount/turn";
export { Door } from "./Door";
export { Help, Steps, useHelp, Verdicts } from "./Help";
export { Drawing } from "./menu/drawings";
export {
  type Deaf,
  type Listening,
  listening,
  reasons,
  type Voice,
  VoiceContext,
  VoiceError,
} from "./menu/Heard";
export { Menu, type MenuPage, MenuPageContext, type MenuState, useMenu } from "./menu/Menu";
export { signsOf, soundTopic } from "./menu/topics";
export { Run } from "./run/Run";
export type { Swipe } from "./run/swipe";
export { type Says, SaysContext } from "./went";

export function Button({ look, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: "quiet" }) {
  return <button type="button" {...rest} className="b-button" data-look={look} />;
}

/** What goes on from here, each as a small drawing. On is to the left, as one reads. */
const goes = {
  again: "M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.800 3.500v4.300h-4.300",
  next: "M14.500 5.500 8 12l6.500 6.500",
  back: "M9.500 5.500 16 12l-6.500 6.500",
  stage: "M12.500 5.500 6 12l6.500 6.500M19 5.500 12.500 12l6.500 6.500",
  end: "M7 20.500v-16h11l-3 4 3 4H7",
  why: "M8.800 9.200a3.300 3.300 0 1 1 5 2.800c-1.200.7-1.800 1.300-1.800 2.700M12 18.300v.1",
  together:
    "M8 10.500a2.700 2.700 0 1 0 0-.1M16 10.500a2.700 2.700 0 1 0 0-.1M3 19c.4-3.300 2.300-4.800 5-4.800s4.100 1.300 4 4.800c.4-3.300 1.300-4.800 4-4.800s4.600 1.500 5 4.800",
  start: "M16 5.500v13L6 12z",
  stop: "M9 6v12M15 6v12",
};
/** Those that point along the way one reads. */
const ways = new Set<keyof typeof goes>(["next", "back", "stage", "start"]);
/** A small round button with a drawing and no words, for trying again and for going on. */
export function Go({
  to,
  name,
  look,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "name"> & {
  to: keyof typeof goes;
  /** For a screen reader. */
  name: string;
  look?: "quiet";
  /** This is the one thing to press now, so it breathes. */
  "data-next"?: boolean;
}) {
  return (
    <button type="button" {...rest} className="b-button b-go" data-look={look} aria-label={name}>
      <svg viewBox="0 0 24 24" aria-hidden="true" data-way={ways.has(to) || undefined}>
        <path d={goes[to]} />
      </svg>
    </button>
  );
}

/**
 * What goes on once something was told: under the right thumb, where the action is otherwise, so the stick stays free and one
 * can also just walk away. The first `Go` is the big one.
 */
export function Next({ children }: { children: ReactNode }) {
  return <div className="b-next b-over">{children}</div>;
}
/** Closes what is told, at its right corner. */
export function Close({ name, onPress }: { name: string; onPress(): void }) {
  return (
    <button type="button" className="b-close" aria-label={name} onClick={onPress}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6.500 6.500l11 11M17.500 6.500l-11 11" />
      </svg>
    </button>
  );
}

/** Opens the map. The same drawing everywhere, in the world and in every game. */
export function MapButton({ onPress }: { onPress(): void }) {
  return (
    <button type="button" className="b-button b-map" data-look="quiet" aria-label="מפה" onClick={onPress}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 6.500l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500zM9 4v13.500M15 6.500V20" />
      </svg>
    </button>
  );
}

/** The frame around every game and screen: the way out is always in the same place. */
export function Frame({
  title,
  onBack,
  onMap,
  full,
  aside,
  children,
}: {
  title: string;
  onBack?: () => void;
  /** Opens the map. Then its button stands in the place of the way back: from the map one gets anywhere, also back. */
  onMap?: () => void;
  /** The content fills the whole screen, and the way out lies over it. For games that take place in the world. */
  full?: boolean;
  /** Stands at the other end of the header, such as the button for the sound. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="b-frame" data-full={full || undefined}>
      <header className={full ? "b-over" : undefined}>
        {onMap && <MapButton onPress={onMap} />}
        {onBack && !onMap && (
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

/**
 * What is said at the end of a round. A few words stand over the world where the question stood, with nothing behind them
 * but a soft shade, so that whoever plays is still seen. With more to read, such as the answers of a test, all of it lies
 * on a board of glass that is scrolled.
 */
export function Message({
  name,
  title,
  text,
  actions,
  children,
}: {
  /** For a screen reader. */
  name: string;
  title: string;
  text: string;
  /** Where one goes from here. */
  actions: ReactNode;
  children?: ReactNode;
}) {
  const long = Children.toArray(children).length > 0;
  return (
    <section
      className={long ? "b-message b-veil" : "b-message"}
      data-long={long || undefined}
      aria-label={name}
    >
      <div className={long ? "b-panel" : "b-panel b-over"}>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="b-row">{actions}</div>
        {children}
      </div>
    </section>
  );
}
/** A list on a board, such as the answers of a test, each on a card of its own. */
export function Cards({ ordered, children }: { ordered?: boolean; children: ReactNode }) {
  return ordered ? <ol className="b-list">{children}</ol> : <ul className="b-list">{children}</ul>;
}
export function Card({ right, children }: { right?: boolean; children: ReactNode }) {
  return (
    <li className="b-card" data-right={right}>
      {children}
    </li>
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

/** How far a thumb goes until the stick is all the way, and how far the knob follows it, in pixels. */
const REACH = 50;
const TRAVEL = 36;
/**
 * The one stick of every game where someone runs: under the left thumb, always in the same place. x goes right and y
 * goes forward, from -1 to 1. It shows only on a touch screen, so the keyboard has to do the same.
 */
export function Stick({ onMove }: { onMove(x: number, y: number): void }) {
  const knob = useRef<HTMLSpanElement>(null);
  // Taken away under a thumb, such as when an amount is set in its place, it is let go.
  const last = useRef(onMove);
  last.current = onMove;
  useEffect(() => () => last.current(0, 0), []);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - box.left - box.width / 2) / REACH;
    let y = (e.clientY - box.top - box.height / 2) / REACH;
    const far = Math.max(1, Math.hypot(x, y));
    x /= far;
    y /= far;
    if (knob.current) knob.current.style.transform = `translate(${x * TRAVEL}px, ${y * TRAVEL}px)`;
    onMove(x, -y);
  };
  const stop = () => {
    if (knob.current) knob.current.style.transform = "";
    onMove(0, 0);
  };
  return (
    <div
      className="b-stick b-over"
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

/** Something else that the action can be. */
export interface Other<T extends string = string> {
  id: T;
  name: string;
  /** The drawing: an svg that uses currentColor. */
  drawing: ReactNode;
}
/** Where the others stand round the action, in degrees from the right and down, and how far. */
const FAN = { step: 41, upright: 233, sideways: 224.5, far: 80 };
/** So many find room round the button on the smallest phone, and nothing on the ground is under them. */
export const OTHERS = 4;
/**
 * A small button beside the action opens an arc of what else the action can be. A pick changes the action and closes the
 * arc, and so does a touch anywhere else, which does whatever it does there. The action itself never waits for it.
 */
function Others<T extends string>({
  name,
  others,
  onPick,
}: {
  /** For a screen reader. */
  name: string;
  others: readonly Other<T>[];
  onPick(id: T): void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    // Whoever is here with the keyboard goes back to where it was opened.
    const inside = box.current?.contains(document.activeElement);
    setOpen(false);
    if (inside) change.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    addEventListener("pointerdown", away, true);
    addEventListener("focusin", away);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("focusin", away);
      removeEventListener("keydown", key);
    };
  }, [open, close]);
  const at = (i: number, middle: number) => {
    const a = ((middle + (i - (others.length - 1) / 2) * FAN.step) * Math.PI) / 180;
    return `${(Math.cos(a) * FAN.far).toFixed(1)}px ${(Math.sin(a) * FAN.far).toFixed(1)}px`;
  };
  return (
    <div className="b-others b-over" ref={box} data-open={open || undefined}>
      <button
        type="button"
        className="b-change"
        ref={change}
        aria-label={name}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M9 21a16 16 0 0 1 28-6M39 27a16 16 0 0 1-28 6M38 6v10H28M10 42V32h10" strokeWidth="3" />
          <path
            d="M24 17l2.200 4.800 4.800 2.200-4.800 2.200L24 31l-2.200-4.800L17 24l4.800-2.200z"
            fill="currentColor"
            strokeWidth="1.500"
          />
        </svg>
      </button>
      {others.map(({ id, name, drawing }, i) => (
        <button
          type="button"
          key={id}
          aria-label={name}
          style={{ "--up": at(i, FAN.upright), "--side": at(i, FAN.sideways) } as CSSProperties}
          onClick={() => {
            onPick(id);
            close();
          }}
        >
          {drawing}
        </button>
      ))}
    </div>
  );
}

/**
 * The one button of every game where someone does something: under the right thumb, across from the stick. It shows a
 * drawing of the action and no words. While it isn't `ready` it can still be pressed, so the game can say what is missing.
 * Where the action can also be something else, such as another energy, `change` opens the others round it.
 */
export function Action<T extends string>({
  name,
  ready,
  calls,
  onPress,
  change,
  children,
}: {
  /** For a screen reader. */
  name: string;
  ready: boolean;
  /** This is the one thing to press now, so it breathes. */
  calls?: boolean;
  onPress(): void;
  change?: { name: string; others: readonly Other<T>[]; onPick(id: T): void };
  /** The drawing: an svg that uses currentColor. */
  children: ReactNode;
}) {
  return (
    <>
      <button
        type="button"
        className="b-action b-over"
        aria-label={name}
        aria-disabled={!ready}
        data-next={calls || undefined}
        onClick={onPress}
      >
        {children}
      </button>
      {!!change?.others.length && <Others {...change} />}
    </>
  );
}

/** How long a press on nearer or further is held until it goes on, and then how long between two, in milliseconds. */
const HELD = 380;
const AGAIN = 170;
/**
 * Nearer and further, for one hand: two small buttons over the action, under the right thumb. Two fingers on the thing
 * itself do the same, and so does the wheel of a mouse. `end`: it can't go any nearer, or any further.
 */
export function Zoom({ end, onZoom }: { end?: "near" | "far"; onZoom(way: 1 | -1): void }) {
  const zoom = useRef(onZoom);
  zoom.current = onZoom;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = useCallback(() => clearTimeout(timer.current), []);
  useEffect(() => stop, [stop]);
  const hold = (way: 1 | -1, wait = HELD) => {
    zoom.current(way);
    stop();
    timer.current = setTimeout(() => hold(way, AGAIN), wait);
  };
  return (
    <div className="b-zoom b-over">
      {([1, -1] as const).map((way) => (
        <button
          key={way}
          type="button"
          aria-label={way > 0 ? "להתקרב" : "להתרחק"}
          aria-disabled={end === (way > 0 ? "near" : "far")}
          onPointerDown={(e) => e.button || hold(way)}
          onPointerUp={stop}
          onPointerCancel={stop}
          onPointerLeave={stop}
          // A finger did it already. This is the keyboard, and whoever hears the screen.
          onClick={(e) => e.detail || zoom.current(way)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={way > 0 ? "M12 5.500v13M5.500 12h13" : "M5.500 12h13"} />
          </svg>
        </button>
      ))}
    </div>
  );
}

const never = () => () => {};
const nothing = () => undefined;
/**
 * The one settings button of a game. Whatever isn't part of playing is inside the `Menu` that it opens, such as the sound,
 * the look of the world and the way to play, so that nothing else takes room on the screen.
 */
export function SettingsButton({ open, onPress }: { open: boolean; onPress(): void }) {
  const page = useContext(MenuPageContext);
  const glad = useSyncExternalStore(page?.glad?.on ?? never, page?.glad?.now ?? nothing);
  const [seen, setSeen] = useState(glad);
  return (
    <button
      type="button"
      className="b-button b-settings"
      data-glad={(!open && !!glad && glad !== seen) || undefined}
      data-look="quiet"
      aria-label="הגדרות"
      aria-expanded={open}
      onClick={() => {
        if (!open) page?.before?.();
        setSeen(glad);
        onPress();
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10.300 2.500h3.400l.6 2.700 1.900 1.100 2.600-.9 1.700 3-2 1.900v2.200l2 1.900-1.700 3-2.600-.9-1.900 1.100-.6 2.700h-3.400l-.6-2.700-1.900-1.100-2.600.9-1.700-3 2-1.900v-2.200l-2-1.900 1.700-3 2.600.9 1.900-1.100z" />
        <circle cx="12" cy="11.400" r="3.100" />
      </svg>
    </button>
  );
}
/**
 * Points to a place of the world that isn't in the picture now, at the edge of the screen on its side. A press brings the
 * player there.
 */
export function Signpost({
  side,
  title,
  calls,
  onPress,
  children,
}: {
  side: "left" | "right";
  title: string;
  /** It asks for a look now, and breathes as whatever comes next does. */
  calls?: boolean;
  onPress(): void;
  /** The drawing of the place: an svg that uses currentColor. */
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="b-signpost b-over"
      data-side={side}
      data-next={calls || undefined}
      aria-label={title}
      onClick={onPress}
    >
      <svg className="b-signpost-way" viewBox="0 0 12 24" aria-hidden="true">
        <path d="M9 5 3 12l6 7" />
      </svg>
      {children}
    </button>
  );
}
/** The light that one walks into on the way to another place. It covers everything until the next one is there. */
export function Wash({ onBegin, onDone }: { onBegin?(): void; onDone(): void }) {
  const done = useRef(onDone);
  done.current = onDone;
  const begin = useRef(onBegin);
  useEffect(() => {
    begin.current?.();
    const id = setTimeout(() => done.current(), 430);
    return () => clearTimeout(id);
  }, []);
  return <div className="b-wash" aria-hidden="true" />;
}

const TOLD = 5000;
/**
 * An explanation over a game, for whoever asked for them in the settings. It stands where nothing of the game is: between
 * the two thumbs, and in a wide window above the action. After a few seconds, or with its X, it shrinks into a small sign
 * that brings it back. Every explanation comes by itself once, and waits in the sign from then on. While the keyboard is in
 * it, it stays.
 */
export function Tip({ text }: { text: string | null }) {
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);
  const told = useRef(new Set<string>());
  useEffect(() => setOpen(!!text && !told.current.has(text)), [text]);
  useEffect(() => {
    if (!open || !text || held) return;
    const id = setTimeout(() => {
      told.current.add(text);
      setOpen(false);
    }, TOLD);
    return () => clearTimeout(id);
  }, [open, text, held]);
  if (!text) return null;
  return (
    <div className="b-tip b-over" data-open={open || undefined}>
      <div className="b-tip-say">
        <p role="status">{text}</p>
        <button
          type="button"
          aria-label="לסגור את ההסבר"
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          onClick={() => {
            told.current.add(text);
            setHeld(false);
            setOpen(false);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <button
        type="button"
        className="b-tip-sign"
        aria-label="הסבר"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 11v6M12 7v.01" />
        </svg>
      </button>
    </div>
  );
}

/** Something that is already gone takes its own steps back, and nobody else is meant by it. */
let goingBack = false;
/** Whose step it is in the history: several of these may be open one over the other. */
let last = 0;
/**
 * While something is open over the game, going back closes it: with the Back button of the phone, the swipe or the
 * browser. Only when nothing is open does it leave. `steps` says how many things are open one over the other, and each
 * has a place of its own in the history, so that one is closed at a time.
 * `covered`: something else lies over it, such as the map, and going back closes that first.
 */
export function useBack(steps: number, close: () => void, covered = false) {
  const [me] = useState(() => ++last);
  const under = useRef(covered);
  under.current = covered;
  const now = useRef(close);
  now.current = close;
  const want = useRef(steps);
  want.current = steps;
  const kept = useRef(0);
  /** Going back in the history by ourselves also tells that one went back. */
  const ours = useRef(0);
  /** A step is there at once: on a slow phone the button is pressed before anything that waits for a moment. */
  const add = useCallback(() => {
    // While the history still moves, a new step would be lost. It is added when that is done.
    if (ours.current) return;
    while (kept.current < want.current) history.pushState({ open: true, who: me, at: ++kept.current }, "");
  }, [me]);
  const take = useCallback(() => {
    const over = kept.current - want.current;
    // Whoever closed it may be on the way to another screen, and then there is nothing to take back.
    if (over <= 0 || ours.current || !history.state?.open) return;
    kept.current -= over;
    ours.current++;
    history.go(-over);
  }, []);
  useLayoutEffect(add);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when something was opened or closed.
  useEffect(() => {
    const id = setTimeout(take);
    return () => clearTimeout(id);
  }, [steps, take]);
  useEffect(() => {
    const back = () => {
      const state = history.state?.open ? history.state : undefined;
      // What lies over this has its own steps, and closes first.
      if (under.current && state && state.who !== me) return;
      // Where the history is now, and not where it should be: when the button is pressed while we go back by ourselves,
      // the browser may make one move of both, and tells about it once.
      const at: number = state?.who === me ? state.at : 0;
      // Something else was closed: what lies over this, or what just went away and took its own steps back.
      if ((under.current || goingBack) && at >= kept.current) return;
      const mine = ours.current > 0;
      if (mine) ours.current--;
      else if (!kept.current) return;
      // Further back than we went by ourselves. Whatever opened meanwhile only waits for its step.
      const pressed = !mine || at < kept.current;
      kept.current = at;
      if (pressed) return now.current();
      add();
      take();
    };
    addEventListener("popstate", back);
    return () => {
      removeEventListener("popstate", back);
      // Not when another screen has already opened after it.
      if (kept.current && history.state?.open) {
        goingBack = true;
        // It is added last, so it is heard after everybody else.
        addEventListener("popstate", () => (goingBack = false), { once: true });
        history.go(-kept.current);
      }
      kept.current = 0;
    };
  }, [add, take, me]);
}

/** The name of the app as it is drawn in the logo. The file it comes from belongs to the brand, so it isn't changed here. */
export const Word = () => (
  <svg className="b-word" viewBox="-20 -252 4318 1046" role="img" aria-label="Byebored">
    <path d="M0 -232L92 -232L92 370L489 226L250 100L250 266L158 266L158 -52L724 241L0 503ZM322 162L372 212L322 262L272 212ZM764 0L856 0L856 322L994 398L1132 322L1132 0L1224 0L1224 616L906 774L865 692L1132 559L1132 427L994 504L764 377ZM1530 -4L1760 123L1760 289L1392 289L1392 322L1530 398L1626 345L1670 426L1530 504L1300 377L1300 123ZM1530 102L1392 178L1392 203L1668 203L1668 178ZM1894 -232L1986 -232L1986 72L2124 -4L2354 123L2354 377L2124 504L1894 377ZM2124 102L1986 178L1986 322L2124 398L2262 322L2262 178ZM2660 -4L2890 123L2890 377L2660 504L2430 377L2430 123ZM2660 102L2522 178L2522 322L2660 398L2798 322L2798 178ZM2966 500L2966 0L3058 0L3058 41L3138 0L3308 0L3308 10L3058 145L3058 500ZM3524 -4L3754 123L3754 289L3386 289L3386 322L3524 398L3620 345L3664 426L3524 504L3294 377L3294 123ZM3524 102L3386 178L3386 203L3662 203L3662 178ZM4278 377L4048 504L3818 377L3818 123L4048 -4L4186 72L4186 -232L4278 -232ZM4048 102L3910 178L3910 322L4048 398L4186 322L4186 178Z" />
  </svg>
);
/** The moment before a world is there. It fills the screen, and `share` of it is ready. */
export function Loading({ share, children }: { share?: number; children?: ReactNode }) {
  return (
    <div className="b-loading" role="status">
      <Word />
      <p>המקום שלך ללמוד בכיף</p>
      <progress aria-label="העולם נטען" value={share} max={1} />
      {children && <p className="b-note">{children}</p>}
    </div>
  );
}
