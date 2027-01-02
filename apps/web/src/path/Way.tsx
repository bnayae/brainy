import { SettingsButton } from "@brainy/ui";
import { titles, views } from "@brainy/world/town/places";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { today } from "../count/count";
import { Line } from "./line";
import { type Mark, Mountain } from "./Mountain";
import type { Frame } from "./mountain";
import type { Lit } from "./path";
import { dayName, howOf, months, nextStep, subjects, toldOf } from "./steps";
import "./path.css";

/** One unit as large as it is drawn, and smaller while all of the path still fits into the picture. */
const unitFor = (line: Line, w: number, h: number) => {
  const wide = w > h;
  const most = wide ? Math.max(76, h / 7) : 100;
  const long = line.who.x - (line.lanterns[0]?.x ?? 0);
  const up = line.who.z - (line.lanterns[0]?.z ?? 0);
  // On its side there is little room above the months.
  const fits = wide ? (0.34 * h) / Math.max(0.1, up) : most;
  return Math.max(
    most * (wide ? 0.66 : 0.76),
    Math.min(most, fits, ((wide ? 0.42 : 0.63) * w) / Math.max(0.1, long)),
  );
};
/** How the mountain lies in a box: whoever plays is at the right, and the path comes to them from below. */
export const wayFrame =
  (line: Line) =>
  (w: number, h: number): Frame => ({
    w,
    h,
    unit: unitFor(line, w, h),
    end: w > h ? [0.68, 0.46] : [0.8, 0.37],
    foot: w > h ? [0.3, 0.72] : [0.17, 0.68],
  });
const markHigh = (w: number, h: number) => h * (w > h ? 0.875 : 0.79);

/** What was understood, as a mountain: every lantern is one thing, and the next step waits at the top. */
export function Way({
  lit,
  character,
  one,
  onOne,
  onGo,
  onMenu,
  subject: asked,
  onSubject,
}: {
  lit: readonly Lit[];
  character: string;
  /** The lantern that is told about. */
  one?: string;
  onOne(skill: string | null): void;
  onGo(place: string): void;
  onMenu(): void;
  subject?: string;
  onSubject(id: string): void;
}) {
  const all = useMemo(() => toldOf(lit), [lit]);
  const has = subjects.filter(([id]) => all.some((l) => l.subject === id));
  const now = asked ?? all.at(-1)?.subject ?? "math";
  const mine = useMemo(() => all.filter((l) => l.subject === now), [all, now]);
  const line = useMemo(
    () =>
      new Line(
        mine.map((l) => l.day),
        today(),
      ),
    [mine],
  );
  const frame = useMemo(() => wayFrame(line), [line]);
  const marks = useMemo(() => {
    const day = today();
    const at = (d: number) => line.ofDay(d) ?? 0;
    const out: Mark[] = [];
    // Two that are close to each other would be read as one.
    for (const m of months(
      mine.map((l) => l.day),
      day,
    )) {
      const x = at(m.day);
      if (!out.length || x - (out.at(-1) as Mark).x > 0.75) out.push({ x, text: m.text });
    }
    if (out.length) {
      if (line.who.x - (out.at(-1) as Mark).x < 0.6) out.pop();
      out.push({ x: line.who.x, text: "היום", now: true });
    }
    return { all: out.length > 1 ? out : [], high: markHigh };
  }, [line, mine]);
  const next = useMemo(() => nextStep(lit, now), [lit, now]);
  const chosen = one ? mine.findIndex((l) => l.skill === one) : -1;
  const told = mine[chosen];
  const [help, setHelp] = useState(false);
  const ring = useRef<HTMLDivElement>(null);
  const onRing = useCallback((to: [number, number] | null) => {
    const e = ring.current;
    if (!e || !to) return;
    e.style.setProperty("--x", `${to[0]}px`);
    e.style.setProperty("--y", `${to[1]}px`);
    e.dataset.on = "";
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: what was explained is over when something else is looked at
  useEffect(() => setHelp(false), [one, now]);
  const turn = (by: number) => {
    const to = mine[chosen + by];
    if (to) onOne(to.skill);
  };
  return (
    <section className="pw b-over" data-one={told && ""} aria-label="ההתקדמות שלי">
      <Mountain
        line={line}
        character={character}
        frame={frame}
        chosen={chosen}
        marks={marks}
        onRing={onRing}
        onPress={(i) => {
          if (i === null) return told && onOne(null);
          const l = mine[i];
          if (l) onOne(l.skill);
          else if (next && !told) onGo(next.place);
        }}
      />
      <div className="pw-tools">
        <SettingsButton open={false} onPress={onMenu} />
        <button
          type="button"
          className="b-button b-help-sign"
          data-look="quiet"
          aria-label="מה רואים כאן?"
          aria-expanded={help}
          onClick={() => setHelp(!help)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8.700 9.100a3.400 3.400 0 1 1 5.200 2.900c-1.300.8-1.900 1.400-1.900 2.800M12 18.400v.1" />
          </svg>
        </button>
      </div>
      <header>
        <h2>ההתקדמות שלי</h2>
        <p>{all.length ? "כל פנס הוא דבר שכבר הבנתי" : "הפנס הראשון יידלק כשתבינו משהו חדש"}</p>
        {has.length > 1 && !told && (
          <nav aria-label="נושאים">
            {has.map(([id, name]) => (
              <button type="button" key={id} aria-pressed={id === now} onClick={() => onSubject(id)}>
                {name}
              </button>
            ))}
          </nav>
        )}
      </header>
      {help && (
        <div className="pw-help" role="status">
          <p>פנס נדלק כשפותרים לבד, בלי רמז, יותר מפעם אחת.</p>
          <p>הזמן הולך ימינה, וכל דבר שהבנתם מעלה אתכם.</p>
          <p>ההר אף פעם לא יורד. לוחצים על פנס כדי להיזכר.</p>
        </div>
      )}
      {told ? (
        <>
          <div className="pw-ring b-glow" ref={ring} aria-hidden="true" />
          <article key={told.skill}>
            <small>{told.day === null ? "מזמן" : dayName(told.day)}</small>
            <h3>{told.name}</h3>
            <p>{howOf(told)}</p>
          </article>
          <footer>
            <Window place={told.place} say="רוצה להיזכר?" name={titles[told.place] ?? ""} onGo={onGo} />
            <span className="pw-turn">
              <Arrow name="הפנס הקודם" to="back" off={chosen <= 0} go={() => turn(-1)} />
              <Arrow name="הפנס הבא" to="on" off={chosen >= mine.length - 1} go={() => turn(1)} />
            </span>
          </footer>
        </>
      ) : (
        <footer>
          {next ? (
            <Window place={next.place} say="הצעד הבא" name={next.name} onGo={onGo} />
          ) : (
            <p className="pw-all">הבנתם את כל מה שיש כאן. דברים חדשים בדרך.</p>
          )}
          {mine.length > 0 && (
            <button
              type="button"
              className="pw-count"
              aria-label={`${mine.length} פנסים. לעבור עליהם`}
              onClick={() => onOne(mine.at(-1)?.skill ?? null)}
            >
              <b>{mine.length}</b>
              {mine.length === 1 ? "פנס" : "פנסים"}
            </button>
          )}
        </footer>
      )}
    </section>
  );
}

/** A round window into a place, and what waits there. */
function Window({
  place,
  say,
  name,
  onGo,
}: {
  place: string;
  say: string;
  name: string;
  onGo(place: string): void;
}) {
  return (
    <button type="button" className="pw-window" onClick={() => onGo(place)}>
      <img className="b-glow" src={views[place]} alt="" />
      <span>
        <small>{say}</small>
        <b>{name}</b>
      </span>
    </button>
  );
}
function Arrow({ name, to, off, go }: { name: string; to: "back" | "on"; off: boolean; go(): void }) {
  return (
    <button
      type="button"
      className="b-button"
      data-look="quiet"
      aria-label={name}
      disabled={off}
      onClick={go}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {/* Time goes to the right here, as on the mountain. */}
        <path d={to === "on" ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
      </svg>
    </button>
  );
}
