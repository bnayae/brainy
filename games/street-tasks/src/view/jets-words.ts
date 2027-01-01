import { JETS, type JetsTask, jets } from "../logic";
import type { Words } from "./fractions/station";
import { ltr } from "./sums";

const { answerOf, askedAt, highOf, rightOf, stepAt, sumOf, worth } = jets;
/** What is written in the circle of a reason that is no number: about the jumps, one to the next. */
export const REASONS: Readonly<Record<string, string>> = { same: "שווה", larger: "גדלה", twice: "×2" };
const PLACE = ["השמאלי", "האמצעי", "הימני"] as const;
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
/** The jumps between the jets, as far as one sees them without the answer. */
const jumps = (t: JetsTask, whole = false) => {
  const at = askedAt(t);
  const all = [1, 2, 3, 4].filter((i) => whole || (i !== at && i !== at + 1));
  return ltr(all.map((i) => signed(stepAt(t, i))).join(", "));
};
const row = (t: JetsTask, many: number) =>
  ltr(Array.from({ length: many }, (_, i) => highOf(t, i)).join(", "));

const asks = (t: JetsTask): Words => {
  if (t.ask === "far") return { name: `איך מגיעים לסילון ${JETS.far}?`, text: `${row(t, 4)} וכך הלאה` };
  return {
    name: t.ask === "gap" ? "מה הגובה של הסילון החסר?" : "מה הגובה של הסילון הבא?",
    text: t.how === "add" ? "המספר הוא הגובה" : "הפעם הקפיצות לא שוות",
  };
};
const helps = (t: JetsTask): readonly string[] => {
  const last = `זה העיגול ${PLACE[rightOf(t)]}`;
  if (t.ask === "far")
    return [`מתחילים ב-${t.start}, וכל פעם עוד ${t.by}`, "הקפיצה הראשונה היא רק אל סילון 2", last];
  if (t.how === "times") return ["הקו עובר בכל הראשים", "כל סילון הוא פי 2 מהקודם", last];
  return ["הקו עובר בכל הראשים", `הקפיצות: ${jumps(t)}`, last];
};
const moved = (n: number) => (n === 0 ? "נשארנו באותו גובה" : n > 0 ? `עלינו ב-${n}` : `ירדנו ב-${-n}`);
function off(t: JetsTask, offer: jets.Offer): Words {
  const got = worth(t, offer);
  if (t.ask === "far") {
    const name = `${got} זה לא על הקו`;
    if (offer === "times") return { name, text: `רק הסילון הראשון הוא ${t.start}. אחריו קופצים ${t.by}` };
    if (offer === "none") return { name, text: `לא מתחילים מ-0, אלא מ-${t.start}` };
    return { name, text: `עלינו ${t.by} יותר מדי` };
  }
  const name = "הקו נשבר";
  const at = askedAt(t);
  if (t.how === "times") return { name, text: "בשאר הסילונים כל אחד כפול מהקודם" };
  const here = `כאן ${moved(got - highOf(t, at - 1))}`;
  if (t.how === "add") return { name, text: `${here}, ובשאר הקפיצות ${moved(t.by)}` };
  return { name, text: `${here}. הקפיצות האחרות: ${jumps(t)}` };
}
function why(t: JetsTask, hints: number): Words {
  if (t.ask === "far")
    return {
      name: `✓ ${ltr(`${sumOf(t, "steps")} = ${answerOf(t)}`)}`,
      text: hints ? "בין סילון 1 לסילון 2 יש קפיצה אחת" : `כמה קפיצות יש מסילון 1 עד ${JETS.far}?`,
    };
  const name = `✓ ${answerOf(t)}`;
  if (t.how === "grow")
    return {
      name: `${name}. ומה קורה לקפיצה?`,
      text: hints ? `הקפיצות: ${jumps(t, true)}` : "משווים קפיצה לקפיצה",
    };
  return {
    name: `${name}. מה הכלל?`,
    text: hints ? `בודקים גם מ-${highOf(t, 1)} ל-${highOf(t, 2)}` : "מה עושים בכל פעם, מסילון לסילון?",
  };
}
function unsure(s: jets.State): Words {
  const { task: t } = s;
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  if (t.ask === "far")
    return { name: `יש ${JETS.far} סילונים, ופחות קפיצות`, text: "בין סילון 1 לסילון 2 יש קפיצה אחת" };
  if (t.how === "grow")
    return {
      name: reason === "same" ? "הקפיצות לא שוות" : "הקפיצה גדלה, אבל לא פי 2",
      text: `הקפיצות: ${jumps(t, true)}`,
    };
  const n = Number(reason.slice(1));
  const to = (was: number) => (reason[0] === "×" ? was * n : reason[0] === "+" ? was + n : was - n);
  const at = [1, 2, 3, 4].find((i) => to(highOf(t, i - 1)) !== highOf(t, i)) ?? 1;
  const was = highOf(t, at - 1);
  return {
    name: `${ltr(`${was}${reason}`)} זה ${to(was)}, ולא ${highOf(t, at)}`,
    text: "הכלל צריך להתאים לכל הסילונים",
  };
}
function done(t: JetsTask): Words {
  if (t.ask === "far")
    return { name: "✓ 9 קפיצות, ולא 10", text: `מתחילים ב-${t.start}, ועוד 9 פעמים ${t.by}` };
  if (t.how === "add") return { name: `✓ כל פעם ${ltr(signed(t.by))}`, text: "קפיצות שוות נותנות קו ישר" };
  if (t.how === "times") return { name: `✓ כל סילון פי ${t.by} מהקודם`, text: "לכן הקו עולה מהר יותר ויותר" };
  if (t.start === 1 && t.by === 3 && t.more === 2)
    return { name: "✓ הקפיצה גדלה ב-2", text: `ואלה גם ${ltr("1×1, 2×2, 3×3")} וכך הלאה` };
  return { name: `✓ הקפיצה גדלה ב-${t.more}`, text: "לכן הקו לא ישר, אלא מתעקם למעלה" };
}
/** `picked`: what was chosen last. */
export function words(s: jets.State, picked: jets.Offer | null): Words {
  const { task, phase, hints } = s;
  if (phase === "why") return why(task, hints);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const said = phase === "off" && picked !== null ? off(task, picked) : asks(task);
  return { name: said.name, text: helps(task)[hints - 1] ?? said.text };
}
