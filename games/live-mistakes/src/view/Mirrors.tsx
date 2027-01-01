import { Loading } from "@brainy/ui";
import { GLASS, hall as ground, Hall, HIGH, ROUND, type Side, WIDE } from "@brainy/world/mirrors";
import type { Sound } from "@brainy/world/street";
import { carried, pass, take } from "@brainy/world/town/onward";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { keyStage, type Pair, type State } from "../logic";
import { Drawn, lines, marks, Thing } from "./signs";
import { Written } from "./words";

const sides = [0, 1] as const;
const names = ["השמאלית", "הימנית"] as const;
/** A wave of sound, twice, from one edge of a mirror to the other: nobody sees the mouth while one only listens. */
const waves = [
  "M8 65.200c8 0 9-12 16-12s8 26 16 26 9-44 17-44 9 58 17 58 9-44 17-44 8 26 15 26 8-10 16-10",
  "M8 65.200c9 0 9 10 17 10s8-22 16-22 9 32 16 32 9-40 17-40 9 34 17 34 8-20 16-20 8 6 15 6",
];

interface Told {
  onReady(hall: Hall | null): void;
  onSpot(side: Side | null): void;
  /** After every picture. */
  onFrame(hall: Hall): void;
  /** This device can't show it. */
  onOff(): void;
  /** A mirror was touched. */
  onHear(side: Side): void;
  /** The glass of the left mirror, for whoever shows something of its own on it. */
  onGlass(glass: HTMLElement | null): void;
}
/** The hall with the two mirrors, and what is written in it. */
export function Mirrors({
  character,
  calm,
  sound,
  state,
  near,
  bare,
  onWay,
  children,
  ...told
}: Told & {
  character?: string;
  calm: boolean;
  sound: Sound;
  state: State;
  /** The mirror that fills the screen. */
  near: Side | null;
  /** Somebody else shows what lies on that one. */
  bare?: boolean;
  /** The way to the tongues that lie on each other, when it is open. */
  onWay?: () => void;
  children?: ReactNode;
}) {
  const whole = useRef<HTMLDivElement>(null);
  const people = useRef<HTMLCanvasElement>(null);
  const glass = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)] as const;
  const over = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)] as const;
  const wish = useRef<HTMLDivElement>(null);
  const hall = useRef<Hall | null>(null);
  const [share, setShare] = useState(0);
  /** The picture of the street before covers this place, until it is ready. */
  const [covered] = useState(() => carried());
  const now = useRef({ ...told, state, near, bare });
  now.current = { ...told, state, near, bare };
  const first = useRef({ character, calm, sound });
  const nodes = useRef({ glass, over });

  const pane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    now.current.onGlass(pane.current);
    return () => now.current.onGlass(null);
  }, []);
  useEffect(() => {
    let gone = false;
    let mine: Hall | undefined;
    const off = (why: unknown) => {
      if (gone) return;
      console.warn("The hall can't be shown:", why);
      now.current.onReady(null);
      now.current.onOff();
      pass();
    };
    const [left, right] = nodes.current.glass.map((g) => g.current) as [HTMLCanvasElement, HTMLCanvasElement];
    take(whole.current?.parentElement ?? null);
    const frame = () => {
      if (!mine || gone) return;
      overlay(mine, now.current.state, now.current.bare ? "none" : now.current.near, nodes.current.over);
      const [x, y] = mine.wish;
      if (wish.current) wish.current.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      now.current.onFrame(mine);
    };
    try {
      mine = new Hall(
        {
          whole: whole.current as HTMLElement,
          people: people.current as HTMLCanvasElement,
          glass: [left, right],
        },
        {
          ...first.current,
          onSpot: (side) => now.current.onSpot(side),
          onFrame: frame,
          onShare: setShare,
          onLost: () => off("the graphics were taken away"),
        },
      );
      hall.current = mine;
      const made = mine;
      made.load().then(() => {
        if (gone) return;
        now.current.onReady(made);
        pass();
      }, off);
    } catch (e) {
      queueMicrotask(() => off(e));
    }
    return () => {
      gone = true;
      hall.current = null;
      mine?.dispose();
      now.current.onReady(null);
    };
  }, []);
  const plays = useRef(character);
  useEffect(() => {
    if (plays.current === character) return;
    plays.current = character;
    void hall.current?.wear(character);
  }, [character]);

  const { step, pair, sides: says, chosen, missed, heard, hint } = state;
  const right = says[0] === "want" ? 0 : 1;
  const compares = step === "see" || (step === "yes" && missed);
  const wishes =
    step === "told"
      ? heard && pair[heard].id
      : ["ask", "says", "oops"].includes(step) || (step === "yes" && !compares)
        ? pair.want.id
        : null;
  return (
    <div className="lm-hall" data-step={step} data-near={near ?? undefined}>
      <div className="lm-whole" ref={whole} style={{ width: WIDE, height: HIGH }}>
        <img className="lm-ground" src={ground} alt="" draggable={false} />
        {sides.map((i) => {
          const word = pair[says[i]];
          return (
            <div
              key={i}
              className="lm-glass"
              ref={i ? undefined : pane}
              data-hint={(hint && step !== "ear" && i === right) || undefined}
              style={{
                left: GLASS[i][0] - ROUND,
                top: GLASS[i][1] - ROUND,
                width: 2 * ROUND,
                height: 2 * ROUND,
              }}
            >
              <canvas ref={glass[i]} />
              <div className="lm-over" ref={over[i]} data-which={says[i]} aria-hidden="true">
                <svg
                  className="lm-line"
                  aria-hidden="true"
                  viewBox={`${-ROUND} ${-ROUND} ${2 * ROUND} ${2 * ROUND}`}
                >
                  <path data-own="" />
                  <path />
                </svg>
                <Marks word={word} key={word.id} />
              </div>
              <svg className="lm-waves" viewBox={`0 0 ${2 * ROUND} ${2 * ROUND}`} aria-hidden="true">
                <circle cx={ROUND} cy={ROUND} r={ROUND} />
                {waves.map((d) => (
                  <path key={d} d={d} />
                ))}
              </svg>
              <button
                type="button"
                className="lm-hear"
                aria-label={`לשמוע את המראה ${names[i]}`}
                onClick={() => now.current.onHear(i)}
              >
                <Drawn d={lines.hear} />
              </button>
            </div>
          );
        })}
        {sides.map((i) => (
          <button
            key={i}
            type="button"
            className="lm-tap"
            data-side={i}
            aria-label={`ללכת לעיגול שלפני המראה ${names[i]}`}
            onClick={() => hall.current?.go(i)}
          />
        ))}
        <canvas className="lm-people" ref={people} />
        {sides.map((i) => {
          const which = says[i];
          // By ear one chooses between what the two words are, and not between two mouths.
          const other = i ? "got" : "want";
          return (
            <div key={i} className="lm-told" data-side={i}>
              {compares && (
                <p data-off={(step === "see" && i === chosen) || undefined}>
                  <Written pair={pair} which={which} />
                  <small>{pair[which].mouth}</small>
                </p>
              )}
              {step === "ear" && (
                <p className="lm-means">
                  <Thing word={pair[other].id} />
                  <small>{pair[other].means}</small>
                </p>
              )}
            </div>
          );
        })}
        {onWay && (
          <button type="button" className="lm-way" onClick={onWay}>
            <Drawn d={lines.laid} />
            מה זז בפה?
          </button>
        )}
        <div
          className="lm-wish"
          ref={wish}
          data-on={!!wishes || step === "end" || undefined}
          data-lit={step === "yes" || step === "end" || undefined}
          aria-hidden="true"
        >
          {(wishes || step === "end") && <Thing word={wishes ?? "think"} />}
        </div>
      </div>
      {children}
      {!covered && share < 1 && <Loading share={share}>שתי מראות, ומילה בכל אחת</Loading>}
    </div>
  );
}

/** What shines on a mouth: where something touches or comes near, and what else is different in the other word. */
function Marks({ word }: { word: Pair["want"] }) {
  return (
    <>
      <b data-mark="meets">
        <i />
        <i />
        <Drawn className="" d={marks.near ?? ""} box={40} />
      </b>
      {word.spots.map((s) => (
        <b key={s} data-mark={s}>
          {marks[s] && <Drawn className="" d={marks[s]} box={40} />}
        </b>
      ))}
    </>
  );
}
/** Puts the marks where the mouth is now. It happens in every picture, so React doesn't hear of it. */
function overlay(
  hall: Hall,
  state: State,
  near: Side | "none" | null,
  over: readonly { current: HTMLDivElement | null }[],
) {
  const { step, pair, sides: says } = state;
  for (const i of sides) {
    const box = over[i]?.current;
    const now = hall.speech[i].now;
    if (!box) continue;
    const word = pair[says[i]];
    const on = near !== null ? near === i : step === "see" || (step === "yes" && says[i] === "want");
    box.toggleAttribute("data-on", on && !!now);
    if (!on || !now) continue;
    const key = now.stage === keyStage(word) && now.still;
    for (const mark of box.querySelectorAll<HTMLElement>("[data-mark]")) {
      const name = mark.dataset.mark as "meets" | (typeof word.spots)[number];
      const [x, y] = name === "meets" ? hall.meets(i) : hall.spotOf(i, name);
      mark.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      mark.dataset.is = name === "meets" ? (now.still && now.meets) || "" : key ? "on" : "";
    }
    const [own, other] = box.querySelectorAll("path") as unknown as [SVGPathElement, SVGPathElement];
    const shows = near === i;
    own.toggleAttribute("data-on", shows);
    const beside = shows && pair.apart && step !== "ask" && now.stage === keyStage(word) && now.stage >= 0;
    other.toggleAttribute("data-on", beside);
    if (shows) own.setAttribute("d", hall.tongue(i));
    const said = hall.speech[i ? 0 : 1].word;
    if (beside && said) other.setAttribute("d", hall.tongue(i, said));
  }
}
