import { type FerryTask, ferry } from "../logic";
import type { Words } from "./fractions/station";
import { ltr } from "./sums";

const { answerOf, comes, loaded, parted, rightOf } = ferry;
/** What is written under a reason that is no sum. A rope is too short, and barrels don't fill a boat. */
export const reasonsOf = (t: FerryTask): Readonly<Record<string, string>> =>
  t.ask === "rope"
    ? { short: "קצר מדי", more: "מספיק לעוד אחת", none: "לא נשאר כלום" }
    : { short: "לא ממלא סירה", more: "ממלא עוד סירה", none: "לא נשאר כלום" };
const PLACE = ["השמאלי", "האמצעי", "הימני"] as const;
const barrels = (n: number) => (n === 1 ? "חבית אחת" : n === 2 ? "שתי חביות" : `${n} חביות`);
const boats = (n: number) => (n === 1 ? "סירה אחת" : n === 2 ? "שתי סירות" : `${n} סירות`);
const metres = (n: number) => (n === 1 ? "מטר אחד" : n === 2 ? "שני מטרים" : `${n} מטרים`);

const asks = (t: FerryTask): Words => {
  const name = `${t.things} חביות, ${t.each} בכל סירה`;
  switch (t.ask) {
    case "boats":
      return { name, text: "כמה סירות צריך לכולן?" };
    case "full":
      return { name, text: "כמה סירות יהיו מלאות לגמרי?" };
    case "rope":
      return { name: `${t.things} מטר חבל, ${t.each} לכל סירה`, text: "לכמה סירות זה מספיק?" };
    case "last":
      return { name, text: "ממלאים אחת אחת. כמה יהיו בסירה האחרונה?" };
    case "back": {
      const { full, left } = parted(t);
      return {
        name: `${boats(full)} של ${t.each}, ${left === 1 ? "ונשארה אחת" : `ונשארו ${left}`}`,
        text: "כמה חביות היו בהתחלה?",
      };
    }
  }
};
const helps = (t: FerryTask): readonly string[] => {
  const { full, left } = parted(t);
  const last = `זה העיגול ${PLACE[rightOf(t)]}`;
  const all = full * t.each;
  if (t.ask === "back")
    return [`${boats(full)} של ${t.each} הן ${all} חביות`, `מוסיפים את ${barrels(left)} שעל הרציף`, last];
  const jumps = `סופרים בקפיצות: ${t.each}, ${t.each * 2}, ${t.each * 3}`;
  if (t.ask === "rope") return [jumps, `${full} חתיכות שלמות הן ${all} מטר`, last];
  return [jumps, `${boats(full)} מלאות הן ${all} חביות`, last];
};
/** How one comes to it, without the numbers. */
const how = (t: FerryTask) => {
  const { left } = parted(t);
  switch (t.ask) {
    case "boats":
      return left ? "סירות מלאות, ועוד אחת למה שנשאר" : "סירות, כפול החביות בכל סירה";
    case "full":
    case "rope":
      return `צריך ${t.each}, ונשאר רק ${left}`;
    case "last":
      return "מכל החביות מורידים את אלה שבסירות המלאות";
    case "back":
      return "סירות כפול חביות, ועוד מה שנשאר";
  }
};
const sum = (t: FerryTask) => {
  const { full, left } = parted(t);
  return ltr(left ? `${t.things} : ${t.each} = ${full} (${left})` : `${t.things} : ${t.each} = ${full}`);
};
function why({ task: t, hints }: ferry.State): Words {
  const { full, left } = parted(t);
  const hint = hints ? how(t) : null;
  switch (t.ask) {
    case "boats":
      return left
        ? { name: `✓ ${boats(full + 1)}. איך חישבנו?`, text: hint ?? sum(t) }
        : { name: `✓ ${boats(full)}. איך בודקים?`, text: hint ?? "לא נשארה אף חבית" };
    case "full":
      return {
        name: `✓ ${boats(full)} מלאות`,
        text: hint ?? (left === 1 ? "ומה עם החבית שנשארה?" : `ומה עם ${left} החביות שנשארו?`),
      };
    case "rope":
      return {
        name: `✓ זה מספיק ל-${full} סירות`,
        text: hint ?? (left === 1 ? "ומה עם המטר שנשאר?" : `ומה עם ${left} המטרים שנשארו?`),
      };
    case "last":
      return { name: `✓ ${barrels(left)} באחרונה`, text: hint ?? "איך מחשבים את זה?" };
    case "back":
      return { name: `✓ ${barrels(t.things)}`, text: hint ?? "איך מחשבים את זה?" };
  }
}
function unsure(s: ferry.State): Words {
  const { task: t } = s;
  const { left } = parted(t);
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  if (reason === "none")
    return {
      name: "משהו כן נשאר",
      text: t.ask === "rope" ? `יש עוד ${metres(left)}` : `יש עוד ${barrels(left)}`,
    };
  if (reason === "more") return { name: "זה לא מספיק", text: how(t) };
  const meant = t.ask === "boats" && !left ? t.things : answerOf(t);
  return { name: `${ltr(reason)} זה ${comes(reason)}, ולא ${meant}`, text: how(t) };
}
function done(t: FerryTask): Words {
  const { full, left } = parted(t);
  const name = `✓ ${sum(t)}`;
  switch (t.ask) {
    case "boats":
      return { name, text: left ? `גם למה שנשאר צריך סירה, ולכן ${full + 1}` : "הפעם לא נשאר כלום" };
    case "full":
      return { name, text: `מה שנשאר לא ממלא סירה, ולכן ${full}` };
    case "rope":
      return { name, text: `מה שנשאר קצר מדי, ולכן ${full}` };
    case "last":
      return { name, text: `הפעם התשובה היא מה שנשאר: ${left}` };
    case "back":
      return { name: `✓ ${ltr(`${full}×${t.each}+${left} = ${t.things}`)}`, text: "ככה בודקים כל חילוק" };
  }
}
function off(t: FerryTask, n: number): Words {
  const { full, left } = parted(t);
  const { quay, lacks } = loaded(t, n);
  const stay = quay === 1 ? "חבית אחת נשארה על הרציף" : `${barrels(quay)} נשארו על הרציף`;
  switch (t.ask) {
    case "boats": {
      if (quay) return { name: stay, text: quay === 1 ? "גם לה צריך סירה" : "גם להן צריך מקום" };
      const free = n - answerOf(t);
      return free === 1
        ? { name: "סירה אחת נשארה ריקה", text: "אפשר להסתדר בלעדיה" }
        : { name: `${boats(free)} נשארו ריקות`, text: "אפשר להסתדר בלעדיהן" };
    }
    case "full":
      return n > full
        ? { name: "לא כל הסירות מלאות", text: "סופרים רק את המלאות" }
        : { name: stay, text: "אפשר למלא עוד סירה" };
    case "rope":
      return n > full
        ? { name: "החתיכה האחרונה קצרה מדי", text: `יש בה ${metres(left)}, וצריך ${t.each}` }
        : { name: "נשאר הרבה חבל", text: `נשארו ${t.things - n * t.each} מטר, וצריך ${t.each}` };
    case "last":
      return lacks
        ? { name: lacks === 1 ? "חסרה חבית אחת" : `חסרות ${barrels(lacks)}`, text: "סופרים כמה יש באחרונה" }
        : {
            name: stay,
            text: "גם הן עולות לסירה האחרונה".replace("הן עולות", quay === 1 ? "היא עולה" : "הן עולות"),
          };
    case "back":
      return n > t.things
        ? { name: `${n} זה יותר מדי`, text: "מה שנשאר הוא לא סירה שלמה" }
        : { name: `ספרנו רק ${n}`, text: "סופרים בסירות, וגם על הרציף" };
  }
}
/** `picked`: the number that was chosen last. */
export function words(s: ferry.State, picked: number | null): Words {
  const { task, phase, hints } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const said = phase === "off" && picked !== null ? off(task, picked) : asks(task);
  return { name: said.name, text: helps(task)[hints - 1] ?? said.text };
}
