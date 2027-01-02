import { Action, Close, Go, Next, Steps } from "@brainy/ui";
import { type PointerEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { gaps, keyTime, meant, type Point, type Lay as Session, slowly, stageAt } from "../../logic";
import { Drawn, lines, marks } from "../signs";
import { type LiveMouth, pointsOf, Soft } from "./soft";
import { Track } from "./Track";
import "./lay.css";

/** The parts of a tongue, for whoever can't point at it: from which point on. */
const parts = [
  ["קצה הלשון", 0],
  ["אמצע הלשון", 3],
  ["החלק האחורי של הלשון", 6],
] as const;
/** How far from a line a finger still means it, in the units of the glass. */
const REACH = 26;
/** And how far from the lips, or from the throat. */
const NEAR = { lips: 20, throat: 24 } as const;
/** From how much on one sees that the throat hums. */
const HUMS = 0.3;
/** What is told of a place that isn't the one. It never says which one is. */
const misses = {
  little: ["כאן היא זזה רק קצת", "איפה הקווים הכי רחוקים?"],
  less: ["כאן זה כמעט אותו דבר", "מחליפים בין המילים, ומחפשים מה משתנה."],
  same: ["הלשון עומדת באותו מקום", "אז מה כן משתנה? מחליפים בין המילים."],
} as const;

/** One mouth and a few words: touch them, listen, and lay the tongue of one over the other. */
export default function Lay({
  session,
  mouth,
  frames,
  onClose,
}: {
  session: Session;
  mouth: LiveMouth;
  /** Whoever wants to hear of every picture. */
  frames: Set<() => void>;
  onClose(): void;
}) {
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const { step, set, word, over, heard, hint, missed } = state;
  const [soft] = useState(() => new Soft());
  const [speed, setSpeed] = useState<"slow" | "real">("real");
  const [stage, setStage] = useState(0);
  const [goes, setGoes] = useState(false);
  /** The two lie on each other now, and where they are farthest apart. */
  const [held, setHeld] = useState(false);
  /** The place that was touched, and whether it moved there. */
  const [touched, setTouched] = useState<Point | null>(null);
  const bead = useRef<HTMLDivElement>(null);
  const own = useRef<SVGPathElement>(null);
  const other = useRef<SVGPathElement>(null);
  const wide = useRef<SVGGElement>(null);
  const hums = useRef<SVGGElement>(null);
  /** What comes when the word is over: the same once more, slowly. */
  const then = useRef<"slow" | null>(null);
  const now = useRef({ over, held, step });
  now.current = { over, held, step };
  const { speech } = mouth;

  /** Says the word that is in the mouth, from its beginning. */
  const play = useCallback(
    (how: "slow" | "real", after: "slow" | null = null) => {
      soft.over();
      then.current = after;
      setHeld(false);
      setTouched(null);
      void speech.play(how, 0);
    },
    [soft, speech],
  );

  // The mouth is lent to this page, and goes back to the hall with it.
  useEffect(() => {
    mouth.say(soft.of(session.state.word));
    mouth.near(true);
    speech.look(0);
    return () => {
      speech.stop();
      speech.look(null);
      mouth.near(false);
    };
  }, [mouth, session, soft, speech]);

  // The next set is worked out while one is still in this one.
  const { sets } = session;
  useEffect(() => {
    mouth.ready(session.words);
    const next = sets[state.at + 1];
    if (next) mouth.ready(session.wordsOf(next));
  }, [mouth, session, sets, state.at]);

  useEffect(() => {
    const frame = () => {
      const { share, goes, s } = speech.slow;
      const { word, over } = session.state;
      bead.current?.style.setProperty("--at", `${(share * 100).toFixed(2)}%`);
      setGoes(!!goes);
      setStage(speech.now?.stage ?? stageAt(word, s));
      if (!goes && then.current) {
        const how = then.current;
        then.current = null;
        soft.over();
        void speech.play(how, 0);
      }
      const key = slowly(word, keyTime(word));
      if (over && goes === "slow" && s >= key) {
        // Here the two words differ, so the mouth stays.
        soft.over();
        speech.drag(key / soft.of(word).long);
        setHeld(true);
      }
      own.current?.setAttribute("d", mouth.tongue());
      const [hx, hy] = mouth.throat;
      hums.current?.setAttribute("transform", `translate(${hx.toFixed(1)} ${hy.toFixed(1)})`);
      hums.current?.toggleAttribute("data-on", (speech.now?.hum ?? 0) > HUMS);
      if (!over || !now.current.held || !other.current) return;
      const line = mouth.tongue(soft.of(over));
      other.current.setAttribute("d", line);
      const [one, two] = [pointsOf(mouth.tongue()), pointsOf(line)];
      const { where } = session.state.lay;
      const [x, y] = where.includes("tongue")
        ? (one[gaps(one, two).widest] ?? [0, 0])
        : where.includes("lips")
          ? (mouth.lips[1] ?? [0, 0])
          : mouth.throat;
      wide.current?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    };
    frames.add(frame);
    return () => void frames.delete(frame);
  }, [frames, mouth, session, soft, speech]);

  const touch = (id: string) => {
    const first = !heard.includes(id);
    soft.over();
    session.touch(id);
    const now = session.state;
    mouth.say(soft.of(now.word));
    // The first time one hears it, and then sees it slowly. With two tongues it goes to where they differ.
    if (now.over) play("slow");
    else play(first ? "real" : speed, first ? "slow" : null);
  };
  const lay = () => {
    soft.over();
    session.lay();
    mouth.say(soft.of(session.state.word));
    play("slow");
  };
  const on = () => {
    soft.over();
    session.go();
    setHeld(false);
    setTouched(null);
    mouth.say(soft.of(session.state.word));
    speech.look(0);
  };
  const find = (i: number) => {
    if (!over) return;
    const [one, two] = [pointsOf(mouth.tongue()), pointsOf(mouth.tongue(soft.of(over)))];
    const g = gaps(one, two);
    setTouched(one[i] ?? null);
    session.found(i, g);
  };
  const feel = (place: "lips" | "throat") => {
    setTouched(place === "lips" ? (mouth.lips[0] ?? null) : mouth.throat);
    session.feel(place);
  };
  const point = (e: PointerEvent<HTMLButtonElement>) => {
    if (!over || !held) return;
    const box = e.currentTarget.getBoundingClientRect();
    const size = 130.4 / box.width;
    const p = [
      (e.clientX - box.left - box.width / 2) * size,
      (e.clientY - box.top - box.height / 2) * size,
    ] as const;
    const [one, two] = [pointsOf(mouth.tongue()), pointsOf(mouth.tongue(soft.of(over)))];
    const i = meant(p, one, two);
    const [x, y] = one[i] ?? [99, 99];
    const [x1, y1] = two[i] ?? [99, 99];
    const to = ([a, b]: Point) => Math.hypot(p[0] - a, p[1] - b);
    const tongue = Math.min(to([x, y]), to([x1, y1]));
    const lips = Math.min(...mouth.lips.map(to));
    const throat = to(mouth.throat);
    // What is nearest to the finger is meant. The root of the tongue comes down close to the throat.
    if (lips < NEAR.lips && lips < tongue) feel("lips");
    else if (throat < NEAR.throat && throat < tongue) feel("throat");
    else if (tongue < REACH) find(i);
  };
  // Two that lie exactly on each other have no place to look for, so it is told.
  useEffect(() => {
    if (held && step === "where" && state.lay.same) session.go();
  }, [held, step, state.lay, session]);

  // Whoever asks for help where it moved sees it once more, slowly. The place is found alone.
  useEffect(() => {
    if (hint && step === "where") play("slow");
  }, [hint, step, play]);

  const next = session.next;
  const tone = (id: string) => set.tones[set.words.indexOf(id)] ?? 0;
  const moves = goes || !held;
  const [title, more] = {
    hear: [next ? "נוגעים במילה ושומעים" : "", goes ? word.stages[stage]?.say : `עכשיו ${next}`],
    lay: ["שתי מילים, שתי לשונות", goes ? word.stages[stage]?.say : "מניחים לשון אחת על השנייה."],
    where: missed
      ? misses[missed]
      : [
          "איפה ההבדל?",
          hint
            ? "שוב, לאט: מסתכלים על הלשון, על השפתיים ועל הגרון."
            : moves
              ? word.stages[stage]?.say
              : `נוגעים ב-${over?.id} כדי להחליף, ואז במקום שמשתנה.`,
        ],
    told: [
      session.what ? "זה ההבדל" : `‎${word.id}, ${over?.id ?? ""}`,
      session.what ?? word.stages[stage]?.say,
    ],
    end: ["הנחתם לשון על לשון", "ועכשיו אתם רואים מה הפה עושה בכל מילה."],
  }[step];
  const shows = held && !!over;
  const at = session.sets.slice(0, state.at).reduce((n, s) => n + s.lays.length, set.lays.indexOf(state.lay));
  const all = session.sets.reduce((n, s) => n + s.lays.length, 0);

  return (
    <section className="lm-slow lm-lay b-over" aria-label="מה זז בפה?" data-step={step}>
      {createPortal(
        <div className="lm-laid" data-on={shows || undefined}>
          <svg viewBox="-65.2 -65.2 130.4 130.4" aria-hidden="true">
            <path ref={other} data-tone={over ? tone(over.id) : undefined} />
            <path ref={own} data-tone={tone(word.id)} data-own="" />
            <g ref={wide} className="lm-wide" data-on={(shows && step === "told") || undefined}>
              <circle r="9" />
              <circle r="9" />
            </g>
            <g ref={hums} className="lm-hum" data-tone={tone(word.id)}>
              <g transform="scale(0.55) translate(-20 -20)">
                <path d={marks.throat} />
              </g>
            </g>
            {touched && missed && <circle className="lm-here" cx={touched[0]} cy={touched[1]} r="5" />}
          </svg>
          <button
            type="button"
            aria-label={step === "where" && shows ? "לגעת במקום שבו יש הבדל" : `לשמוע את ${word.id}`}
            data-calls={(step === "where" && shows) || undefined}
            onPointerUp={(e) => (step === "where" && shows ? point(e) : undefined)}
            onClick={() => !(step === "where" && shows) && touch(word.id)}
          />
        </div>,
        mouth.glass,
      )}
      <div className="lm-shade" />
      <Close name="לחזור לאולם" onPress={onClose} />
      <div className="lm-at">
        <Steps step={at} of={all} />
      </div>
      {step !== "end" && (
        <fieldset className="lm-words" aria-label="איזו מילה" dir="ltr">
          {set.words.map((id) => (
            <button
              key={id}
              type="button"
              lang="en"
              data-tone={tone(id)}
              data-next={(next === id && !goes) || undefined}
              data-hint={(hint && next === id) || undefined}
              data-over={over?.id === id || undefined}
              aria-pressed={word.id === id && (heard.includes(id) || goes)}
              onClick={() => touch(id)}
            >
              <Hot word={id} on={session.words.find((w) => w.id === id)?.hot} />
            </button>
          ))}
        </fieldset>
      )}
      <div className="lm-ask" aria-live="polite">
        <h2>{title}</h2>
        <p>{more}</p>
      </div>
      {step !== "end" && (
        <>
          <Track
            word={word}
            stage={stage}
            bead={bead}
            onDrag={(share) => {
              then.current = null;
              setHeld(false);
              speech.drag(share);
            }}
          />
          <div className="lm-ways">
            <fieldset aria-label="מהירות">
              {(["slow", "real"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={speed === s}
                  onClick={() => {
                    setSpeed(s);
                    play(s);
                  }}
                >
                  <Drawn d={s === "slow" ? lines.snail : lines.hear} />
                  {s === "slow" ? "לאט" : "רגיל"}
                </button>
              ))}
            </fieldset>
          </div>
        </>
      )}
      {step === "where" && shows && (
        <div className="lm-parts">
          {parts.map(([name, from]) => (
            <button
              key={from}
              type="button"
              onClick={() => {
                if (!over) return;
                const [one, two] = [pointsOf(mouth.tongue()), pointsOf(mouth.tongue(soft.of(over)))];
                const near = gaps(one, two).at.slice(from, from + 3);
                find(from + near.indexOf(Math.max(...near)));
              }}
            >
              {name}
            </button>
          ))}
          <button type="button" onClick={() => feel("lips")}>
            השפתיים
          </button>
          <button type="button" onClick={() => feel("throat")}>
            הגרון
          </button>
        </div>
      )}
      {step === "told" || step === "end" ? (
        <Next>
          <Go
            to={step === "end" ? "again" : "next"}
            name={step === "end" ? "עוד מילים" : "הלאה"}
            data-next
            onClick={on}
          />
          {step === "end" && <Go to="back" name="לחזור לאולם" look="quiet" onClick={onClose} />}
        </Next>
      ) : step === "lay" ? (
        <Action name="להניח לשון על לשון" ready calls={!goes} onPress={lay}>
          <Drawn d={lines.laid} />
        </Action>
      ) : (
        <Action
          name={goes ? "לעצור" : "לראות ולשמוע"}
          ready
          onPress={() => {
            then.current = null;
            if (goes) speech.stop();
            else if (over) play("slow");
            else if (heard.includes(word.id)) play(speed);
            else touch(word.id);
          }}
        >
          <Drawn d={goes ? lines.stop : lines.play} />
        </Action>
      )}
    </section>
  );
}
/** A word with the letters of its sound apart. */
function Hot({
  word,
  on: [from, many] = [0, 0],
}: {
  word: string;
  on?: readonly [from: number, many: number];
}) {
  return (
    <>
      {word.slice(0, from)}
      <b>{word.slice(from, from + many)}</b>
      {word.slice(from + many)}
    </>
  );
}
