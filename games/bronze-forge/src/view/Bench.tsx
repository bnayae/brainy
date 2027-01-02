import { sentence } from "@brainy/language";
import { Action, Amount, Button, Card, Cards, Go, Message, Next } from "@brainy/ui";
import { LETTERS } from "@brainy/world/forge";
import { Formula } from "@brainy/world/formula";
import { lazy, Suspense, useState } from "react";
import { type Metal, type Mix, PAIR, type Session, type State, stepOf } from "../logic";
import inside from "../packs/inside.json";
import { Glass } from "./Glass";
import { Bar, flame, hammer, yes } from "./icons";
import type { Inside } from "./inside";
import { lineOf } from "./lines";

const SidePoints = lazy(() => import("@brainy/ui/points"));
/** Atoms in rows, and a hammer. */
const looksInside: Record<string, string> = {
  tin: "M4 7.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 7.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16 7.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 16.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 16a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0",
  hammer: "M13.500 4l6 3.500-2 3.400-6-3.500zM13.800 9 7 20.500",
};

const nameOf: Record<keyof Mix, string> = { copper: "נחושת", tin: "בדיל" };
/** A bar in words, without telling which metal it is. */
const looks: Record<Metal, string> = {
  copper: "מטיל אדמדם",
  tin: "מטיל כסוף",
  bronze: "מטיל חום זהוב",
  gold: "מטיל צהוב מבריק",
};
export const FACE = new URL("../assets/face.webp", import.meta.url).href;

/** What came out, and what one may understand from it. */
function outcome({ verdict, order, mix, test }: State): { title: string; text: string } {
  const all = mix.copper + mix.tin;
  if (!verdict) return { title: "", text: "" };
  if (verdict.right)
    return {
      title: "הברונזה מחזיקה",
      text: `${mix.copper} נחושת ${mix.tin === 1 ? "ובדיל אחד" : `ו-${mix.tin} בדיל`}: יחד קשים יותר מכל אחד לבד, ועוד יותר אחרי המכות.`,
    };
  if (verdict.size)
    return {
      title: "היחס נכון, הכמות לא",
      text: `יש כאן ${all} חלקים, והלוח צריך ${order.ask.total}. ${verdict.size === "less" ? "התבנית לא התמלאה." : "המתכת גלשה החוצה."}`,
    };
  if (verdict.cast === "soft")
    return {
      title: verdict.much > 0.5 ? "הלוח התכופף" : "הלוח קצת רך",
      text:
        mix.tin === 0
          ? "נחושת לבד היא רכה. חסר בה בדיל."
          : "חסר בו בדיל שיקשה את הנחושת, או שיש יותר מדי נחושת.",
    };
  return {
    title: verdict.much > 0.5 ? "הלוח צלצל ונסדק" : "הלוח מצלצל כמו פעמון",
    text: test ? "יש בו יותר מדי בדיל." : "יותר מדי בדיל עושה אותו שביר. מפחיתים בדיל, או מוסיפים נחושת.",
  };
}

const METALS = ["copper", "tin"] as const;
const plateOf: Record<(typeof PAIR)[number], string> = {
  cooled: "הלוח שרק התקרר",
  hammered: "הלוח שגם הוכה",
};
/** What is said about the two plates. A guess is where one begins from, so none is a mistake. */
function trialWords({ trial: { at, guess } }: State): { title: string; text: string } {
  switch (at) {
    case "guess":
      return {
        title: "מי יתכופף יותר?",
        text: "בודקים מה נותנות המכות. שני לוחות מאותה ברונזה: הימני רק התקרר, והשמאלי גם הוכה.",
      };
    case "load":
      return { title: "אותו משקל על שניהם", text: "מסתכלים מה קורה לכל לוח." };
    case "seen":
      return {
        title: "הלוח שהוכה כמעט לא זז",
        text: `${guess === "cooled" ? "כמו שניחשתם" : "מפתיע"}: רק הלוח שלא הוכה התכופף. המכות מקשות.`,
      };
    case "look":
      return {
        title: "ככה זה נראה בפנים",
        text: "משקל כבד מזיז שורות ישרות גם בברונזה. המכות סיבכו את השורות, ולכן הן נתקעות.",
      };
  }
}

/** One of the two metals and how much of it there is. The circle sets the one that is chosen. */
function Part({
  metal,
  session,
  chosen,
  calls,
  onChoose,
}: {
  metal: keyof Mix;
  session: Session;
  chosen: boolean;
  /** This is what to press now. */
  calls: boolean;
  onChoose(): void;
}) {
  const many = session.state.mix[metal];
  const inside = (
    <>
      <Bar metal={metal} />
      <b className="bf-letters" aria-hidden="true">
        {LETTERS[metal]}
      </b>
      <span>{sentence(nameOf[metal])}</span>
      <output aria-label={`${nameOf[metal]}, מספר החלקים`}>{many}</output>
    </>
  );
  // What was given can't be changed, so it is no button.
  if (session.given.includes(metal))
    return (
      <div className="bf-part" data-metal={metal} data-given>
        {inside}
      </div>
    );
  return (
    <button
      type="button"
      className="bf-part"
      data-metal={metal}
      data-next={calls || undefined}
      aria-pressed={chosen}
      onClick={onChoose}
    >
      {inside}
    </button>
  );
}

/** Everything that lies over the bench. What is shown comes from the session, and what is pressed goes to it. */
export function Bench({
  session,
  flat,
  here = -1,
  onGo,
  look = null,
  onLook,
}: {
  session: Session;
  flat: boolean;
  /** The circle of a question that the player stands in, or -1. */
  here?: number;
  /** Takes the player to one of them. */
  onGo?(i: number): void;
  /** What one looks into now, at the anvil: the atoms of the plate. */
  look?: string | null;
  onLook?(id: string | null): void;
}) {
  const { state } = session;
  const { phase, order, know, hints, why, test, mix, verdict, trial } = state;
  const ask = order.know?.[know.at];
  const told = outcome(state);
  // Whoever stands in a circle reads what it says. Otherwise what was chosen last is still answered.
  const stands = phase === "why" && !session.understood ? order.why?.reasons[here] : undefined;
  const reason = why.picked === null ? null : order.why?.reasons[why.picked];
  const asks = !!stands && !why.wrong.includes(here);
  // What can be chosen on the floor, in words.
  const choice = !flat && session.choice?.found === -1 ? session.choice : null;
  const all =
    phase === "why"
      ? order.why?.reasons.map((r) => r.text)
      : phase === "trial"
        ? PAIR.map((p) => plateOf[p])
        : ask?.of.map((m) => looks[m]);
  const at = choice && !choice.wrong.includes(here) ? all?.[here] : undefined;
  const place = test ? `מבחן, שאלה ${test.at + 1} מתוך ${test.count}` : order.name;

  let title = place;
  let text: string | null = order.say;
  let mood: "ask" | "right" | "wrong" = "ask";
  if (phase === "know" && ask) {
    title = ask.ask;
    text = know.right ? ask.tell : know.wrong.length ? "לא זה. מסתכלים על הצבע." : null;
    if (!know.right && know.wrong.length && ask.scale) text = "לא זה. הכבד יותר יורד למטה.";
    if (know.right) mood = "right";
  }
  // Until the first answer it says what all of this is for.
  if (phase === "know" && !know.right && !know.wrong.length && !know.at) text = order.say;
  if (phase === "trial") {
    ({ title, text } = trialWords(state));
    if (trial.at === "seen" && trial.guess === "cooled") mood = "right";
  }
  if (phase === "mix" && order.know) text = "9 נחושת ובדיל אחד. האש תתיך אותם לברונזה, ורק הפייסטוס נוגע בה.";
  if (phase === "pour") {
    title = mix.copper && mix.tin ? "יוצקים ברונזה" : "יוצקים";
    text =
      mix.copper && mix.tin
        ? "הנחושת והבדיל נמסים ונעשים מתכת אחת. בתבנית היא מקבלת צורה ומתקררת."
        : "המתכת נמסה. בתבנית היא מקבלת צורה ומתקררת.";
  }
  if (phase === "strike") {
    title = state.struck ? "מכים" : "מכים, והלוח מתקשה";
    text = state.struck
      ? "כל מכה מקשה את הלוח, ומגלה אם הוא מחזיק."
      : "הוא כבר קר. המכות מעצבות אותו ומקשות אותו. בלעדיהן היה נשאר רך יותר.";
  }
  // While the plate waits for the hammer one may look into it. In a test one answers alone.
  const waits = phase === "strike" && !state.struck && !test && !!onLook;
  const sees = waits ? inside.find((p) => p.id === look) : undefined;
  if (sees) {
    title = sees.title;
    // Whoever was asked already what the tin does is told it here. Until then the glass only shows it.
    text = (state.made > 1 && sees.known) || sees.say;
  }
  if (phase === "told") {
    ({ title, text } = told);
    mood = verdict?.right ? "right" : "wrong";
  }
  if (phase === "why" && order.why) {
    title = order.why.ask;
    text = asks ? stands.text : ((stands ?? reason)?.tell ?? null);
    if (reason?.right) mood = "right";
  }
  if (phase === "fit") {
    title = order.name;
    text = "הלוח עף אל הענק.";
  }
  if (phase === "done") {
    title = session.whole ? "טאלוס שלם!" : "הלוח במקום";
    text = session.whole
      ? "שמונה לוחות, כולם מברונזה שיצקתם. הוא מנופף לכם."
      : `עוד חלק של הענק עשוי ברונזה קשה. מוכנים ${state.made} מתוך ${session.count}.`;
    mood = "right";
  }
  const free = METALS.filter((m) => !session.given.includes(m));
  const [wanted, setWanted] = useState<keyof Mix>("copper");
  const metal = free.includes(wanted) ? wanted : free[0];
  const up = <Go to="end" look="quiet" name="לקום מהשולחן" onClick={() => session.leave()} />;
  const pick = (m: Metal) => () => session.pick(m);
  // The one thing to do now: it is said here, and it is what shines (`data-next`, packages/ui).
  const step = stepOf(session);
  const line = sees ? "החץ מחזיר לסדן." : lineOf(step, session, { chosen: metal, flat, here });
  const turns = metal && (step === metal || step === "change");
  const wrongs = phase === "mix" ? order.hints.slice(0, hints) : [];
  return (
    <>
      {phase !== "over" && (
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
            {line && <p className="bf-do">{line}</p>}
          </div>
        </div>
      )}

      {phase === "know" && ask && !know.right && flat && (
        <div className="bf-row b-over" data-next>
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
              {!ask.scale && (
                <b className="bf-letters" aria-hidden="true">
                  <Formula of={LETTERS[m]} />
                </b>
              )}
              {know.wrong.includes(m) && <span aria-hidden="true">✕</span>}
            </button>
          ))}
        </div>
      )}
      {phase === "know" && know.right && (
        <Next>
          <Go autoFocus data-next to="next" name="הלאה" onClick={() => session.known()} />
        </Next>
      )}

      {phase === "trial" && trial.at === "guess" && flat && (
        <div className="bf-reasons b-over" data-next>
          {PAIR.map((p) => (
            <button type="button" className="b-card bf-reason" key={p} onClick={() => session.guess(p)}>
              {plateOf[p]}
            </button>
          ))}
        </div>
      )}
      {phase === "trial" && trial.at === "look" && (
        <div className="bf-both">
          {PAIR.map((p) => (
            <figure key={p}>
              <Glass which={p === "cooled" ? "cool" : "hammer"} name={`האטומים של ${plateOf[p]}`} />
              <figcaption className="b-over">{p === "cooled" ? "רק התקרר" : "גם הוכה"}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {phase === "trial" && (trial.at === "seen" || trial.at === "look") && (
        <Next>
          <Go
            autoFocus
            data-next
            to="next"
            name={trial.at === "seen" ? "להציץ פנימה" : "ליצוק לוח חדש"}
            onClick={() => session.goOn()}
          />
        </Next>
      )}

      {phase === "mix" && (
        <>
          <div className="bf-mix b-over" data-flat={flat || undefined}>
            {METALS.map((m) => (
              <Part
                key={m}
                metal={m}
                session={session}
                chosen={free.length > 1 && m === metal}
                calls={step === m && m !== metal}
                onChoose={() => setWanted(m)}
              />
            ))}
            <p className="bf-sum">
              ביחד <b>{mix.copper + mix.tin}</b>
            </p>
          </div>
          {metal && (
            <div className="bf-turns" data-next={turns || undefined}>
              <Amount
                thumb
                name={`כמה ${nameOf[metal]}`}
                value={mix[metal]}
                onTurn={(by) => session.add(metal, by)}
              />
            </div>
          )}
          <div className="bf-up b-over">{up}</div>
          <Action name="ליצוק" calls={step === "pour"} ready={session.ready} onPress={() => session.pour()}>
            {flame}
          </Action>
        </>
      )}

      {waits && (
        <Suspense>
          <SidePoints
            points={inside.map((p) => ({
              id: p.id,
              name: p.name,
              drawing: looksInside[p.id] as string,
              side: "left" as const,
              open: p.id === look ? ("last" as const) : undefined,
            }))}
            onPress={(id) => onLook?.(id === look ? null : id)}
          />
        </Suspense>
      )}
      {sees && (
        <>
          <Glass key={sees.id} which={sees.id as Inside} name={sees.title} />
          <Next>
            <Go to="start" name="חזרה לסדן" data-next onClick={() => onLook?.(null)} />
          </Next>
        </>
      )}
      {phase === "strike" && !state.struck && !sees && (
        <Action name="להכות בפטיש" calls ready onPress={() => session.strike()}>
          {hammer}
        </Action>
      )}

      {phase === "told" && (
        <Next>
          <Go
            autoFocus
            data-next
            to={test || verdict?.right ? "next" : "again"}
            name={test ? "הלאה" : verdict?.right ? "למה זה עבד?" : "לנסות שוב"}
            onClick={() => session.goOn()}
          />
        </Next>
      )}

      {/* The bars and the reasons are circles on the floor, and one walks there. */}
      {choice && (
        <>
          {at && (
            <Action name={`לבחור: ${at}`} calls ready onPress={() => choice.pick(here)}>
              {yes}
            </Action>
          )}
          <div className="bf-heard" data-next={!at || undefined}>
            {all?.map((text, i) => (
              <button type="button" tabIndex={-1} key={text} onClick={() => onGo?.(i)}>
                {`ללכת אל: ${text}`}
              </button>
            ))}
          </div>
        </>
      )}
      {phase === "why" && order.why && !session.understood && flat && (
        <div className="bf-reasons b-over" data-next>
          {order.why.reasons.map((r, i) => (
            <button
              type="button"
              className="b-card bf-reason"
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
        <Next>
          <Go autoFocus data-next to="next" name="הלוח עף אל הענק" onClick={() => session.fit()} />
        </Next>
      )}
      {phase === "done" && !state.card && (
        <Next>
          <Go autoFocus data-next to="next" name="להזמנה הבאה" onClick={() => session.goOn()} />
          {up}
        </Next>
      )}
      {phase === "over" && test && <Over session={session} test={test} />}
    </>
  );
}

function Over({ session, test }: { session: Session; test: NonNullable<State["test"]> }) {
  const right = test.all.filter((t) => t.verdict.right).length;
  return (
    <Message
      name="סיכום"
      title={`${right} מתוך ${test.count} לוחות החזיקו`}
      text={
        right === test.count
          ? "9 נחושת על כל בדיל: ככה יוצאת ברונזה קשה, שלא מתכופפת ולא נסדקת."
          : "על כל 9 חלקי נחושת, חלק אחד בדיל. עוד כמה לוחות, וזה יושב."
      }
      actions={
        <>
          <Button data-next onClick={() => session.practise()}>
            {session.whole ? "עוד אימון" : "לענק"}
          </Button>
          <Button look="quiet" onClick={() => session.examine()}>
            מבחן חדש
          </Button>
        </>
      }
    >
      <Cards ordered>
        {test.all.map(({ order, mix, verdict }) => (
          <Card key={order.id} right={verdict.right}>
            <span>{order.say}</span>
            <span className="bf-verdict" data-right={verdict.right}>
              {verdict.right ? "✓ " : "✕ "}
              {mix.copper} נחושת, {mix.tin} בדיל
            </span>
          </Card>
        ))}
      </Cards>
    </Message>
  );
}
