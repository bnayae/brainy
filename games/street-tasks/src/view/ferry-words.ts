import { remains } from "@brainy/language";
import { type FerryTask, ferry } from "../logic";
import type { Words } from "./fractions/station";
import { ltr } from "./sums";

const { answerOf, comes, loaded, parted } = ferry;
/** What is written under a reason that is no sum. A rope is too short, and barrels don't fill a boat. */
export const reasonsOf = (t: FerryTask): Readonly<Record<string, string>> =>
  t.ask === "rope"
    ? { short: "קצר מדי", more: "מספיק לעוד אחת", none: "לא נשאר כלום" }
    : { short: "לא ממלא סירה", more: "ממלא עוד סירה", none: "לא נשאר כלום" };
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
  if (t.ask === "back") return ["כמה חביות יש בכל הסירות ביחד?", "ומה עוד נשאר על הרציף?"];
  const jumps = `סופרים בקפיצות של ${t.each}`;
  if (t.ask === "rope") return [jumps, "עוצרים כשאין מספיק לעוד חתיכה שלמה"];
  return [jumps, "עוצרים כשאין מספיק לעוד סירה מלאה"];
};
/** How one comes to it, as a question, and never what it is. */
const how = (t: FerryTask) => {
  switch (t.ask) {
    case "boats":
      return parted(t).left ? "כמה סירות מלאות, וכמה צריך למה שנשאר?" : "כמה סירות, וכמה חביות בכל אחת?";
    case "full":
      return "משווים את מה שנשאר לסירה מלאה";
    case "rope":
      return "משווים את מה שנשאר לחתיכה שלמה";
    case "last":
      return "כמה חביות כבר נמצאות בסירות המלאות?";
    case "back":
      return "קודם מה שבסירות, ואחר כך מה שעל הרציף";
  }
};
const sum = (t: FerryTask) => {
  const { full, left } = parted(t);
  return ltr(
    left ? `${t.things} : ${t.each} = ${full} ${remains(left)}` : `${t.things} : ${t.each} = ${full}`,
  );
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
/** So many jumps of so many, one after the other. Of a long way one sees how it begins and where it ends. */
export const jumpsOf = (each: number, many: number) => {
  const all = Array.from({ length: many }, (_, i) => `${(i + 1) * each}`);
  return many < 6 ? all.join(", ") : `${all.slice(0, 3).join(", ")} וכך עד ${all.at(-1)}`;
};
/** Another quay, solved step by step. */
export function shown(t: FerryTask): readonly Words[] {
  const { full, left } = parted(t);
  const jumps = jumpsOf(t.each, full);
  const rest = left === 1 ? "נשארה אחת" : `נשארו ${left}`;
  switch (t.ask) {
    case "boats":
      return [
        asks(t),
        {
          name: "ממלאים סירה אחרי סירה",
          text: left ? `${jumps}, ועוד ${rest}` : `${jumps}. הגענו בדיוק`,
        },
        done(t),
      ];
    case "full":
      return [asks(t), { name: "ממלאים סירה אחרי סירה", text: `${jumps}, ועוד ${rest}` }, done(t)];
    case "rope":
      return [
        asks(t),
        {
          name: `חותכים חתיכות של ${t.each} מטר`,
          text: `${jumps}. ${metres(left)} ${left === 1 ? "נשאר" : "נשארו"}`,
        },
        done(t),
      ];
    case "last":
      return [
        asks(t),
        { name: "קודם הסירות המלאות", text: `${jumps}. ומשם ממשיכים עד ${t.things}` },
        done(t),
      ];
    case "back":
      return [
        asks(t),
        {
          name: "קודם סופרים את מה שבסירות",
          text: `${boats(full)} של ${t.each} הן ${full * t.each} חביות`,
        },
        done(t),
      ];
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
