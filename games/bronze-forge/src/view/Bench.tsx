import { sentence } from "@brainy/language";
import { Action, Amount, Button, Card, Cards, Go, Message, Next } from "@brainy/ui";
import { LETTERS } from "@brainy/world/forge";
import { Formula } from "@brainy/world/formula";
import { lazy, Suspense, useState } from "react";
import { fill, type Metal, type Mix, PAIR, type Session, type State, stepOf } from "../logic";
import { Glass } from "./Glass";
import { Bar, balance, cloth, flame, hammer, turn, yes } from "./icons";
import type { Inside } from "./inside";
import { lineOf } from "./lines";

const SidePoints = lazy(() => import("@brainy/ui/points"));
/** Atoms in rows, and a hammer. */
const looksInside: Record<string, string> = {
  tin: "M4 7.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 7.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16 7.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 16.500a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 16a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0",
  alike:
    "M4 7.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M10 7.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M16 7.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M3 16.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M9 16.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0M15 16.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0",
  good: "M5.500 15a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0-13 0M9 5l3-2.500L15 5l-3 3.500z",
  hard: "M3 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M9.500 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5 16.500a3 3 0 1 0 6 0a3 3 0 1 0-6 0M15 13l3 3-2.500 1.500 3.500 4",
  plays: "M3 9c5-3 13-3 18 0M3 9c5 2.500 13 2.500 18 0M12 7.500V21M8 21h8",
  light: "M4 4l7 13M20 4l-7 13M7 4.500 4 4l-.5 3M3 19.500h18",
  stars: "M4 14.500 15 6l3.500 4.500L7.500 19zM13 15l4 6M11 16.500 8 22M19 3v3M17.500 4.500h3",
  steam:
    "M4 20h16M6 20v-5a6 4 0 0 1 12 0v5M8 9c-1.500-2 1.500-3 0-5.500M12.500 8.500c-1.500-2 1.500-3 0-5.500M17 9c-1.500-2 1.500-3 0-5.500",
  horn: "M3 10.500h11c3 0 5-1.500 7-4.500v11c-2-3-4-4.500-7-4.500M3 9v5M7 10.500v6.500h6v-4.500M9 8v2.500M12 8v2.500",
  hammer: "M13.500 4l6 3.500-2 3.400-6-3.500zM13.800 9 7 20.500",
};

/** What is in the hands of whoever does it. */
const tools = { hammer, cloth, turn, balance };

/** A bar in words, without telling which metal it is. */
const looks: Record<Metal, string> = {
  copper: "מטיל אדמדם",
  tin: "מטיל כסוף",
  bronze: "מטיל חום זהוב",
  gold: "מטיל צהוב מבריק",
  silver: "מטיל בהיר מבריק",
  electrum: "מטיל צהוב בהיר",
  zinc: "אבן אפורה",
  brass: "מטיל צהוב",
};
export const FACE = new URL("../assets/face.webp", import.meta.url).href;

/** What came out, and what one may understand from it. */
function outcome({ verdict, order, mix, test, script }: State): { title: string; text: string } {
  const { told, extra } = script.words;
  if (!verdict) return { title: "", text: "" };
  const now = {
    ...mix,
    and: fill(mix.extra === 1 ? extra.one : extra.many, { ...mix }),
    all: mix.base + mix.extra,
    total: order.ask.total ?? "",
    size: verdict.size ? told[verdict.size] : "",
  };
  const said = ({ title, text }: { title: string; text: string }) => ({ title, text: fill(text, now) });
  if (verdict.right) return said(told.good);
  if (verdict.size) return said(told.size);
  const { soft, brittle } = told;
  if (verdict.cast === "soft")
    return {
      title: verdict.much > 0.5 ? soft.much : soft.little,
      text: mix.extra === 0 ? soft.alone : soft.text,
    };
  return {
    title: verdict.much > 0.5 ? brittle.much : brittle.little,
    text: test ? brittle.test : brittle.text,
  };
}

const PARTS = ["base", "extra"] as const;
const guessed = (right: boolean) => (right ? "כמו שניחשתם" : "מפתיע");
/** What is said about a thing that is tried now. */
function tryWords(session: Session): { title: string; text: string } {
  const { trying } = session.state;
  const { attempt } = session;
  const said = (trying.step === "press" ? attempt?.press : attempt?.[trying.step]) ?? { title: "", text: "" };
  const right = trying.guess !== null && !!attempt?.guesses[trying.guess]?.right;
  return { title: said.title, text: fill(said.text, { guess: guessed(right) }) };
}
/** What is said about the two plates. A guess is where one begins from, so none is a mistake. */
function trialWords({ trial: { at, guess }, script }: State): { title: string; text: string } {
  const { title, text } = script.words.trial?.[at] ?? { title: "", text: "" };
  return { title, text: fill(text, { guess: guessed(guess === "cooled") }) };
}

/** One of the two metals and how much of it there is. The circle sets the one that is chosen. */
function Part({
  part,
  session,
  chosen,
  calls,
  onChoose,
}: {
  part: keyof Mix;
  session: Session;
  chosen: boolean;
  /** This is what to press now. */
  calls: boolean;
  onChoose(): void;
}) {
  const { mix, script } = session.state;
  const many = mix[part];
  const metal = script.of[part];
  const { name } = script.words[part];
  const inside = (
    <>
      <Bar metal={metal} />
      <b className="bf-letters" aria-hidden="true">
        {LETTERS[metal]}
      </b>
      <span>{sentence(name)}</span>
      <output aria-label={`${name}, מספר החלקים`}>{many}</output>
    </>
  );
  // What was given can't be changed, so it is no button.
  if (session.given.includes(part))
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
  const { phase, order, know, hints, why, test, mix, verdict, trial, trying, script } = state;
  const { words, inside } = script;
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
        ? PAIR.map((p) => words.trial?.[p].name ?? "")
        : phase === "try"
          ? session.attempt?.guesses.map((g) => g.text)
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
  if (phase === "try") {
    ({ title, text } = tryWords(session));
    if (trying.step === "seen" && trying.guess !== null && session.attempt?.guesses[trying.guess]?.right)
      mood = "right";
  }
  if (phase === "mix" && order.know) text = words.begin.mix;
  if (phase === "pour") ({ title, text } = words.pour[mix.base && mix.extra ? "both" : "one"]);
  if (phase === "strike") ({ title, text } = words.strike[state.struck ? "struck" : "waits"]);
  // While the plate waits for the hammer one may look into it. In a test one answers alone.
  const waits = phase === "strike" && !state.struck && !test && !!onLook;
  const sees = waits ? inside.find((p) => p.id === look) : undefined;
  if (sees) {
    title = sees.title;
    // Whoever was asked already what the tin does is told it here. Until then the glass only shows it.
    text = ((script.thing ? state.things.includes(script.id) : state.made > 1) && sees.known) || sees.say;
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
    text = words.fit.text;
  }
  if (phase === "done") {
    const done = words.done[session.whole ? "whole" : "placed"];
    title = done.title;
    text = fill(done.text, { made: state.made, count: session.count });
    mood = "right";
  }
  const free = PARTS.filter((m) => !session.given.includes(m));
  const [wanted, setWanted] = useState<keyof Mix>("base");
  const part = free.includes(wanted) ? wanted : free[0];
  const up = <Go to="end" look="quiet" name="לקום מהשולחן" onClick={() => session.leave()} />;
  const pick = (m: Metal) => () => session.pick(m);
  // The one thing to do now: it is said here, and it is what shines (`data-next`, packages/ui).
  const step = stepOf(session);
  const line = sees ? "החץ מחזיר לסדן." : lineOf(step, session, { chosen: part, flat, here });
  const turns = part && (step === part || step === "change");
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
              {words.trial?.[p].name}
            </button>
          ))}
        </div>
      )}
      {phase === "trial" && trial.at === "look" && (
        <div className="bf-both">
          {PAIR.map((p) => (
            <figure key={p}>
              <Glass
                which={p === "cooled" ? "cool" : "hammer"}
                name={`האטומים של ${words.trial?.[p].name}`}
              />
              <figcaption className="b-over">{words.trial?.[p].short}</figcaption>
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
            name={trial.at === "seen" ? "להציץ פנימה" : (words.trial?.work.name ?? "הלאה")}
            onClick={() => session.goOn()}
          />
        </Next>
      )}

      {phase === "try" && trying.step === "guess" && flat && (
        <div className="bf-reasons b-over" data-next>
          {session.attempt?.guesses.map((g, i) => (
            <button type="button" className="b-card bf-reason" key={g.text} onClick={() => session.expect(i)}>
              {g.text}
            </button>
          ))}
        </div>
      )}
      {phase === "try" && trying.step === "press" && (
        <Action
          name={session.attempt?.act?.name ?? "להכות בפטיש"}
          calls
          ready
          onPress={() => session.strike()}
        >
          {tools[session.attempt?.act?.tool ?? "hammer"]}
        </Action>
      )}
      {phase === "try" && trying.step === "seen" && (
        <Next>
          <Go autoFocus data-next to="next" name="הלאה" onClick={() => session.goOn()} />
        </Next>
      )}

      {phase === "mix" && (
        <>
          <div className="bf-mix b-over" data-flat={flat || undefined}>
            {PARTS.map((m) => (
              <Part
                key={m}
                part={m}
                session={session}
                chosen={free.length > 1 && m === part}
                calls={step === m && m !== part}
                onChoose={() => setWanted(m)}
              />
            ))}
            <p className="bf-sum">
              ביחד <b>{mix.base + mix.extra}</b>
            </p>
          </div>
          {part && (
            <div className="bf-turns" data-next={turns || undefined}>
              <Amount
                thumb
                name={`כמה ${words[part].name}`}
                value={mix[part]}
                onTurn={(by) => session.add(part, by)}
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
        <Action name={words.strike.name ?? "להכות בפטיש"} calls ready onPress={() => session.strike()}>
          {tools[words.strike.tool ?? "hammer"]}
        </Action>
      )}

      {phase === "told" && (
        <Next>
          <Go
            autoFocus
            data-next
            to={test || verdict?.right ? "next" : "again"}
            name={!verdict?.right && !test ? "לנסות שוב" : test || script.thing ? "הלאה" : "למה זה עבד?"}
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
          <Go autoFocus data-next to="next" name={words.fit.name} onClick={() => session.fit()} />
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
  const { sum, base, extra } = session.state.script.words;
  return (
    <Message
      name="סיכום"
      title={fill(sum?.title ?? "", { right, count: test.count })}
      text={(right === test.count ? sum?.all : sum?.some) ?? ""}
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
              {mix.base} {base.name}, {mix.extra} {extra.name}
            </span>
          </Card>
        ))}
      </Cards>
    </Message>
  );
}
