import { answerOf, type Metal, type Option, type Pair, type TableState, type Why } from "../logic";

/** For so many tasks it is also said what one does next. */
const SAYS = 3;
/** Under the glass it is always said that this belongs only here. */
export const ONLY_HERE = "רק במעבדה של המשחק";

export const METAL: Readonly<Record<Metal, string>> = {
  Mg: "מגנזיום",
  Zn: "אבץ",
  Fe: "ברזל",
  Cu: "נחושת",
  Au: "זהב",
};
const WAY: Readonly<Record<string, string>> = {
  warm: "חם",
  cold: "קר",
  powder: "אבקה",
  lump: "גוש",
  with: "עם זרז",
  without: "בלי זרז",
};
/** What is asked about what one saw, the three answers with the right one first, and how it is so. */
export const WHY: Readonly<
  Record<Why, { ask: string; answers: readonly [string, string, string]; so: string; help: string }>
> = {
  left: {
    ask: "ירוק! מה יש עכשיו בקערה?",
    answers: ["מים ומלח", "חומצה", "בסיס"],
    so: "H ו-OH נעשו מים, ומהשאר נהיה מלח",
    help: "מסתכלים על הזוגות שנפגשו: H עם OH",
  },
  gas: {
    ask: "מאיפה בא הגז שבבועות?",
    answers: ["מהחומצה", "מהמתכת", "מהאוויר"],
    so: "ה-H יוצא מהחומצה, והמתכת תופסת את מקומו",
    help: "בבועות יש H. למי מהם יש H באותיות?",
  },
  foam: {
    ask: "מאיפה בא הגז שבקצף?",
    answers: ["מהנוזל", "מהאבקה", "מהאוויר"],
    so: "מכל שני H₂O₂ יוצאים מים וחמצן",
    help: "בקצף יש חמצן, O. למי יש הרבה O באותיות?",
  },
  helper: {
    ask: "מה קרה לחומר הסגול?",
    answers: ["הוא נשאר", "הוא נגמר", "נהיה גז"],
    so: "הוא זרז: עוזר למהר, ונשאר כמו שהיה",
    help: "מסתכלים על התחתית, אחרי שהקצף ירד",
  },
  silver: {
    ask: "מאיפה הגיע הכסף?",
    answers: ["מהנוזל", "מהנחושת", "מהאוויר"],
    so: "הוא היה מומס בנוזל כל הזמן, ולא ראינו אותו",
    help: "הכסף הוא Ag. איפה היו האותיות האלה קודם?",
  },
  blue: {
    ask: "מאיפה בא הצבע הכחול?",
    answers: ["מהנחושת", "מהכסף", "מהאוויר"],
    so: "הנחושת נכנסה לנוזל במקום הכסף, והיא צובעת",
    help: "הכסף יצא מהנוזל. מי נכנס במקומו?",
  },
};
const FASTER: Readonly<Record<Pair, string>> = {
  heat: "כשחם החלקיקים זזים מהר, ונפגשים יותר",
  grain: "באבקה יש יותר מקומות לגעת בהם",
  helper: "הזרז פותח דרך קלה יותר",
};

/** The words under a circle, or in it. */
export const optionWords = (o: Option): string =>
  o.kind === "add"
    ? o.add === "acid"
      ? "חומצה"
      : "בסיס"
    : o.kind === "number"
      ? `${o.n}`
      : o.kind === "metal"
        ? METAL[o.metal]
        : o.kind === "way"
          ? (WAY[o.way] ?? "")
          : (WHY[o.of].answers[o.answer] ?? "");

/** What is left over. */
const remains = (n: number) =>
  `${Math.abs(n) === 1 ? "נשאר" : "נשארו"} ${parts(Math.abs(n))} של ${ofKind(n)}`;
/** So many parts, as one says it. */
const parts = (n: number) => (n === 1 ? "חלק אחד" : n === 2 ? "שני חלקים" : `${n} חלקים`);
const ofKind = (left: number) => (left > 0 ? "חומצה" : "בסיס");

/** What is said now, and under it what one does next. */
export function tableWords(s: TableState): { name: string; text: string } {
  const { task, phase, hints, options, chosen, left } = s;
  const known = s.solved >= SAYS;
  const first = (text: string) => (known ? "" : text);
  const one = options[chosen ?? -1];
  if (phase === "why") {
    const why = options[0]?.kind === "why" ? WHY[options[0].of] : WHY.left;
    if (one?.kind === "why")
      return { name: `${WHY[one.of].answers[one.answer]}? לא הפעם`, text: hints ? why.help : why.ask };
    return { name: why.ask, text: hints ? why.help : first("עומדים על התשובה") };
  }
  const so = one?.kind === "why" ? WHY[one.of].so : "";
  switch (task.ask) {
    case "drops": {
      const [mine, other] = left > 0 ? ["חומצה", "בסיס"] : ["בסיס", "חומצה"];
      if (phase === "done") return { name: "✓ לא חומצה ולא בסיס", text: so };
      if (phase === "off") return { name: `עכשיו יש עוד ${mine}`, text: `צריך את ההפך: ${other}` };
      const help = [`בקערה יש ${mine}. מוסיפים ${other}`, `כל חלק של ${other} פוגש חלק אחד של ${mine}`][
        hints - 1
      ];
      return {
        name: "לאזן חומצה ובסיס: להגיע לירוק",
        text: help ?? (s.met ? remains(left) : first(`בקערה יש ${mine}. מה מוסיפים?`)),
      };
    }
    case "count": {
      const [mine, other] = task.bowl > 0 ? ["חומצה", "בסיס"] : ["בסיס", "חומצה"];
      if (phase === "done")
        return {
          name: `✓ ${parts(answerOf(task))} מול ${parts(answerOf(task))}`,
          text: "הצבע קופץ רק בחלק האחרון",
        };
      if (phase === "off")
        return {
          name: `${Math.sign(left) === Math.sign(task.bowl) ? "מעט מדי" : "יותר מדי"}. ${remains(left)}`,
          text: first("בוחרים מספר אחר"),
        };
      const help = [`סופרים כמה חלקים של ${mine} יש בקערה`, `כל חלק של ${mine} צריך חלק אחד של ${other}`][
        hints - 1
      ];
      return { name: `כמה חלקים של ${other} צריך?`, text: help ?? `כדי לאזן את ה${mine}, עד שהקערה ירוקה` };
    }
    case "before": {
      const told = `הוסיפו ${task.base} של בסיס, ואז ${task.acid} של חומצה`;
      if (phase === "done")
        return { name: `✓ ${parts(answerOf(task))} של חומצה`, text: "הבסיס פגש את כל החומצה, הישנה והחדשה" };
      const help = [
        `${task.base} של בסיס פגשו ${task.base} של חומצה, ואז היה ירוק`,
        `מתוך ${task.base} החלקים של חומצה, ${task.acid} הוסיפו בסוף`,
      ][hints - 1];
      if (phase === "off") return { name: `לא ${one?.kind === "number" ? one.n : ""}`, text: help ?? told };
      return { name: "כמה חומצה הייתה בהתחלה?", text: help ?? told };
    }
    case "metals": {
      const none = task.want === "none";
      if (phase === "done") return { name: none ? "✓ בלי אף בועה" : "✓ הכי הרבה בועות", text: so };
      const help = [
        "ברזל מחליד מהר. זהב נשאר מבריק אלפי שנים",
        none ? "ממנה עושים צינורות של מים או תכשיטים" : "היא בוערת באור לבן חזק, כמו בזיקוקים",
      ][hints - 1];
      if (phase === "off" && one?.kind === "metal")
        return {
          name: none ? `${METAL[one.metal]} מגיב, יש בועות` : `יש מתכת עם יותר בועות`,
          text: "מסתכלים על הבועות, ובוחרים שוב",
        };
      return {
        name: none ? "מי לא תגיב בחומצה?" : "מי תגיב הכי חזק בחומצה?",
        text: help ?? "מנחשים, ואז מכניסים את כולן",
      };
    }
    case "unknown": {
      if (phase === "done") return { name: `✓ ${METAL[task.metal]}`, text: "לפי הבועות מזהים מתכת בלי שם" };
      const help = ["משווים לבועות שבשלוש המבחנות האחרות", "מגנזיום הכי חזק, אחריו אבץ, ואחריו ברזל"][
        hints - 1
      ];
      if (phase === "off" && one?.kind === "metal")
        return { name: `ב${METAL[one.metal]} הבועות אחרות`, text: help ?? "מסתכלים שוב על המבחנה בלי השם" };
      return { name: "מתכת בלי שם. מי היא?", text: help ?? first("משווים את הבועות") };
    }
    case "foam": {
      if (phase === "done") return { name: task.why === "helper" ? "✓ הוא נשאר" : "✓ מהנוזל", text: so };
      if (phase === "off") return { name: "הצד השני מיהר יותר", text: FASTER[task.pair] };
      const help = ["כדי להגיב, החלקיקים צריכים להיפגש", FASTER[task.pair]][hints - 1];
      return { name: "איפה הקצף יעלה מהר יותר?", text: help ?? ONLY_HERE };
    }
    case "silver": {
      if (phase === "done") return { name: "✓ עץ של כסף", text: so };
      if (phase === "off") return { name: "הזהב לא זז", text: "הוא כמעט לא מגיב עם כלום" };
      const help = ["מי מהן מגיבה יותר בקלות?", "הזהב נשאר מבריק אלפי שנים"][hints - 1];
      return { name: "על מי יגדל כסף?", text: help ?? ONLY_HERE };
    }
  }
}
