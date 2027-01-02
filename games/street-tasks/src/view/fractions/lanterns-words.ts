import { type LanternsTask, lanterns } from "../../logic";
import type { Says } from "./points";
import { many, over, SAYS, said } from "./say";
import type { Words } from "./station";

const small = (a: string, b: string) => lanterns.placeOf(a) < lanterns.placeOf(b);
/** What is asked about here: where it is next to a half, or next to one whole. */
const before = (most: number) => (most > 1 ? "קודם: לפני 1 או אחריו?" : "קודם: לפני החצי או אחריו?");

export const CLUES: Readonly<Record<lanterns.Clue, Says<LanternsTask>>> = {
  half: {
    name: "חצי",
    drawing: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 3v18M12 7h5.500M12 12h9M12 17h5.500",
    says: () => ({ name: "בחצי, למעלה יש חצי ממה שלמטה", text: "כמו 3⁄6 וכמו 4⁄8. ומה אצלנו?" }),
  },
  size: {
    name: "גודל",
    drawing: "M3 5h18v5H3zM12 5v5M3 14h18v5H3zM7.500 14v5M12 14v5M16.500 14v5",
    says: () => ({ name: "מחלקים ליותר? כל חלק קטן יותר", text: "שמינית קטנה מרבע, ורבע קטן מחצי" }),
  },
  count: {
    name: "כמה",
    drawing: "M4 9h16v6H4zM8 9v6M12 9v6M16 9v6M6 5v.200M10 5v.200M14 5v.200",
    says: () => ({ name: "החלקים באותו גודל? רק סופרים", text: "המספר שלמעלה אומר כמה חלקים יש" }),
  },
  tenths: {
    name: "נקודה",
    drawing: "M4 17.500v.200M8.500 7h4.500v10.500H8.500zM17 7h4M19 7v10.500",
    says(t) {
      const n = [3, 7, 9].find((n) => t.mine !== `0.${n}`) ?? 3;
      return { name: "אחרי הנקודה באות עשיריות", text: `0.${n} הם ${over({ n, of: 10 })}` };
    },
  },
  whole: {
    name: "שלם",
    drawing: "M3 12h18M12 7v10M4 9v6M20 9v6M15 8.500l3.500 3.500-3.500 3.500",
    says: () => ({ name: "למעלה יותר מלמטה? עברנו את 1", text: "4⁄4 הם בדיוק שלם. ומה אצלנו?" }),
  },
};
/** Why it hangs there, in a few words. */
function because(task: LanternsTask): string {
  const { mine, level } = task;
  const near = lanterns.beside(task);
  const [a, b] = [lanterns.partsOf(mine), lanterns.partsOf(near)];
  const less = small(mine, near);
  if (near === "1/2") return `חצי מ-${a.of} הוא ${a.of / 2}, ו-${a.n} זה ${less ? "פחות" : "יותר"}`;
  if (a.of === b.of) return `אותם חלקים, ${a.n} זה ${less ? "פחות" : "יותר"} מ-${b.n}`;
  if (a.n === b.n) return `אותו מספר חלקים, אבל ${many(a.of)} ${less ? "קטנים" : "גדולים"} יותר`;
  if (level === 4 && a.n > a.of !== b.n > b.of) return `${said(a.n > a.of ? mine : near)} הוא יותר משלם אחד`;
  return "כל מספר תלוי במקום שלו, איך שלא כותבים אותו";
}
const order = (task: LanternsTask) => lanterns.inOrder(task).map(said).join(" < ");

export function words(s: lanterns.State): Words {
  const { task, phase, did, hints, solved, reasons, chosen } = s;
  const { mine, hung, most, level } = task;
  const next = (text: string) => (solved < SAYS ? text : "");
  const near = lanterns.beside(task);
  if (phase === "why")
    return {
      name: `✓ ${order(task)}`,
      text: hints ? "למטה: כמה חלקים יש בשלם. למעלה: כמה צבועים" : `איזה ציור מראה את ${said(mine)}?`,
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong)
    return { name: `בציור הזה יש ${over(wrong)}`, text: "סופרים את כל החלקים, ואז את הצבועים" };
  if (phase === "done") return { name: order(task), text: because(task) };
  const help = [
    before(most),
    level === 0 ? "כמה חלקים הם חצי? וכמה יש לנו?" : `עכשיו מול ${said(near)}: של מי החלקים גדולים יותר?`,
  ];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null) {
    // The one that it was hung on the wrong side of.
    const gap = did.pick;
    const other = hung.find((h, i) => (i < gap ? small(mine, h) : small(h, mine))) ?? near;
    return {
      name: `${said(mine)} ${small(mine, other) ? "קטן" : "גדול"} ${other === "1/2" ? "מחצי" : `מ-${said(other)}`}`,
      text: hint ?? "הפנס החליק אל המקום שלו. הולכים אליו",
    };
  }
  return {
    name: `לתלות את ${said(mine)} במקום`,
    text:
      hint ??
      next(
        level === 0
          ? "לפני החצי או אחריו? משערים ותולים"
          : level === 3
            ? "גם מספר עשרוני יושב בין שברים"
            : `כל מספר תלוי במקום שלו, מ-0 עד ${most}`,
      ),
  };
}
/** Another lantern, hung step by step. */
export function shown(task: LanternsTask): readonly Words[] {
  const { mine, most } = task;
  const near = lanterns.beside(task);
  const a = lanterns.partsOf(mine);
  const past = lanterns.placeOf(mine) > (most > 1 ? 1 : 0.5);
  const middle = most > 1 ? a.of : a.of / 2;
  return [
    { name: `לתלות את ${said(mine)} במקום`, text: before(most) },
    lanterns.placeOf(mine) * 2 === most
      ? { name: `${said(mine)} הוא בדיוק באמצע החבל`, text: most > 1 ? "הוא שלם אחד" : "הוא חצי" }
      : {
          name: `${most > 1 ? "שלם" : "חצי"} ${most > 1 ? "הוא" : "מ-"}${most > 1 ? ` ${over({ n: a.of, of: a.of })}` : a.of}${most > 1 ? "" : ` הוא ${middle}`}`,
          text: `${a.n} זה ${past ? "יותר, אז הוא אחריו" : "פחות, אז הוא לפניו"}`,
        },
    {
      name: `${said(mine)} ${small(mine, near) ? "לפני" : "אחרי"} ${said(near)}`,
      text: because(task),
    },
    { name: order(task), text: "מ-0 והלאה, כל מספר גדול מזה שלפניו" },
  ];
}
