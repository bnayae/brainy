import { Action, Button, Go } from "@brainy/ui";
import { useEffect, useRef } from "react";
import type { Metal, Mix, Session, State } from "../logic";
import { Bar, Bulb, flame } from "./icons";

const nameOf: Record<keyof Mix, string> = { copper: "נחושת", tin: "בדיל" };
/** A bar in words, without telling which metal it is. */
const looks: Record<Metal, string> = {
  copper: "מטיל אדמדם",
  tin: "מטיל כסוף",
  bronze: "מטיל חום זהוב",
  gold: "מטיל צהוב מבריק",
};
const FACE = new URL("../assets/face.webp", import.meta.url).href;

/** What came out, and what one may understand from it. */
function outcome({ verdict, order, mix, test }: State): { title: string; text: string } {
  const all = mix.copper + mix.tin;
  if (!verdict) return { title: "", text: "" };
  if (verdict.right)
    return {
      title: "הלוח מחזיק",
      text: `${mix.copper} נחושת ${mix.tin === 1 ? "ובדיל אחד" : `ו-${mix.tin} בדיל`}. מכת הפטיש לא הזיזה אותו.`,
    };
  if (verdict.size)
    return {
      title: "היחס נכון, הכמות לא",
      text: `יש כאן ${all} חלקים, והלוח צריך ${order.ask.total}. ${verdict.size === "less" ? "התבנית לא התמלאה." : "המתכת גלשה החוצה."}`,
    };
  if (verdict.cast === "soft")
    return {
      title: verdict.much > 0.5 ? "הלוח התכופף" : "הלוח קצת רך",
      text: mix.tin === 0 ? "נחושת לבד היא רכה. חסר בה בדיל." : "חסר בו בדיל, או שיש יותר מדי נחושת.",
    };
  return {
    title: verdict.much > 0.5 ? "הלוח צלצל ונסדק" : "הלוח מצלצל כמו פעמון",
    text: test ? "יש בו יותר מדי בדיל." : "יותר מדי בדיל עושה אותו שביר. מפחיתים בדיל, או מוסיפים נחושת.",
  };
}

/** One metal and how much of it there is. Holding a button goes on by itself. */
function Parts({ metal, session }: { metal: keyof Mix; session: Session }) {
  const { mix } = session.state;
  const given = session.given.includes(metal);
  const held = useRef(0);
  const stop = () => {
    clearTimeout(held.current);
    held.current = 0;
  };
  useEffect(() => () => clearTimeout(held.current), []);
  const press = (by: number) => ({
    onPointerDown: () => {
      const again = (ms: number) => {
        held.current = window.setTimeout(() => {
          session.add(metal, by);
          again(90);
        }, ms);
      };
      again(420);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: () => session.add(metal, by),
  });
  const step = (by: number) => (
    <Button
      look="quiet"
      data-by={by}
      aria-label={`${by > 0 ? "עוד" : "פחות"} ${Math.abs(by) === 1 ? "חלק" : `${Math.abs(by)} חלקי`} ${nameOf[metal]}`}
      {...press(by)}
    >
      <bdi dir="ltr">{by > 0 ? `+${by}` : `−${-by}`}</bdi>
    </Button>
  );
  return (
    <fieldset className="bf-parts" data-given={given || undefined}>
      <legend>
        <Bar metal={metal} />
        {nameOf[metal]}
      </legend>
      {!given && metal === "copper" && step(-5)}
      {!given && step(-1)}
      <output aria-label={`${nameOf[metal]}, מספר החלקים`}>{mix[metal]}</output>
      {!given && step(1)}
      {!given && metal === "copper" && step(5)}
    </fieldset>
  );
}

/** Everything that lies over the bench. What is shown comes from the session, and what is pressed goes to it. */
export function Bench({ session, onLeave }: { session: Session; onLeave(): void }) {
  const { state } = session;
  const { phase, order, know, hints, why, test, mix, verdict } = state;
  const ask = order.know?.[know.at];
  const told = outcome(state);
  const reason = why.picked === null ? null : order.why?.reasons[why.picked];
  const place = test ? `מבחן, שאלה ${test.at + 1} מתוך ${test.count}` : order.name;

  let title = place;
  let text: string | null = order.say;
  let mood: "ask" | "right" | "wrong" = "ask";
  if (phase === "know" && ask) {
    title = ask.ask;
    text = know.right ? ask.tell : know.wrong.length ? "לא זה. מסתכלים על הצבע ומנסים שוב." : null;
    if (know.wrong.length && ask.scale) text = "לא זה. הכבד יותר יורד למטה.";
    if (know.right) mood = "right";
  }
  if (phase === "mix" && order.know) text = "9 נחושת ובדיל אחד. אל האש נוגע רק הפייסטוס, ואתם יוצקים.";
  if (phase === "pour") {
    title = "יוצקים";
    text = "המתכת נמסה, זורמת לתבנית, ומתקררת.";
  }
  if (phase === "told") {
    ({ title, text } = told);
    mood = verdict?.right ? "right" : "wrong";
  }
  if (phase === "why" && order.why) {
    title = order.why.ask;
    text = reason?.tell ?? null;
    if (reason?.right) mood = "right";
  }
  if (phase === "fit") {
    title = order.name;
    text = null;
  }
  if (phase === "done") {
    title = session.whole ? "טאלוס שלם!" : "הלוח במקום";
    text = session.whole
      ? "שמונה לוחות, כולם מברונזה שיצקתם. הוא מנופף לכם."
      : `מוכנים ${state.made} מתוך ${session.count}.`;
    mood = "right";
  }
  const pick = (m: Metal) => () => session.pick(m);
  const wrongs = phase === "mix" ? order.hints.slice(0, hints) : [];
  return (
    <>
      <div className="b-panel b-over bf-ask" data-told={mood} aria-live="polite">
        {phase !== "fit" && phase !== "pour" && <img src={FACE} alt="" width="72" height="72" />}
        <div>
          <h2>{title}</h2>
          {text && <p>{text}</p>}
          {wrongs.map((h) => (
            <p key={h} className="bf-hint">
              {h}
            </p>
          ))}
        </div>
      </div>

      {phase === "know" && ask && !know.right && (
        <div className="bf-row b-over">
          {ask.of.map((m) => (
            <button
              type="button"
              className="bf-pick"
              key={m}
              aria-label={looks[m]}
              aria-disabled={know.wrong.includes(m)}
              data-wrong={know.wrong.includes(m) || undefined}
              onClick={pick(m)}
            >
              <Bar metal={m} />
              {know.wrong.includes(m) && <span aria-hidden="true">✕</span>}
            </button>
          ))}
        </div>
      )}
      {phase === "know" && know.right && (
        <div className="bf-row b-over">
          <Go autoFocus to="next" name="הלאה" onClick={() => session.known()} />
        </div>
      )}

      {phase === "mix" && (
        <div className="bf-mix b-over">
          <Parts metal="copper" session={session} />
          <Parts metal="tin" session={session} />
          <p className="bf-sum">
            ביחד <b>{mix.copper + mix.tin}</b>
          </p>
          <div className="bf-do">
            {!test && hints < order.hints.length && (
              <Button look="quiet" onClick={() => session.hint()}>
                <Bulb /> {hints ? "עוד רמז" : "רמז"}
              </Button>
            )}
            <Action name="ליצוק" ready={session.ready} onPress={() => session.pour()}>
              {flame}
            </Action>
          </div>
        </div>
      )}

      {phase === "told" && (
        <div className="bf-row b-over">
          <Go
            autoFocus
            to={test || verdict?.right ? (test ? "next" : "why") : "again"}
            name={test ? "הלאה" : verdict?.right ? "למה זה עבד?" : "לנסות שוב"}
            onClick={() => session.goOn()}
          />
        </div>
      )}

      {phase === "why" && order.why && !session.understood && (
        <div className="bf-reasons">
          {order.why.reasons.map((r, i) => (
            <button
              type="button"
              className="bf-reason"
              key={r.text}
              aria-disabled={why.wrong.includes(i)}
              data-wrong={why.wrong.includes(i) || undefined}
              onClick={() => session.explain(i)}
            >
              {r.text}
              {why.wrong.includes(i) && (
                <span role="img" aria-label="לא מתאים">
                  ✕
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      {phase === "why" && session.understood && (
        <div className="bf-row b-over">
          <Go autoFocus to="next" name="הלוח עף אל הענק" onClick={() => session.fit()} />
        </div>
      )}
      {phase === "done" && !state.card && (
        <div className="bf-row b-over">
          <Go autoFocus to="next" name="להזמנה הבאה" onClick={() => session.goOn()} />
          <Go to="end" look="quiet" name="לטייל בנפחייה" onClick={onLeave} />
        </div>
      )}
      {phase === "over" && test && <Over session={session} test={test} />}
    </>
  );
}

function Over({ session, test }: { session: Session; test: NonNullable<State["test"]> }) {
  const right = test.all.filter((t) => t.verdict.right).length;
  return (
    <section className="bf-sheet" aria-label="סיכום">
      <div className="b-panel bf-board">
        <h2>
          {right} מתוך {test.count} לוחות החזיקו
        </h2>
        <p>
          {right === test.count
            ? "היחס של 9 ל-1 אצלכם ביד."
            : "על כל 9 חלקי נחושת, חלק אחד בדיל. עוד כמה לוחות, וזה יושב."}
        </p>
        <ol className="bf-answers">
          {test.all.map(({ order, mix, verdict }) => (
            <li key={order.id} data-right={verdict.right}>
              <span>{order.say}</span>
              <span className="bf-verdict">
                {verdict.right ? "✓ " : "✕ "}
                {mix.copper} נחושת, {mix.tin} בדיל
              </span>
            </li>
          ))}
        </ol>
        <div className="b-row">
          <Button onClick={() => session.practise()}>{session.whole ? "עוד אימון" : "לענק"}</Button>
          <Button look="quiet" onClick={() => session.examine()}>
            מבחן חדש
          </Button>
        </div>
      </div>
    </section>
  );
}
