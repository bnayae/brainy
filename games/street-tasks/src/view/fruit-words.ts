import { type FruitTask, fruit } from "../logic";
import { jumpsOf } from "./ferry-words";
import { rows, SAYS } from "./fractions/say";
import type { Words } from "./fractions/station";
import { ltr } from "./sums";

const { eachOf, fruitsOf, packed, partOf, roundOf } = fruit;
/** What is written under a reason that is no sum. */
export const REASONS: Readonly<Record<string, string>> = {
  twice: "חצי, ופי 2",
  two: "פחות 2, ועוד 2",
  same: "לא השתנה כלום",
};
const places = (n: number) => (n === 1 ? "נשאר מקום ריק אחד" : `נשארו ${n} מקומות ריקים`);
const outside = (n: number) => (n === 1 ? "נשאר תפוז אחד בחוץ" : `נשארו ${n} תפוזים בחוץ`);
const columns = (n: number) => (n === 1 ? "טור אחד" : `${n} טורים`);
const box = (t: FruitTask & { ask: "half" | "split" | "near" }) => ltr(`${t.rows}×${t.cols}`);

const asks = (t: FruitTask): Words => {
  switch (t.ask) {
    case "pack":
      return { name: `לארוז ${t.fruits} תפוזים`, text: "כמה בכל שורה, בלי מקום ריק?" };
    case "half":
      return {
        name: `עכשיו רק ${rows(t.rows / 2)}`,
        text: `היו ${t.rows} שורות של ${t.cols}. כמה בכל שורה?`,
      };
    case "split":
      return { name: `כמה תפוזים ב-${box(t)}?`, text: `מפרקים ל-10 ועוד ${partOf(t).each}` };
    case "near":
      return {
        name: `כמה תפוזים ב-${box(t)}?`,
        text: `מתחילים מ-${ltr(`${t.rows}×${roundOf(t.cols)}`)} ומורידים`,
      };
  }
};
const helps = (t: FruitTask): readonly string[] => {
  switch (t.ask) {
    case "pack":
      return [`מי מהמספרים מגיע בדיוק ל-${t.fruits}?`, "בוחרים מספר וסופרים איתו בקפיצות"];
    case "half":
      return ["התפוזים לא השתנו, רק השורות", "כל שתי שורות הופכות לשורה אחת"];
    case "split":
      return [`כמה הן ${t.rows} שורות של 10?`, "ומה נשאר בכל שורה? כמה זה בכל השורות ביחד?"];
    case "near":
      return ["קודם המספר העגול. כמה זה יוצא?", "כמה מורידים מכל שורה? וכמה מכולן ביחד?"];
  }
};
function why(s: fruit.State): Words {
  const { task: t, hints, solved } = s;
  const help = (hint: string) => (hints ? hint : solved < SAYS ? "הולכים אל התשובה" : "");
  switch (t.ask) {
    case "pack": {
      const each = eachOf(t);
      return {
        name: `✓ ${ltr(`${t.fruits / each}×${each}`)}. סובבנו את הארגז`,
        text: hints ? "סופרים שורות, ואז כמה בכל שורה" : "איך קוראים לו עכשיו?",
      };
    }
    case "half":
      return {
        name: `✓ ${ltr(`${t.rows / 2}×${eachOf(t)}`)}. מה קרה כאן?`,
        text: help(`היה ${box(t)}`),
      };
    case "split":
    case "near":
      return { name: `✓ מאיפה ה-${partOf(t).part}?`, text: help("מסתכלים על החלק הירוק") };
  }
}
function unsure(s: fruit.State): Words {
  const { task: t } = s;
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  if (t.ask === "half")
    return reason === "two"
      ? { name: `בכל שורה יש עוד ${t.cols}, לא עוד 2`, text: "משווים את המספרים: פי כמה?" }
      : { name: "השורות השתנו, והתפוזים לא", text: "מה קרה למספר השורות?" };
  const meant = t.ask === "pack" ? t.fruits : partOf(t).part;
  return {
    name: `${ltr(reason)} זה ${fruit.worth(reason)}, ולא ${meant}`,
    text: t.ask === "pack" ? "סופרים שורות, ואז כמה בכל שורה" : "מסתכלים על החלק הירוק",
  };
}
function done(t: FruitTask): Words {
  const all = fruitsOf(t);
  const each = eachOf(t);
  switch (t.ask) {
    case "pack": {
      const r = t.fruits / each;
      return r === each
        ? { name: `✓ ${ltr(`${r} × ${each} = ${all}`)}`, text: "זה ריבוע, ולכן הוא נראה אותו דבר" }
        : { name: `✓ ${ltr(`${r}×${each} = ${each}×${r} = ${all}`)}`, text: "הסדר לא משנה, אלה אותם תפוזים" };
    }
    case "half":
      return {
        name: `✓ ${ltr(`${t.rows}×${t.cols} = ${t.rows / 2}×${each} = ${all}`)}`,
        text: "חצי מהשורות, ופי 2 בכל אחת",
      };
    case "split": {
      const { of, part } = partOf(t);
      return { name: `✓ ${ltr(`${t.rows} × ${t.cols} = ${all}`)}`, text: `${of} ועוד ${part}` };
    }
    case "near": {
      const { of, part } = partOf(t);
      return { name: `✓ ${ltr(`${t.rows} × ${t.cols} = ${all}`)}`, text: `${of} פחות ${part}` };
    }
  }
}
function off(s: fruit.State, offer: fruit.Offer | null): Words {
  const { task: t } = s;
  if (t.ask === "pack" || t.ask === "half") {
    const each = typeof offer === "number" ? offer : 0;
    const { empty, out } = packed(t, each);
    return {
      name: empty ? places(empty) : outside(out),
      text:
        t.ask === "pack"
          ? `${each} בשורה לא מגיע בדיוק ל-${t.fruits}`
          : empty
            ? `${each} בשורה זה יותר מדי`
            : `${each} בשורה זה עוד לא מספיק`,
    };
  }
  const { each, part } = partOf(t);
  const said = typeof offer === "number" || !offer ? 0 : offer.part;
  if (t.ask === "split")
    return {
      name: `${outside(part - said)
        .replace("נשאר ", "חסר ")
        .replace("נשארו ", "חסרים ")
        .replace(" בחוץ", "")}`,
      text: `בכל אחת מ-${t.rows} השורות יש עוד ${each}`,
    };
  return said < part
    ? {
        name: `ירדו רק ${said}`.replace("ירדו רק 1", "ירד רק תפוז אחד"),
        text: `צריך להוריד ${each} מכל שורה`,
      }
    : { name: `ירדו ${columns(each + 1)}`, text: `${t.cols} זה ${roundOf(t.cols)} פחות ${each}` };
}
/** Another box, packed step by step. */
export function shown(t: FruitTask): readonly Words[] {
  switch (t.ask) {
    case "pack": {
      const each = eachOf(t);
      const many = t.fruits / each;
      return [
        { name: `לארוז ${t.fruits} תפוזים`, text: "מחפשים שורות שוות, בלי מקום ריק" },
        { name: `מנסים ${each} בכל שורה`, text: `${jumpsOf(each, many)}. הגענו בדיוק` },
        { name: `✓ ${ltr(`${many} × ${each} = ${t.fruits}`)}`, text: `${rows(many)}, ובכל אחת ${each}` },
      ];
    }
    case "half":
      return [
        asks(t),
        {
          name: "כל שתי שורות הופכות לאחת",
          text: `${t.cols} ועוד ${t.cols} הם ${t.cols * 2} בכל שורה`,
        },
        done(t),
      ];
    case "split": {
      const { each, of, part } = partOf(t);
      return [
        asks(t),
        { name: `${t.rows} שורות של 10 הן ${of}`, text: `ועוד ${t.rows} שורות של ${each} הן ${part}` },
        done(t),
      ];
    }
    case "near": {
      const { each, of, part } = partOf(t);
      return [
        asks(t),
        {
          name: `${t.rows} שורות של ${roundOf(t.cols)} הן ${of}`,
          text: `מכל שורה מורידים ${each}, ומכולן ${part}`,
        },
        done(t),
      ];
    }
  }
}
/** `offer`: what was chosen last. */
export function words(s: fruit.State, offer: fruit.Offer | null): Words {
  const { task, phase, hints } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const said = phase === "off" ? off(s, offer) : asks(task);
  // At the first level one knows soon what to do. At the others it is part of what is asked.
  const always = phase === "off" || task.ask !== "pack" || s.solved < SAYS;
  return { name: said.name, text: hint ?? (always ? said.text : "") };
}
