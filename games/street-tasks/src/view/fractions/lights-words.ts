import { type LightsTask, lights } from "../../logic";
import type { Says } from "./points";
import { columns, lamps, SAYS, said } from "./say";
import type { Words } from "./station";

type Way = "percent" | "decimal" | "fraction";
const wayOf = (text: string): Way =>
  text.endsWith("%") ? "percent" : text.includes("/") ? "fraction" : "decimal";
const WAYS: Readonly<Record<Way, { asks: string; help: string; rule: string }>> = {
  decimal: {
    asks: "איך כותבים את זה בנקודה?",
    help: "אחרי הנקודה: קודם כמה טורים, ואז כמה אורות",
    rule: "אחרי הנקודה: קודם טורים, ואז אורות",
  },
  percent: {
    asks: "איך כותבים את זה באחוזים?",
    help: "אחוז אחד הוא אור אחד מתוך 100",
    rule: "אחוז אחד הוא אור אחד מתוך 100",
  },
  fraction: {
    asks: "איך כותבים את זה כשבר?",
    help: "למטה כמה חלקים שווים יש, ולמעלה כמה לוקחים",
    rule: "למטה כמה חלקים שווים, למעלה כמה לוקחים",
  },
};
/** So many lights, written in the same way as what was asked for. */
export function alsoAs(asked: string, n: number): string {
  const way = wayOf(asked);
  if (way === "percent") return lights.percent(n);
  if (way === "decimal") return lights.decimal(n);
  return n % 10 ? `${n}/100` : `${n / 10}/10`;
}
export const rightOf = ({ asked, offers = [] }: LightsTask) =>
  offers.find((o) => lights.lightsIn(o) === lights.lightsIn(asked[0] ?? "")) ?? "";
const sign = (a: number, b: number) => (a === b ? "=" : a > b ? ">" : "<");

/** Another number than those that are asked about, so that one still has to do one's own. */
const other = (task: LightsTask, some: readonly number[]) =>
  some.find((n) => !lights.wants(task).some((w) => Math.abs(w - n) < 10)) ?? 62;
export const CLUES: Readonly<
  Record<lights.Clue, Says<LightsTask> & { lit?(t: LightsTask): number; around?: number }>
> = {
  column: {
    name: "טור",
    drawing: "M9 3h6v18H9zM9 7.500h6M9 12h6M9 16.500h6",
    around: 10,
    // Whoever is asked about one column hears of two, and has to do the rest.
    says: (t) =>
      lights.wants(t)[0] === 10
        ? { name: "שני טורים הם שתי עשיריות", text: "כותבים 2⁄10 או 0.2" }
        : { name: "טור שלם הוא עשירית מהרצפה", text: "יש בו 10 אורות, וכותבים 1⁄10 או 0.1" },
  },
  light: {
    name: "אור",
    drawing: "M7 7h10v10H7zM12 1.500v2M12 20.500v2M1.500 12h2M20.500 12h2",
    around: 1,
    says: (t) =>
      lights.wants(t)[0] === 1
        ? { name: "שני אורות הם שתי מאיות", text: "כותבים 2⁄100 או 0.02, כי יש 100 אורות" }
        : { name: "אור אחד הוא מאית מהרצפה", text: "כותבים 1⁄100 או 0.01, כי יש 100 אורות" },
  },
  percent: {
    name: "אחוז",
    drawing:
      "M18.500 5.500l-13 13M9.500 7.500a2 2 0 1 0-4 0a2 2 0 1 0 4 0M18.500 16.500a2 2 0 1 0-4 0a2 2 0 1 0 4 0",
    around: 1,
    says: () => ({ name: "אחוז הוא אחד מתוך 100", text: "לכן כל אור ברצפה הוא אחוז אחד" }),
  },
  share: {
    name: "חלק",
    drawing: "M4 4h16v16H4zM12 4v16M4 12h16",
    says: () => ({ name: "כל הרצפה היא שלם אחד", text: "המספר שלמטה: לכמה חלקים מחלקים אותה" }),
  },
  digits: {
    name: "ספרות",
    drawing: "M4 17.500v.200M8.500 8h4.500v9.500H8.500zM16.500 8H21v9.500h-4.500z",
    lit: (t) => other(t, [62, 31, 84]),
    says(t) {
      const n = other(t, [62, 31, 84]);
      return {
        name: `${lights.decimal(n)} הם ${columns(Math.floor(n / 10))} ועוד ${lamps(n % 10)}`,
        text: "אחרי הנקודה: קודם טורים, ואז אורות",
      };
    },
  },
  longer: {
    name: "אורך",
    drawing: "M3 8h18v7H3zM7.500 8v3M12 8v4M16.500 8v3",
    says: () => ({ name: "מספר ארוך הוא לא תמיד גדול", text: "סופרים אורות, ולא כמה ספרות יש" }),
  },
  nought: {
    name: "אפס",
    drawing: "M12 4c3 0 5 3.500 5 8s-2 8-5 8-5-3.500-5-8 2-8 5-8z",
    lit: (t) => other(t, [20, 70, 50]),
    says(t) {
      const n = other(t, [20, 70, 50]);
      return {
        name: "אפס בסוף לא מדליק שום אור",
        text: `${lights.decimal(n)}0 הם ${columns(n / 10)}, ועוד 0 אורות`,
      };
    },
  },
};

/** `on`: one stands on the floor already, and sees how many it would be from there. */
export function words(s: lights.State, on = false): Words {
  return s.task.does === "compare" ? compares(s) : writes(s, on);
}
function writes({ task, phase, miss, hints, solved, reasons, chosen }: lights.State, on: boolean): Words {
  const [asked = ""] = task.asked;
  const [want = 0] = lights.wants(task);
  const right = rightOf(task);
  const way = WAYS[wayOf(right)];
  const next = (text: string) => (solved < SAYS ? text : "");
  if (phase === "why")
    return {
      name: `✓ ${lamps(want)} מתוך 100`,
      text: hints ? way.help : way.asks,
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong) {
    const n = lights.lightsIn(wrong);
    return {
      name:
        n > 100
          ? `${said(wrong)} זה יותר מכל הרצפה`
          : Number.isInteger(n)
            ? `${said(wrong)} ${n === 1 ? "הוא" : "הם"} ${n < want ? "רק " : ""}${lamps(n)}`
            : `${said(wrong)} הם בערך ${lamps(Math.round(n))}`,
      text: way.rule,
    };
  }
  if (phase === "done") {
    // Once percents are known, it is written in all three ways.
    const third =
      task.level < 3
        ? ""
        : wayOf(asked) === "percent" || wayOf(right) === "percent"
          ? lights.decimal(want)
          : lights.percent(want);
    return {
      name: [...new Set([asked, right, ...(third ? [third] : [])])].map(said).join(" = "),
      text: want === 1 ? "אותו אור, כתוב בדרך אחרת" : `אותם ${want} אורות, כתובים בדרכים שונות`,
    };
  }
  const shares = lights.cluesOf(task).includes("share") && wayOf(asked) === "fraction";
  const help = shares
    ? ["המספר שלמטה: לכמה חלקים שווים מחלקים 100?", "כמה אורות יש בחלק אחד? והמספר שלמעלה: כמה חלקים"]
    : ["כל טור הוא 10 אורות, עשירית מהרצפה", "קודם כמה טורים שלמים, ואז כמה אורות בטור הבא"];
  const hint = help[hints - 1];
  if (phase === "off" && miss && "lit" in miss)
    return {
      name: `${miss.lit === 1 ? "דולק" : "דולקים"} ${lamps(miss.lit)}, וזה ${said(alsoAs(asked, miss.lit))}`,
      text:
        hint ??
        (miss.lit < want ? "עוד לא מספיק. זזים על הרצפה ומדליקים" : "זה יותר מדי. זזים על הרצפה ומדליקים"),
    };
  return {
    name: `להדליק ${said(asked)} מהרצפה`,
    text: hint ?? next(on ? "כל הרצפה היא שלם אחד, 100 אורות" : "עולים על הרצפה, והיא מראה כמה זה"),
  };
}
function compares({ task, phase, did, hints, solved }: lights.State): Words {
  const [p = "", q = ""] = task.asked;
  const [a = 0, b = 0] = lights.wants(task);
  const next = (text: string) => (solved < SAYS ? text : "");
  const full = `${p} ${sign(a, b)} ${q}`;
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints ? "עשירית היא טור של 10. ומאית היא אור אחד" : "כמה אורות יש בכל אחד?",
    };
  if (phase === "unsure") return { name: "אלה לא מספרי האורות", text: "אחרי הנקודה: קודם טורים, ואז אורות" };
  if (phase === "done")
    return {
      name: full,
      text:
        a === b
          ? "אותם אורות. האפס בסוף לא מוסיף כלום"
          : `כי ${lamps(a)} זה ${a > b ? "יותר" : "פחות"} מ-${b}`,
    };
  const hint = ["כמה טורים שלמים יש בכל אחד?", "אחר כך כמה אורות יש בכל אחד לבד, מחוץ לטורים"][hints - 1];
  if (phase === "off" && did.pick !== null)
    return {
      name:
        did.pick === 1
          ? "הם לא שווים: לא אותם אורות"
          : a === b
            ? "אף אחד לא גדול יותר: אותם אורות"
            : `${task.asked[did.pick ? 1 : 0]} מדליק פחות אורות`,
      text: hint ?? "הרצפה מראה את שניהם. הולכים אל עיגול אחר",
    };
  return {
    name: `מי גדול יותר, ${p} או ${q}?`,
    text: hint ?? next("הולכים אל הגדול, או אל העיגול של שווים"),
  };
}
/** Another number, lit step by step. */
export function shown(task: LightsTask): readonly Words[] {
  const [p = "", q = ""] = task.asked;
  const [a = 0, b = 0] = lights.wants(task);
  const made = (n: number) => {
    const [t, u] = [Math.floor(n / 10), n % 10];
    return t && u ? `${columns(t)} ועוד ${lamps(u)}` : t ? columns(t) : lamps(u);
  };
  if (task.does === "compare")
    return [
      { name: `מי גדול יותר, ${p} או ${q}?`, text: "סופרים כמה אורות מדליק כל אחד" },
      { name: `${p}: ${made(a)}`, text: `ביחד ${lamps(a)}` },
      { name: `${q}: ${made(b)}`, text: `ביחד ${lamps(b)}` },
      { name: `${p} ${sign(a, b)} ${q}`, text: `כי ${a} ${sign(a, b)} ${b}` },
    ];
  const right = rightOf(task);
  const [top = "", of = ""] = p.split("/");
  const shares = of && !/^100?$/.test(of);
  const last = { name: `${said(p)} = ${said(right)}`, text: WAYS[wayOf(right)].rule };
  if (shares)
    return [
      { name: `להדליק ${said(p)} מהרצפה`, text: `מחלקים 100 אורות ל-${of} חלקים שווים` },
      { name: `בכל חלק ${lamps(100 / Number(of))}`, text: `100 : ${of} = ${100 / Number(of)}` },
      {
        name: `${top === "1" ? "לוקחים חלק אחד" : `לוקחים ${top} חלקים`}`,
        text: top === "1" ? `וזה ${lamps(a)} מתוך 100` : `${top} × ${100 / Number(of)} = ${a}`,
      },
      last,
    ];
  const begins = lights.first(task);
  return [
    { name: `להדליק ${said(p)} מהרצפה`, text: "הרצפה היא שלם אחד, 100 אורות" },
    a <= 10
      ? { name: "כל טור הוא עשירית, כל אור הוא מאית", text: "בטור יש 10 אורות" }
      : a % 10
        ? { name: `קודם הטורים השלמים: ${begins / 10}`, text: `${begins / 10} × 10 = ${begins}` }
        : { name: "טור אחד הוא עשירית", text: "יש בו 10 אורות" },
    { name: `מדליקים ${made(a)}`, text: `ביחד ${lamps(a)} מתוך 100` },
    last,
  ];
}
